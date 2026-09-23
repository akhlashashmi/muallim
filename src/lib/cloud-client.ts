import type {
  AssessmentSession,
  AssessmentScenarioSlot,
  HistorySession,
  StudentProfile,
  DifficultyLevel,
  SpeechAct,
  AdminResearchData,
} from '../types/api';
import { buildSessionScenarioSlots, getAdaptiveScenario } from './adaptive-scenarios';

/**
 * Cloudflare Worker API Client
 * Manages central persistence in Cloudflare D1 with automatic offline buffering and retry.
 */

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const PENDING_SYNC_KEY = 'speech_acts_pending_cloud_sync_v1';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'offline_buffered' | 'error';

let syncStatusListeners: Array<(status: CloudSyncStatus) => void> = [];
let currentSyncStatus: CloudSyncStatus = 'idle';

function setSyncStatus(status: CloudSyncStatus) {
  currentSyncStatus = status;
  syncStatusListeners.forEach((fn) => fn(status));
}

export function subscribeToSyncStatus(listener: (status: CloudSyncStatus) => void): () => void {
  syncStatusListeners.push(listener);
  listener(currentSyncStatus);
  return () => {
    syncStatusListeners = syncStatusListeners.filter((fn) => fn !== listener);
  };
}

/**
 * Checks if the Cloudflare backend is reachable.
 */
export async function checkCloudHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, { method: 'GET' });
    if (!res.ok) return false;
    const data: any = await res.json();
    return data.status === 'ok';
  } catch {
    return false;
  }
}

/**
 * Converts frontend assessment slots into the standardized turn structure:
 * [{ scenario: { speechAct, score, attempted, level, ... }, response, feedback }]
 */
export function formatAssessmentTurns(
  slots: AssessmentScenarioSlot[],
  sessionDifficulty: DifficultyLevel
) {
  return slots.map((slot) => ({
    slotIndex: slot.slotIndex,
    scenario: {
      id: slot.scenarioId,
      speechAct: slot.speechAct,
      level: sessionDifficulty,
      title: slot.scenarioTitle,
      description: slot.scenarioDescription,
      context: slot.scenarioContext,
      promptQuestion: slot.scenarioPromptQuestion,
      attempted: Boolean(slot.studentResponse?.trim()),
      score: slot.evaluation?.overallScore,
    },
    response: slot.studentResponse || '',
    feedback: slot.evaluation
      ? {
          score: slot.evaluation.overallScore,
          rating: slot.evaluation.rating,
          summary: slot.evaluation.summary,
          strengths: slot.evaluation.strengths || [],
          improvements: slot.evaluation.improvements || [],
          modelResponse: slot.evaluation.modelResponse || '',
          dimensions: slot.evaluation.dimensions || [],
        }
      : undefined,
    responseTimeMs: slot.responseTimeMs,
    timestamp: slot.responseTimestamp || new Date().toISOString(),
  }));
}

/**
 * Saves/checkpoints an assessment session to Cloudflare D1.
 * If offline or server error, buffers locally in pending queue for background retry.
 */
