import type {
  AssessmentSession,
  AssessmentScenarioSlot,
  AssessmentTurn,
  DifficultyLevel,
  EvaluationPayload,
  SpeechAct,
  ChatMessage,
} from '../types/api';
import { buildSessionScenarioSlots, TOTAL_SESSION_SCENARIOS } from './adaptive-scenarios';

/* ── Storage ── */

const ASSESSMENT_SESSIONS_KEY = 'assessment_sessions_v1';

export function getAllAssessmentSessions(): AssessmentSession[] {
  try {
    const raw = localStorage.getItem(ASSESSMENT_SESSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

const loadAllSessions = getAllAssessmentSessions;

function persistAllSessions(sessions: AssessmentSession[]): void {
  try {
    localStorage.setItem(ASSESSMENT_SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota errors
  }
}

/* ── Session Lifecycle ── */

/**
 * Returns the number of completed assessment sessions for a student.
 */
export function getStudentSessionCount(studentId: string, email?: string): number {
  const all = loadAllSessions();
  const normalizedEmail = (email || '').trim().toLowerCase();
  return all.filter(
    (s) => s.studentId === studentId || (normalizedEmail && s.userEmail === normalizedEmail)
  ).length;
}

/**
 * Returns all assessment sessions for a student, newest first.
 */
export function getAllStudentSessions(studentId: string, email?: string): AssessmentSession[] {
  const all = loadAllSessions();
  const normalizedEmail = (email || '').trim().toLowerCase();
  return all
    .filter((s) => s.studentId === studentId || (normalizedEmail && s.userEmail === normalizedEmail))
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
}

/**
 * Returns the standardized [{ scenario, response, feedback }] turn array for a session.
 */
export function getAssessmentTurns(session: AssessmentSession): AssessmentTurn[] {
  return session.slots.map((slot) => ({
    slotIndex: slot.slotIndex,
    scenario: {
      id: slot.scenarioId,
      speechAct: slot.speechAct,
      level: session.difficultyLevel,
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
          dimensions: slot.evaluation.dimensions,
        }
      : undefined,
    responseTimeMs: slot.responseTimeMs,
    timestamp: slot.responseTimestamp || session.startedAt,
  }));
}

/**
 * Creates a new 15-slot assessment session.
 * The session starts at slot 0 (first Request scenario).
 */
export function createAssessmentSession(
  studentId: string,
  difficulty: DifficultyLevel,
  userEmail?: string,
  studentName?: string
): AssessmentSession {
  const sessionNumber = getStudentSessionCount(studentId, userEmail) + 1;
  const slots = buildSessionScenarioSlots(difficulty);

  const session: AssessmentSession = {
    id: crypto.randomUUID(),
    studentId,
    userEmail: userEmail ? userEmail.trim().toLowerCase() : undefined,
    studentName,
    sessionNumber,
    difficultyLevel: difficulty,
    status: 'in_progress',
    slots,
    currentSlotIndex: 0,
    startedAt: new Date().toISOString(),
    maxPossibleScore: TOTAL_SESSION_SCENARIOS * 10, // 150
  };

  saveAssessmentSession(session);
  return session;
}

/**
 * Saves or updates an assessment session to localStorage.
 */
export function saveAssessmentSession(session: AssessmentSession): void {
  const all = loadAllSessions();
  const idx = all.findIndex((s) => s.id === session.id);
  if (idx >= 0) {
    all[idx] = session;
  } else {
    all.push(session);
  }
  persistAllSessions(all);
}

/**
 * Loads an assessment session by ID, or null if not found.
 */
export function loadAssessmentSession(id: string): AssessmentSession | null {
  const all = loadAllSessions();
  return all.find((s) => s.id === id) || null;
}

/**
 * Returns the current active slot (the one the student should respond to).
 * Returns null if the session is already complete.
 */
export function getCurrentSlot(session: AssessmentSession): AssessmentScenarioSlot | null {
  if (session.status === 'completed' || session.status === 'abandoned') return null;
  if (session.currentSlotIndex >= session.slots.length) return null;
  return session.slots[session.currentSlotIndex];
}

/**
 * Records a student response and its evaluation for the current slot.
 * Advances the session to the next slot (or marks it complete).
 * Returns the updated session.
 */
export function submitSlotResponse(
  session: AssessmentSession,
  studentResponse: string,
  evaluation: EvaluationPayload,
  responseTimeMs?: number
): AssessmentSession {
  const slotIdx = session.currentSlotIndex;
  if (slotIdx >= session.slots.length) return session;

  // Update the current slot
  const updatedSlots = [...session.slots];
  updatedSlots[slotIdx] = {
    ...updatedSlots[slotIdx],
    status: 'completed',
    studentResponse,
    evaluation,
    responseTimestamp: new Date().toISOString(),
    responseTimeMs,
  };

  // Check if all slots are now completed
  const nextIndex = slotIdx + 1;
  const isComplete = nextIndex >= session.slots.length;

  // Mark next slot as active (if there is one)
  if (!isComplete) {
    updatedSlots[nextIndex] = {
      ...updatedSlots[nextIndex],
      status: 'active',
    };
  }

  const updated: AssessmentSession = {
    ...session,
    slots: updatedSlots,
    currentSlotIndex: isComplete ? slotIdx : nextIndex,
    status: isComplete ? 'completed' : 'in_progress',
    completedAt: isComplete ? new Date().toISOString() : undefined,
  };

  // Calculate aggregate scores if complete
  if (isComplete) {
    const summary = calculateSessionSummary(updated);
    Object.assign(updated, summary);
  }

  saveAssessmentSession(updated);
  return updated;
}

/**
 * Checks if all 15 scenarios in the session have been completed.
 */
export function isSessionComplete(session: AssessmentSession): boolean {
  return session.status === 'completed' || session.slots.every((s) => s.status === 'completed');
}

/**
 * Returns the count of completed slots.
 */
export function getCompletedSlotCount(session: AssessmentSession): number {
  return session.slots.filter((s) => s.status === 'completed').length;
}

/**
 * Calculates aggregate scores for a completed session.
 */
export function calculateSessionSummary(session: AssessmentSession): {
  totalScore: number;
  averageScore: number;
  requestAvgScore: number;
  refusalAvgScore: number;
  apologyAvgScore: number;
} {
  const completedSlots = session.slots.filter((s) => s.status === 'completed' && s.evaluation);

  const totalScore = completedSlots.reduce(
    (sum, s) => sum + (s.evaluation?.overallScore || 0),
    0
  );
  const averageScore = completedSlots.length > 0 ? totalScore / completedSlots.length : 0;

  const avgByAct = (act: SpeechAct) => {
    const actSlots = completedSlots.filter((s) => s.speechAct === act);
    if (actSlots.length === 0) return 0;
    return actSlots.reduce((sum, s) => sum + (s.evaluation?.overallScore || 0), 0) / actSlots.length;
  };

  return {
    totalScore,
    averageScore: Math.round(averageScore * 10) / 10,
    requestAvgScore: Math.round(avgByAct('request') * 10) / 10,
    refusalAvgScore: Math.round(avgByAct('refusal') * 10) / 10,
    apologyAvgScore: Math.round(avgByAct('apology') * 10) / 10,
  };
}

/**
 * Marks a session as abandoned (if the student leaves mid-session).
 */
export function abandonSession(session: AssessmentSession): AssessmentSession {
  const updated: AssessmentSession = {
    ...session,
    status: 'abandoned',
    completedAt: new Date().toISOString(),
  };
  // Still calculate partial scores
  const summary = calculateSessionSummary(updated);
  Object.assign(updated, summary);
  saveAssessmentSession(updated);
  return updated;
}

/**
 * Returns the active (in-progress) session for a student, if any.
 */
export function getActiveSession(studentId: string, email?: string): AssessmentSession | null {
  const all = loadAllSessions();
  const normalizedEmail = (email || '').trim().toLowerCase();
  return (
    all.find(
      (s) =>
        (s.studentId === studentId || (normalizedEmail && s.userEmail === normalizedEmail)) &&
        s.status === 'in_progress'
    ) || null
  );
}

/**
 * Clears all assessment sessions (used on logout).
 */
export function clearAllAssessmentSessions(): void {
  try {
    localStorage.removeItem(ASSESSMENT_SESSIONS_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Returns the speech act label for the current phase of the session.
 */
export function getCurrentPhaseLabel(session: AssessmentSession): string {
  const slot = getCurrentSlot(session);
  if (!slot) return 'Completed';
  switch (slot.speechAct) {
    case 'request': return 'Request';
    case 'refusal': return 'Refusal';
    case 'apology': return 'Apology';
    default: return 'Unknown';
  }
}

/**
 * Returns a progress summary for display.
 */
export function getSessionProgress(session: AssessmentSession): {
  completed: number;
  total: number;
  percentage: number;
  currentAct: SpeechAct | null;
  currentActLabel: string;
  currentScenarioInAct: number; // 1-5 within the current act group
  isComplete: boolean;
} {
  const completed = getCompletedSlotCount(session);
  const total = session.slots.length;
  const percentage = Math.round((completed / total) * 100);
  const slot = getCurrentSlot(session);
  const isComplete = session.status === 'completed';

  let currentScenarioInAct = 0;
  if (slot) {
    // Count how many of the same act are before this slot (including this one)
    const actSlots = session.slots.filter((s) => s.speechAct === slot.speechAct);
    currentScenarioInAct = actSlots.findIndex((s) => s.slotIndex === slot.slotIndex) + 1;
  }

  return {
    completed,
    total,
    percentage,
    currentAct: slot?.speechAct || null,
    currentActLabel: slot ? getCurrentPhaseLabel(session) : 'Completed',
    currentScenarioInAct,
    isComplete,
  };
}

/**
 * Reconstructs the complete message history for an in-progress or completed assessment session.
 * Guarantees that every scenario presented retains its scenario card, response, and evaluation.
 */
export function reconstructMessagesFromAssessmentSession(
  session: AssessmentSession,
  studentName = 'Student'
): ChatMessage[] {
  const msgs: ChatMessage[] = [];
  const firstName = studentName.split(' ')[0] || 'there';

  for (let i = 0; i < session.slots.length; i++) {
    const slot = session.slots[i];
    if (slot.status === 'pending') {
      // Future slots not yet reached
      break;
    }

    const actLabel = slot.speechAct.charAt(0).toUpperCase() + slot.speechAct.slice(1);
    const progressInAct = (i % 5) + 1;

    // 1. Assistant scenario prompt message
    msgs.push({
      id: `slot-scenario-${slot.scenarioId}-${i}`,
      role: 'assistant',
      text: `**Scenario ${i + 1} of ${session.slots.length}** — ${actLabel} (${progressInAct}/5)\n\nRead the situation below, ${firstName}, and respond in English as you naturally would.`,
      scenario: {
        speechAct: slot.speechAct,
        scenario: {
          title: slot.scenarioTitle,
          context: slot.scenarioContext,
          relationship: 'You → Other',
          powerDistance: 'medium',
          imposition: 'medium',
          description: slot.scenarioDescription,
          promptQuestion: slot.scenarioPromptQuestion,
        },
      },
      timestamp: slot.responseTimestamp
        ? new Date(slot.responseTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : undefined,
    });

    // 2. Student response (if submitted)
    if (slot.studentResponse) {
      msgs.push({
        id: `slot-response-${slot.scenarioId}-${i}`,
        role: 'user',
        text: slot.studentResponse,
        timestamp: slot.responseTimestamp
          ? new Date(slot.responseTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : undefined,
      });

      // 3. Evaluation feedback
      if (slot.evaluation) {
        msgs.push({
          id: `slot-eval-${slot.scenarioId}-${i}`,
          role: 'assistant',
          text: slot.evaluation.summary || '',
          evaluation: slot.evaluation,
          evaluatedResponse: slot.studentResponse,
          timestamp: slot.responseTimestamp
            ? new Date(slot.responseTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : undefined,
        });
      }
    }
  }

  return msgs;
}

