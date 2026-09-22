import type { ResearchLogEntry, HistorySession, SpeechAct } from '../types/api';
import { getAllAssessmentSessions } from './assessment-session';

export const RESEARCH_LOGS_STORAGE_KEY = 'speech_acts_research_logs_v1';
export const CHAT_HISTORY_STORAGE_KEY = 'speech_acts_chat_history_v1';

export function getSavedResearchLogs(): ResearchLogEntry[] {
  try {
    const raw = localStorage.getItem(RESEARCH_LOGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

export function logResearchEntry(entry: Omit<ResearchLogEntry, 'id'> & { id?: string }): void {
  try {
    const fullEntry: ResearchLogEntry = {
      ...entry,
      id: entry.id || crypto.randomUUID(),
    };
    const current = getSavedResearchLogs();
    const updated = [fullEntry, ...current];
    localStorage.setItem(RESEARCH_LOGS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedChatHistory(): HistorySession[] {
  try {
    const raw = localStorage.getItem(CHAT_HISTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Exclude legacy mock seed sessions starting with 'hist-'
        const realSessions = parsed.filter(
          (s: HistorySession) => s && typeof s === 'object' && !s.id?.startsWith('hist-')
        );
        return realSessions;
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function addSessionToHistory(session: HistorySession): HistorySession[] {
  const current = getSavedChatHistory();
  const existingIndex = current.findIndex((s) => s.id === session.id);
  let updated: HistorySession[];
  if (existingIndex >= 0) {
    updated = [...current];
    updated[existingIndex] = session;
  } else {
    updated = [session, ...current];
  }
  try {
    localStorage.setItem(CHAT_HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export function deleteSessionFromHistory(sessionId: string): HistorySession[] {
  const current = getSavedChatHistory();
  const updated = current.filter((s) => s.id !== sessionId);
  try {
    localStorage.setItem(CHAT_HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export function clearAllChatHistory(): void {
  try {
    localStorage.removeItem(CHAT_HISTORY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

const escapeCsv = (str: string) => `"${(str || '').replace(/"/g, '""')}"`;

/**
 * Exports all research data logs to CSV format for statistical analysis (Excel, SPSS, R).
 * Includes both freeform learning entries and structured assessment slot entries.
 */
export function exportResearchDataToCsv(): void {
  const logs = getSavedResearchLogs();
  const history = getSavedChatHistory();

  // Combine research logs and history evaluations
  const rows: Array<{
    studentId: string;
    date: string;
    timestamp: string;
    speechAct: string;
    mode: string;
    difficulty: string;
    scenarioTitle: string;
    scenarioDescription: string;
    studentResponse: string;
    aiFeedback: string;
    score: string;
    rating: string;
    modelExample: string;
    assessmentSessionId: string;
    sessionNumber: string;
    slotIndex: string;
    scenarioId: string;
    responseTimeMs: string;
  }> = [];

  logs.forEach((log) => {
    rows.push({
      studentId: log.studentId,
      date: log.date,
      timestamp: log.timestamp,
      speechAct: log.speechAct,
      mode: log.mode,
      difficulty: log.difficultyLevel,
      scenarioTitle: log.scenarioTitle,
      scenarioDescription: log.scenarioDescription,
      studentResponse: log.studentResponse,
      aiFeedback: log.aiFeedback,
      score: log.score !== undefined ? `${log.score}/${log.maxScore ?? 10}` : 'N/A',
      rating: log.rating || 'N/A',
      modelExample: log.modelExample || 'N/A',
      assessmentSessionId: log.assessmentSessionId || '',
      sessionNumber: log.sessionNumber !== undefined ? String(log.sessionNumber) : '',
      slotIndex: log.slotIndex !== undefined ? String(log.slotIndex + 1) : '',
      scenarioId: log.scenarioId || '',
      responseTimeMs: log.responseTimeMs !== undefined ? String(log.responseTimeMs) : '',
    });
  });

  // If no raw logs exist yet, export current history sessions
  if (rows.length === 0) {
    history.forEach((h) => {
      const lastUserMsg = h.messages.filter((m) => m.role === 'user').pop();
      const lastAsstMsg = h.messages.filter((m) => m.role === 'assistant' && m.evaluation).pop();
      if (lastUserMsg) {
        rows.push({
          studentId: h.studentId || 'STUDENT',
          date: h.date,
          timestamp: h.timestamp,
          speechAct: h.speechAct,
          mode: h.mode || 'learning',
          difficulty: h.difficultyLevel || 'intermediate',
          scenarioTitle: h.scenarioTitle,
          scenarioDescription: 'College Level Speech Act Scenario',
          studentResponse: lastUserMsg.text || '',
          aiFeedback: lastAsstMsg?.evaluation?.summary || '',
          score: h.score !== undefined ? `${h.score}/10` : 'N/A',
          rating: lastAsstMsg?.evaluation?.rating || 'N/A',
          modelExample: lastAsstMsg?.evaluation?.modelResponse || '',
          assessmentSessionId: '',
          sessionNumber: '',
          slotIndex: '',
          scenarioId: '',
          responseTimeMs: '',
        });
      }
    });
  }

  const headers = [
    'Student ID',
    'Date',
    'Time',
    'Speech Act',
    'Mode',
    'Difficulty Tier',
    'Scenario Title',
    'Scenario Description',
    'Student Response',
    'AI Evaluation Critique',
    'Score',
    'Rating',
    'Model Correct Example',
    'Assessment Session ID',
    'Session Number',
    'Slot Number (1-15)',
    'Scenario ID',
    'Response Time (ms)',
  ];

  const csvContent = [
    headers.join(','),
    ...rows.map((r) =>
      [
        escapeCsv(r.studentId),
        escapeCsv(r.date),
        escapeCsv(r.timestamp),
        escapeCsv(r.speechAct),
        escapeCsv(r.mode),
        escapeCsv(r.difficulty),
        escapeCsv(r.scenarioTitle),
        escapeCsv(r.scenarioDescription),
        escapeCsv(r.studentResponse),
        escapeCsv(r.aiFeedback),
        escapeCsv(r.score),
        escapeCsv(r.rating),
        escapeCsv(r.modelExample),
        escapeCsv(r.assessmentSessionId),
        escapeCsv(r.sessionNumber),
        escapeCsv(r.slotIndex),
        escapeCsv(r.scenarioId),
        escapeCsv(r.responseTimeMs),
      ].join(',')
    ),
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SpeechActs_Research_Dataset_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Dedicated Assessment Sessions Export (1 row per session).
 * Contains aggregate scores per speech act and overall, ideal for longitudinal progress analysis.
 */
export function exportAssessmentSessionsToCsv(): void {
  const sessions = getAllAssessmentSessions();

  const headers = [
    'Student ID',
    'Session ID',
    'Session Number',
    'Difficulty Tier',
    'Status',
    'Started At',
    'Completed At',
    'Completed Scenarios',
    'Total Possible Scenarios',
    'Total Score',
    'Max Possible Score',
    'Overall Average (/10)',
    'Request Avg (/10)',
    'Refusal Avg (/10)',
    'Apology Avg (/10)',
  ];

  const rows = sessions.map((s) => {
    const completedCount = s.slots.filter((slot) => slot.status === 'completed').length;
    return [
      escapeCsv(s.studentId),
      escapeCsv(s.id),
      escapeCsv(String(s.sessionNumber)),
      escapeCsv(s.difficultyLevel),
      escapeCsv(s.status),
      escapeCsv(s.startedAt),
      escapeCsv(s.completedAt || ''),
      escapeCsv(String(completedCount)),
      escapeCsv(String(s.slots.length)),
      escapeCsv(s.totalScore !== undefined ? String(s.totalScore) : ''),
      escapeCsv(String(s.maxPossibleScore)),
      escapeCsv(s.averageScore !== undefined ? String(s.averageScore) : ''),
      escapeCsv(s.requestAvgScore !== undefined ? String(s.requestAvgScore) : ''),
      escapeCsv(s.refusalAvgScore !== undefined ? String(s.refusalAvgScore) : ''),
      escapeCsv(s.apologyAvgScore !== undefined ? String(s.apologyAvgScore) : ''),
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SpeechActs_Assessment_Sessions_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Dedicated Assessment Slots Export (1 row per scenario response in an assessment session).
 * 15 rows per complete session, showing granular student utterances and AI ratings.
 */
export function exportAssessmentSlotsToCsv(): void {
  const sessions = getAllAssessmentSessions();

  const headers = [
    'Student ID',
    'Session ID',
    'Session Number',
    'Difficulty Tier',
    'Slot Number (1-15)',
    'Speech Act',
    'Scenario ID',
    'Scenario Title',
    'Scenario Context',
    'Scenario Prompt',
    'Slot Status',
    'Student Response',
    'Response Time (ms)',
    'Response Timestamp',
    'Score (/10)',
    'Rating',
    'AI Feedback Summary',
    'Model Response',
  ];

  const rows: string[] = [];

  sessions.forEach((s) => {
    s.slots.forEach((slot) => {
      rows.push(
        [
          escapeCsv(s.studentId),
          escapeCsv(s.id),
          escapeCsv(String(s.sessionNumber)),
          escapeCsv(s.difficultyLevel),
          escapeCsv(String(slot.slotIndex + 1)),
          escapeCsv(slot.speechAct),
          escapeCsv(slot.scenarioId),
          escapeCsv(slot.scenarioTitle),
          escapeCsv(slot.scenarioContext),
          escapeCsv(slot.scenarioPromptQuestion),
          escapeCsv(slot.status),
          escapeCsv(slot.studentResponse || ''),
          escapeCsv(slot.responseTimeMs !== undefined ? String(slot.responseTimeMs) : ''),
          escapeCsv(slot.responseTimestamp || ''),
          escapeCsv(slot.evaluation?.overallScore !== undefined ? String(slot.evaluation.overallScore) : ''),
          escapeCsv(slot.evaluation?.rating || ''),
          escapeCsv(slot.evaluation?.summary || ''),
          escapeCsv(slot.evaluation?.modelResponse || ''),
        ].join(',')
      );
    });
  });

  const csvContent = [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SpeechActs_Assessment_Slots_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports complete research data as JSON.
 */
export function exportResearchDataToJson(): void {
  const logs = getSavedResearchLogs();
  const history = getSavedChatHistory();
  const assessmentSessions = getAllAssessmentSessions();

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    projectTitle: 'Web-based Adaptive Chatbot for Teaching Speech Acts (Request, Refusal & Apology)',
    targetGroup: 'College Students in Pakistan (Intermediate & College Level)',
    researchLogs: logs,
    historySessions: history,
    assessmentSessions,
  };

  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SpeechActs_Research_Data_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