export async function syncAssessmentSessionToCloud(
  session: AssessmentSession,
  profile: StudentProfile
): Promise<boolean> {
  const userEmail = (profile.email || '').trim().toLowerCase();
  if (!userEmail) return false;

  const turns = formatAssessmentTurns(session.slots, session.difficultyLevel);

  const payload = {
    id: session.id,
    participantHash: profile.studentId || session.participantHash || undefined,
    userEmail,
    studentName: profile.name || 'Student',
    sessionNumber: session.sessionNumber,
    difficultyLevel: session.difficultyLevel,
    status: session.status,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    totalScore: session.totalScore,
    averageScore: session.averageScore,
    requestAvgScore: session.requestAvgScore,
    refusalAvgScore: session.refusalAvgScore,
    apologyAvgScore: session.apologyAvgScore,
    turns,
  };

  setSyncStatus('syncing');

  try {
    const res = await fetch(`${API_BASE}/api/assessment/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      setSyncStatus('synced');
      // If there were any buffered syncs, attempt to flush them
      void flushPendingCloudSync();
      return true;
    } else {
      console.warn('Cloudflare assessment sync failed with status:', res.status);
      bufferPendingSync(payload);
      setSyncStatus('offline_buffered');
      return false;
    }
  } catch (err) {
    console.warn('Network issue during Cloudflare sync, buffering locally:', err);
    bufferPendingSync(payload);
    setSyncStatus('offline_buffered');
    return false;
  }
}

/**
 * Fetches all assessment sessions for a student from Cloudflare D1.
 */
export async function fetchAssessmentSessionsFromCloud(
  email: string
): Promise<AssessmentSession[]> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];

  try {
    const res = await fetch(
      `${API_BASE}/api/assessment/sessions?email=${encodeURIComponent(normalized)}`,
      { method: 'GET' }
    );
    if (!res.ok) return [];

    const data: any = await res.json();
    if (!data || !Array.isArray(data.sessions)) return [];

    // Map backend rows to frontend AssessmentSession format
    return data.sessions.map((row: any): AssessmentSession => {
      const turns: any[] = row.turns || [];
      let slots: AssessmentScenarioSlot[] = turns.map((t: any, idx: number) => {
        const speechAct: SpeechAct = t.scenario?.speechAct || 'request';
        const rawTitle = (t.scenario?.title || '').trim();
        let scenarioTitle = rawTitle.toLowerCase() !== 'scenario' && rawTitle.toLowerCase() !== 'practice scenario' ? rawTitle : '';
        let scenarioDescription = (t.scenario?.description || '').trim();
        let scenarioContext = (t.scenario?.context || '').trim();
        let scenarioPromptQuestion = (t.scenario?.promptQuestion || '').trim();

        // If turn was already completed/answered but scenario fields were blank, backfill from curated bank
        if ((t.response || t.feedback) && (!scenarioDescription || !scenarioTitle)) {
          const fallback = getAdaptiveScenario(speechAct, row.difficultyLevel || 'intermediate');
          scenarioTitle = scenarioTitle || fallback.title;
          scenarioDescription = scenarioDescription || fallback.description;
          scenarioContext = scenarioContext || fallback.context;
          scenarioPromptQuestion = scenarioPromptQuestion || fallback.promptQuestion;
        }

        return {
          slotIndex: t.slotIndex !== undefined ? t.slotIndex : idx,
          speechAct,
          scenarioId: t.scenario?.id || `slot-${idx}`,
          scenarioTitle,
          scenarioDescription,
          scenarioContext,
          scenarioPromptQuestion,
          status: t.response ? 'completed' : 'pending',
          studentResponse: t.response,
          evaluation: t.feedback
            ? {
                speechAct,
                overallScore: t.feedback.score,
                rating: t.feedback.rating,
                summary: t.feedback.summary,
                strengths: t.feedback.strengths || [],
                improvements: t.feedback.improvements || [],
                missingElements: [],
                detectedFeatures: [],
                modelResponse: t.feedback.modelResponse || '',
                rationale: '',
                dimensions: t.feedback.dimensions || [],
                nextDifficulty: row.difficultyLevel,
              }
            : undefined,
          responseTimestamp: t.timestamp,
          responseTimeMs: t.responseTimeMs,
        };
      });

      // Ensure all 15 slots exist if fewer were saved
      if (slots.length < 15) {
        const defaultSlots = buildSessionScenarioSlots(row.difficultyLevel || 'intermediate');
        slots = defaultSlots.map((ds, idx) => {
          const existing = slots[idx];
          if (existing && existing.status === 'completed') {
            return existing;
          }
          return {
            ...ds,
            slotIndex: idx,
            status: 'pending',
          };
        });
      }

      const firstIncompleteIdx = slots.findIndex((s) => s.status !== 'completed');
      const isCompleted = row.status === 'completed' || firstIncompleteIdx === -1;

      // Mark the active slot if session is in progress
      if (!isCompleted && firstIncompleteIdx >= 0) {
        slots[firstIncompleteIdx].status = 'active';
        for (let j = firstIncompleteIdx + 1; j < slots.length; j++) {
          if (slots[j].status !== 'completed') {
            slots[j].status = 'pending';
          }
        }
      }

      return {
        id: row.id,
        studentId: row.userEmail,
        userEmail: row.userEmail,
        studentName: row.studentName,
        sessionNumber: row.sessionNumber,
        difficultyLevel: row.difficultyLevel,
        status: isCompleted ? 'completed' : (row.status || 'in_progress'),
        slots,
        currentSlotIndex: isCompleted ? slots.length - 1 : Math.max(0, firstIncompleteIdx),
        startedAt: row.startedAt,
        completedAt: row.completedAt,
        totalScore: row.totalScore,
        maxPossibleScore: slots.length * 10,
        averageScore: row.averageScore,
        requestAvgScore: row.requestAvgScore,
        refusalAvgScore: row.refusalAvgScore,
        apologyAvgScore: row.apologyAvgScore,
      };
    });
  } catch (err) {
    console.error('Failed to fetch assessment sessions from Cloudflare:', err);
    return [];
  }
}

/**
 * Saves/syncs a chat conversation to Cloudflare D1.
 */
export async function syncConversationToCloud(
  conversation: HistorySession,
  profile: StudentProfile
): Promise<boolean> {
  const userEmail = (profile.email || conversation.studentId || '').trim().toLowerCase();
  if (!userEmail) return false;

  const payload = {
    id: conversation.id,
    participantHash: profile.studentId || conversation.participantHash || undefined,
    userEmail,
    studentName: profile.name || 'Student',
    mode: conversation.mode || 'learning',
    speechAct: conversation.speechAct,
    scenarioTitle: conversation.scenarioTitle,
    messages: conversation.messages,
    score: conversation.score,
    maxScore: conversation.maxScore || 10,
    difficultyLevel: conversation.difficultyLevel || profile.difficultyLevel,
    sessionNumber: conversation.sessionNumber,
    assessmentSessionId: conversation.assessmentSessionId || (conversation.mode === 'assessment' ? conversation.id : undefined),
  };

  try {
    const res = await fetch(`${API_BASE}/api/conversations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Fetches all chat conversations for a student from Cloudflare D1.
 */
export async function fetchConversationsFromCloud(
  email: string
): Promise<HistorySession[]> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];

  try {
    const res = await fetch(
      `${API_BASE}/api/conversations?email=${encodeURIComponent(normalized)}`,
      { method: 'GET' }
    );
    if (!res.ok) return [];

    const data: any = await res.json();
    if (!data || !Array.isArray(data.conversations)) return [];

    return data.conversations.map((row: any): HistorySession => ({
      id: row.id,
      speechAct: row.speechAct as SpeechAct,
      mode: row.mode,
      scenarioTitle: row.scenarioTitle,
      date: row.date,
      timestamp: row.timestamp,
      score: row.score,
      maxScore: row.maxScore,
      difficultyLevel: row.difficultyLevel,
      messages: row.messages,
      studentId: row.userEmail,
      participantHash: row.participantHash,
      userEmail: row.userEmail,
      studentName: row.studentName,
      sessionNumber: row.sessionNumber || row.session_number,
      assessmentSessionId: row.assessmentSessionId || row.assessment_session_id,
    }));
  } catch (err) {
    console.error('Failed to fetch conversations from Cloudflare:', err);
    return [];
  }
}

/**
 * Deletes a chat conversation permanently from Cloudflare D1.
 */
export async function deleteConversationFromCloud(id: string, email?: string): Promise<boolean> {
  try {
    const params = new URLSearchParams({ id });
    if (email) params.set('email', email.trim().toLowerCase());
    const res = await fetch(`${API_BASE}/api/conversations?${params.toString()}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch (err) {
    console.error('Failed to delete conversation from Cloudflare:', err);
    return false;
  }
}

/**
 * Deletes an assessment session permanently from Cloudflare D1.
 */
export async function deleteAssessmentSessionFromCloud(id: string, email?: string): Promise<boolean> {
  try {
    const params = new URLSearchParams({ id });
    if (email) params.set('email', email.trim().toLowerCase());
    const res = await fetch(`${API_BASE}/api/assessment/sessions?${params.toString()}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch (err) {
    console.error('Failed to delete assessment session from Cloudflare:', err);
    return false;
  }
}

/**
 * Fetches all participants, assessment sessions, and conversations for the Admin Research Portal.
 */
export async function fetchAllAdminResearchData(): Promise<AdminResearchData | null> {
  try {
    const res = await fetch(`${API_BASE}/api/admin/all-data`, { method: 'GET' });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('Failed to fetch admin research data:', err);
    return null;
  }
}

/**
 * Downloads researcher dataset directly from Cloudflare D1 backend.
 * Supported types: 'sessions', 'slots', 'transcripts', 'hashmap', 'corpus'.
 */
export function downloadAdminExport(
  type: 'sessions' | 'slots' | 'transcripts' | 'hashmap' | 'corpus' | 'logs' = 'sessions',
  format: 'csv' | 'json' | 'md' = 'csv'
): void {
  const exportUrl = `${API_BASE}/api/admin/export?type=${type}&format=${format}`;
  const ext = type === 'transcripts' ? 'md' : format;
  const link = document.createElement('a');
  link.href = exportUrl;
  link.download = `SpeechActs_Research_${type}_${new Date().toISOString().slice(0, 10)}.${ext}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ── Offline Buffer Helpers ──

function bufferPendingSync(payload: any): void {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_KEY);
    const pending: any[] = raw ? JSON.parse(raw) : [];
    // Replace if same session id, or append
    const idx = pending.findIndex((p) => p.id === payload.id);
    if (idx >= 0) {
      pending[idx] = payload;
    } else {
      pending.push(payload);
    }
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(pending));
  } catch {
    // Ignore storage quota errors
  }
}

export async function flushPendingCloudSync(): Promise<void> {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_KEY);
    if (!raw) return;
    const pending: any[] = JSON.parse(raw);
    if (!Array.isArray(pending) || pending.length === 0) return;

    const remaining: any[] = [];
    for (const item of pending) {
      try {
        const res = await fetch(`${API_BASE}/api/assessment/sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item),
        });
        if (!res.ok) remaining.push(item);
      } catch {
        remaining.push(item);
      }
    }

    if (remaining.length === 0) {
      localStorage.removeItem(PENDING_SYNC_KEY);
      setSyncStatus('synced');
    } else {
      localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(remaining));
      setSyncStatus('offline_buffered');
    }
  } catch {
    // Ignore
  }
}

// Automatically attempt to flush pending buffer when browser comes online
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushPendingCloudSync();
  });
}
