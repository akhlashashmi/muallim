import type { ResearchLogEntry, HistorySession, SpeechAct } from '../types/api';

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

/**
 * Exports all research data logs to CSV format for statistical analysis (Excel, SPSS, R).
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
    });
  });

  // If no raw logs exist yet, export current history sessions
  if (rows.length === 0) {
    history.forEach((h) => {
      const lastUserMsg = h.messages.filter((m) => m.role === 'user').pop();
      const lastAsstMsg = h.messages.filter((m) => m.role === 'assistant' && m.evaluation).pop();
      if (lastUserMsg) {
        rows.push({
          studentId: 'STUDENT',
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
        });
      }
    });
  }

  const escapeCsv = (str: string) => `"${(str || '').replace(/"/g, '""')}"`;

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
 * Exports complete research data as JSON.
 */
export function exportResearchDataToJson(): void {
  const logs = getSavedResearchLogs();
  const history = getSavedChatHistory();
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    projectTitle: 'Web-based Adaptive Chatbot for Teaching Speech Acts (Request, Refusal & Apology)',
    targetGroup: 'College Students in Pakistan (Intermediate & College Level)',
    researchLogs: logs,
    historySessions: history,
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
