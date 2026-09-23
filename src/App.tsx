import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { KeyRound } from 'lucide-react';
import type {
  ChatMessage,
  TeacherGender,
  GradeLevel,
  SpeechAct,
  DifficultyLevel,
  StudentProfile,
  HistorySession,
  SettingsSection,
  ScenarioPayload,
  AssessmentSession,
  EvaluationPayload,
} from './types/api';
import {
  resolveApiKey,
  saveApiKey,
  resolveChatModel,
  saveChatModel,
  generateScenario,
  generateScenarioWithRetry,
  evaluateResponse,
  evaluateOrCoachResponse,
  getPromptVersion,
} from './lib/gemini-rest';
import { resolveLiveModel, saveLiveModel } from './lib/gemini-live-client';
import { setTelemetryContext } from './lib/telemetry';
import {
  getSavedStudentProfile,
  studentLogout,
  updateStudentDifficulty,
  hashEmailSync,
} from './lib/student-identity';
import {
  getSavedChatHistory,
  addSessionToHistory,
  deleteSessionFromHistory,
  logResearchEntry,
} from './lib/research-data';
import {
  parseScenarioResponse,
  parseEvaluationResponse,
  parseInteractionResponse,
} from './lib/evaluator';
import {
  createAssessmentSession,
  getActiveSession,
  getCurrentSlot,
  submitSlotResponse,
  saveAssessmentSession,
  loadAssessmentSession,
  abandonSession,
  clearAllAssessmentSessions,
  isSessionComplete as checkSessionComplete,
  getSessionProgress,
  calculateSessionSummary,
  reconstructMessagesFromAssessmentSession,
  getAllStudentSessions,
  syncSessionFromMessages,
  reconstructAssessmentSessionFromHistory,
  deleteAssessmentSession,
  isAssessmentSlotScenarioValid,
} from './lib/assessment-session';
import { getAdaptiveScenario } from './lib/adaptive-scenarios';
import {
  syncAssessmentSessionToCloud,
  fetchAssessmentSessionsFromCloud,
  syncConversationToCloud,
  fetchConversationsFromCloud,
  deleteConversationFromCloud,
  deleteAssessmentSessionFromCloud,
} from './lib/cloud-client';
import { useLiveAudioCall } from './hooks/useLiveAudioCall';
import { stripThinkingPreamble, formatSpokenWordSpacing } from './lib/markdown-utils';

import { LoginScreen } from './components/LoginScreen';
import { Sidebar } from './components/Sidebar';
import { ChatPanel } from './components/ChatPanel';
import { SettingsPage } from './components/SettingsPage';
import { AdminResearchDataPage } from './components/AdminResearchDataPage';
import { VoiceBar } from './components/VoiceBar';
import {
  parsePath,
  getChatPath,
  getSettingsPath,
  getAdminResearchPath,
  getNewChatPath,
  navigateTo,
  subscribeToRoute,
} from './lib/router';

const LOCAL_STORAGE_SETTINGS = 'teacher_assistant_settings_v2';
const ACTIVE_SESSIONS_STORAGE_KEY = 'speech_acts_active_sessions_v2';

interface AppSettings {
  teacherGender: TeacherGender;
  gradeLevel: GradeLevel;
  voiceName: string;
  apiKey: string;
  chatModel: string;
  liveModel: string;
  teachingLanguage: 'english' | 'urdu';
}

interface ModeSessionState {
  messages: ChatMessage[];
  selectedSpeechAct: SpeechAct | null;
  activeSessionId: string | null;
  attemptNumber: number;
}

function loadSavedSettings(): AppSettings {
  let gender: TeacherGender = 'female';
  const grade: GradeLevel = 'college';
  let voice = 'Aoede';
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.teacherGender === 'male') gender = 'male';
      if (parsed.voiceName) voice = parsed.voiceName;
    }
  } catch { /* ignore */ }

  return {
    teacherGender: gender,
    gradeLevel: grade,
    voiceName: voice,
    apiKey: resolveApiKey(),
    chatModel: resolveChatModel(),
    liveModel: resolveLiveModel(),
    teachingLanguage: 'english',
  };
}

function sanitizeSavedMessages(messages: ChatMessage[]): ChatMessage[] {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter((m) => {
      // Discard any corrupt empty scenario messages (missing description or placeholder 'Scenario')
      if (m.scenario?.scenario) {
        const s = m.scenario.scenario;
        const title = (s.title || '').trim();
        const desc = (s.description || '').trim();
        if (!desc && (!title || title.toLowerCase() === 'scenario' || title.toLowerCase() === 'practice scenario')) {
          return false;
        }
      }
      return true;
    })
    .map((m) => {
      if (m.role === 'assistant' && m.text) {
        const clean = formatSpokenWordSpacing(stripThinkingPreamble(m.text)).trim();
        return clean !== m.text ? { ...m, text: clean } : m;
      }
      return m;
    });
}

function loadSavedActiveSessions(): Record<'learning' | 'assessment', ModeSessionState> {
  const defaults: Record<'learning' | 'assessment', ModeSessionState> = {
    learning: { messages: [], selectedSpeechAct: null, activeSessionId: null, attemptNumber: 1 },
    assessment: { messages: [], selectedSpeechAct: null, activeSessionId: null, attemptNumber: 1 },
  };
  try {
    const raw = localStorage.getItem(ACTIVE_SESSIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        learning: {
          ...defaults.learning,
          ...(parsed.learning || {}),
          messages: sanitizeSavedMessages(parsed.learning?.messages),
        },
        assessment: {
          ...defaults.assessment,
          ...(parsed.assessment || {}),
          messages: sanitizeSavedMessages(parsed.assessment?.messages),
        },
      };
    }
  } catch {
    // Ignore storage parse error
  }
  return defaults;
}

export function findActiveScenario(messages: ChatMessage[]): ScenarioPayload | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].scenario?.scenario) {
      return messages[i].scenario;
    }
  }
  return undefined;
}

export default function App() {
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(getSavedStudentProfile);

  // Initial route from URL to guarantee refresh survival on any deep link
  const initialRoute = parsePath(typeof window !== 'undefined' ? window.location.pathname : '/');

  const [activeView, setActiveView] = useState<'chat' | 'settings' | 'admin'>(initialRoute.view);
  const [activeMode, setActiveMode] = useState<'learning' | 'assessment'>(initialRoute.mode);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>(initialRoute.settingsSection);
  const [highlightSettingId, setHighlightSettingId] = useState<string | null>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      return window.location.hash.replace(/^#/, '');
    }
    return null;
  });

  // Independent active sessions for learning and assessment to ensure state is strictly preserved
  const [sessionsByMode, setSessionsByMode] = useState<
    Record<'learning' | 'assessment', ModeSessionState>
  >(() => {
    const saved = loadSavedActiveSessions();
    if (initialRoute.view === 'chat') {
      if (initialRoute.isNewChat && !initialRoute.sessionId) {
        saved[initialRoute.mode] = {
          messages: [],
          selectedSpeechAct: null,
          activeSessionId: null,
          attemptNumber: 1,
        };
      } else if (initialRoute.sessionId) {
        const history = getSavedChatHistory();
        const targetSession = history.find((s) => s.id === initialRoute.sessionId);
        if (targetSession) {
          const mode = targetSession.mode || initialRoute.mode;
          saved[mode] = {
            messages: targetSession.messages,
            selectedSpeechAct: targetSession.speechAct,
            activeSessionId: targetSession.id,
            attemptNumber: 1,
          };
        }
      }
    }
    return saved;
  });

  // Sync route changes (e.g. popstate / browser back & forward)
  useEffect(() => {
    return subscribeToRoute((route) => {
      setActiveView(route.view);
      setActiveMode(route.mode);
      setSettingsSection(route.settingsSection);

      if (route.view === 'chat') {
        if (route.isNewChat && !route.sessionId) {
          setSessionsByMode((prev) => ({
            ...prev,
            [route.mode]: {
              messages: [],
              selectedSpeechAct: null,
              activeSessionId: null,
              attemptNumber: 1,
            },
          }));
        } else if (route.sessionId) {
          const history = getSavedChatHistory();
          const targetSession = history.find((s) => s.id === route.sessionId);
          if (targetSession) {
            setSessionsByMode((prev) => ({
              ...prev,
              [route.mode]: {
                messages: targetSession.messages,
                selectedSpeechAct: targetSession.speechAct,
                activeSessionId: targetSession.id,
                attemptNumber: 1,
              },
            }));

            if (route.mode === 'assessment') {
              const allSessions = getAllStudentSessions(studentProfile.studentId, studentProfile.email);
              let matched = allSessions.find(
                (s) => s.id === targetSession.id || (targetSession.assessmentSessionId && s.id === targetSession.assessmentSessionId)
              );
              if (!matched && targetSession.scenarioTitle) {
                const numMatch = targetSession.scenarioTitle.match(/#(\d+)/);
                if (numMatch) {
                  const num = parseInt(numMatch[1], 10);
                  matched = allSessions.find((s) => s.sessionNumber === num);
                }
              }
              const synced = matched
                ? syncSessionFromMessages(matched, targetSession.messages || [])
                : reconstructAssessmentSessionFromHistory(targetSession, studentProfile);
              setActiveAssessmentSession(synced);
              saveAssessmentSession(synced);
            }
          }
        }
      }
    });
  }, []);

  // Sync active sessions so student never loses ongoing conversations on page refresh
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(sessionsByMode));
    } catch {
      // Ignore storage errors
    }
  }, [sessionsByMode]);

  const currentModeSession = sessionsByMode[activeMode];
  const messages = currentModeSession.messages;
  const selectedSpeechAct = currentModeSession.selectedSpeechAct;
  const activeSessionId = currentModeSession.activeSessionId;
  const attemptNumber = currentModeSession.attemptNumber;

  const [historySessions, setHistorySessions] = useState<HistorySession[]>(getSavedChatHistory);

  const userSessions = useMemo(() => {
    const activeEmail = (studentProfile.email || '').trim().toLowerCase();
    const activeUser = (studentProfile.studentId || studentProfile.name || '').trim().toLowerCase();
    if (!activeEmail && !activeUser) return historySessions;
    return historySessions.filter((s) => {
      if (!s.studentId) return true;
      const sId = s.studentId.trim().toLowerCase();
      return sId === activeEmail || sId === activeUser;
    });
  }, [historySessions, studentProfile]);

  const [settings, setSettings] = useState<AppSettings>(loadSavedSettings);
  const [isSending, setIsSending] = useState(false);
  const callOriginModeRef = useRef<'learning' | 'assessment' | null>(null);

  // Structured assessment session state
  const [activeAssessmentSession, setActiveAssessmentSession] = useState<AssessmentSession | null>(
    () => {
      const active = getActiveSession(studentProfile.studentId, studentProfile.email);
      if (active) return active;
      if (initialRoute.mode === 'assessment' && initialRoute.sessionId) {
        const history = getSavedChatHistory();
        const target = history.find((s) => s.id === initialRoute.sessionId);
        if (target) {
          return reconstructAssessmentSessionFromHistory(target, studentProfile);
        }
      }
      return null;
    }
  );
  const assessmentSlotStartRef = useRef<number>(0); // timestamp when current slot was shown

  // Synchronize telemetry metadata with Cloudflare Analytics Engine (0 D1 writes)
  useEffect(() => {
    setTelemetryContext({
      userEmail: studentProfile?.email,
      participantHash: studentProfile?.email ? hashEmailSync(studentProfile.email) : undefined,
      speechAct: sessionsByMode[activeMode]?.selectedSpeechAct || undefined,
      mode: activeMode,
      sessionId: activeAssessmentSession?.id || sessionsByMode[activeMode]?.activeSessionId || undefined,
    });
  }, [studentProfile?.email, activeMode, sessionsByMode, activeAssessmentSession?.id]);

  /**
   * Pre-fetch cache: stores AI-generated scenario data keyed by slotIndex.
   * Populated in the background after a student submits their current slot.
   * Consumed by loadAndPresentAssessmentSlot for instant presentation.
   */
  const prefetchCacheRef = useRef<Map<number, {
    scenarioTitle: string;
    scenarioDescription: string;
    scenarioContext: string;
    scenarioPromptQuestion: string;
    sessionId: string; // guard: only use if session matches
  }>>(new Map());

  /** Tracks the in-flight prefetch promise to avoid duplicate calls */
  const prefetchInFlightRef = useRef<number | null>(null);

  // Fetch central history & in-progress assessment sessions from Cloudflare D1 on mount/email change
  useEffect(() => {
    if (!studentProfile.isAuthenticated || !studentProfile.email) return;
    const email = studentProfile.email;
    let isCancelled = false;

    async function loadCloudData() {
      try {
        const cloudConvs = await fetchConversationsFromCloud(email);
        if (!isCancelled && cloudConvs.length > 0) {
          setHistorySessions((prev) => {
            const map = new Map<string, HistorySession>();
            cloudConvs.forEach((c) => map.set(c.id, c));
            prev.forEach((p) => map.set(p.id, p));
            return Array.from(map.values());
          });
        }

        const cloudAssessmentSessions = await fetchAssessmentSessionsFromCloud(email);
        if (!isCancelled && cloudAssessmentSessions.length > 0) {
          // Persist all assessment sessions to local storage for instant offline/cross-tab access
          cloudAssessmentSessions.forEach((s) => saveAssessmentSession(s));

          setSessionsByMode((prev) => {
            const currentChatId = prev.assessment.activeSessionId;
            const currentMsgs = prev.assessment.messages;

            let matchedSession: AssessmentSession | undefined;
            if (currentChatId) {
              matchedSession = cloudAssessmentSessions.find((s) => s.id === currentChatId);
            }
            if (!matchedSession && currentMsgs.length > 0) {
              matchedSession = cloudAssessmentSessions.find((s) => s.status === 'in_progress') || cloudAssessmentSessions[0];
            }
            if (!matchedSession) {
              matchedSession = cloudAssessmentSessions.find((s) => s.status === 'in_progress');
            }

            if (matchedSession) {
              const matchingConv = cloudConvs.find(
                (c) =>
                  c.mode === 'assessment' &&
                  (c.id === matchedSession!.id ||
                    (matchedSession!.sessionNumber && c.scenarioTitle?.includes(`#${matchedSession!.sessionNumber}`)))
              );

              const sessionMsgs =
                currentMsgs.length > 0
                  ? currentMsgs
                  : matchingConv?.messages && matchingConv.messages.length > 0
                    ? matchingConv.messages
                    : reconstructMessagesFromAssessmentSession(matchedSession, studentProfile.name);

              const synced = sessionMsgs.length > 0
                ? syncSessionFromMessages(matchedSession, sessionMsgs)
                : matchedSession;

              setActiveAssessmentSession(synced);
              saveAssessmentSession(synced);

              const currentSlot = getCurrentSlot(synced);
              return {
                ...prev,
                assessment: {
                  messages: sessionMsgs,
                  selectedSpeechAct: currentSlot?.speechAct || 'request',
                  activeSessionId: synced.id,
                  attemptNumber: 1,
                },
              };
            }

            return prev;
          });
        }
      } catch {
        // Fall back seamlessly to local cache
      }
    }

    void loadCloudData();
    return () => {
      isCancelled = true;
    };
  }, [studentProfile.isAuthenticated, studentProfile.email]);

  const {
    state: callState,
    startCall,
    endCall,
    toggleMute,
  } = useLiveAudioCall();

  const handleEndCall = useCallback(async () => {
    await endCall();
    const targetMode: 'learning' | 'assessment' = callOriginModeRef.current || activeMode;
    callOriginModeRef.current = null;
    const current = sessionsByMode[targetMode];
    if (current.messages.length > 0) {
      const activeScenario = findActiveScenario(current.messages);
      const effectiveSpeechAct = current.selectedSpeechAct || 'request';
      const title =
        activeScenario?.scenario.title ||
        (current.selectedSpeechAct
          ? `${current.selectedSpeechAct.toUpperCase()} Session`
          : 'Spoken Voice Practice');
      const todayDate = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const lastEval = [...current.messages].reverse().find((m) => m.evaluation)?.evaluation;
      const effectiveSessionId = current.activeSessionId || crypto.randomUUID();

      const sessionToSave: HistorySession = {
        id: effectiveSessionId,
        speechAct: effectiveSpeechAct,
        mode: targetMode,
        scenarioTitle: title,
        date: todayDate,
        timestamp: nowTime,
        score: lastEval?.overallScore,
        maxScore: lastEval ? 10 : undefined,
        difficultyLevel: studentProfile.difficultyLevel,
        messages: current.messages,
        studentId: studentProfile.studentId || studentProfile.name,
      };
      const updated = addSessionToHistory(sessionToSave);
      setHistorySessions(updated);
      setSessionsByMode((prev) => {
        const next = {
          ...prev,
          [targetMode]: {
            ...prev[targetMode],
            activeSessionId: effectiveSessionId,
            selectedSpeechAct: effectiveSpeechAct,
          },
        };
        try {
          localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    }
  }, [endCall, activeMode, sessionsByMode, studentProfile]);

  const teacherName =
    settings.teacherGender === 'male' ? 'Dr. David Miller' : 'Dr. Sarah Mitchell';
  const isCallActive = ['permission', 'connecting', 'live', 'reconnecting'].includes(
    callState.status
  );
  const isKeyMissing = !settings.apiKey.trim();

  /* ── Start a new speech act session for the active mode ── */
  const handleStartSpeechAct = async (
    act: SpeechAct,
    targetMode: 'learning' | 'assessment' = activeMode
  ) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const asstMsgId = crypto.randomUUID();
    const sessionId = crypto.randomUUID();

    // Immediately sync URL so browser address bar reflects the active speech act session
    navigateTo(getChatPath(targetMode, sessionId), true);

    const pendingMsg: ChatMessage = {
      id: asstMsgId,
      role: 'assistant',
      text: '',
      pending: true,
      timestamp: nowTime,
    };

    setSessionsByMode((prev) => ({
      ...prev,
      [targetMode]: {
        messages: [pendingMsg],
        selectedSpeechAct: act,
        activeSessionId: sessionId,
        attemptNumber: 1,
      },
    }));
    setIsSending(true);

    if (!settings.apiKey.trim()) {
      setSessionsByMode((prev) => ({
        ...prev,
        [targetMode]: {
          ...prev[targetMode],
          messages: [
            {
              id: asstMsgId,
              role: 'assistant',
              text: 'Please connect your Gemini API key in **Settings** to generate live scenarios.',
              failed: true,
              timestamp: nowTime,
            },
          ],
        },
      }));
      setIsSending(false);
      return;
    }

    try {
      const payload = await generateScenarioWithRetry({
        apiKey: settings.apiKey,
        teacherGender: settings.teacherGender,
        gradeLevel: 'college',
        chatModel: settings.chatModel,
        speechAct: act,
        mode: targetMode,
        difficulty: studentProfile.difficultyLevel,
        teachingLanguage: settings.teachingLanguage,
        studentName: studentProfile.name,
      });

      const firstName = studentProfile.name.split(' ')[0] || 'there';
      const initialAsstMsg: ChatMessage = {
        id: asstMsgId,
        role: 'assistant',
        text:
          targetMode === 'learning'
            ? `Hello ${firstName}! Let's practice making polite and effective **${act}s** in everyday college life. Read the scenario below, check out the quick tips, and give it a try in your own words!`
            : `Welcome to your **${act}** assessment, ${firstName}. Take your time to read the situation below, then respond in English as you naturally would in real life.`,
        scenario: payload,
        timestamp: nowTime,
      };

      setSessionsByMode((prev) => ({
        ...prev,
        [targetMode]: {
          ...prev[targetMode],
          messages: [initialAsstMsg],
        },
      }));

      // Locally save initial session so it is preserved immediately in history
      const initialSession: HistorySession = {
        id: sessionId,
        speechAct: act,
        mode: targetMode,
        scenarioTitle: payload.scenario.title || `${act.toUpperCase()} scenario`,
        date: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        timestamp: nowTime,
        difficultyLevel: studentProfile.difficultyLevel,
        messages: [initialAsstMsg],
        studentId: studentProfile.studentId || studentProfile.name,
      };
      const updatedHistory = addSessionToHistory(initialSession);
      setHistorySessions(updatedHistory);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to connect to the AI. Please try again.';
      setSessionsByMode((prev) => ({
        ...prev,
        [targetMode]: {
          ...prev[targetMode],
          messages: [
            {
              id: asstMsgId,
              role: 'assistant',
              text: msg,
              failed: true,
              timestamp: nowTime,
            },
          ],
        },
      }));
    } finally {
      setIsSending(false);
    }
  };

  const handleViewChange = (view: 'chat' | 'settings' | 'admin') => {
    setActiveView(view);
    if (view === 'admin') {
      navigateTo(getAdminResearchPath());
    } else if (view === 'settings') {
      navigateTo(getSettingsPath(settingsSection));
    } else {
      const currentId = sessionsByMode[activeMode]?.activeSessionId;
      navigateTo(getChatPath(activeMode, currentId));
    }
  };

  const handleSelectSettingsSection = (sec: SettingsSection) => {
    setSettingsSection(sec);
    setHighlightSettingId(null);
    setActiveView('settings');
    navigateTo(getSettingsPath(sec));
  };

  const handleOpenApiKeySettings = () => {
    setSettingsSection('ai');
    setActiveView('settings');
    setHighlightSettingId('setting-row-apikey');
    navigateTo('/settings/ai-engine#setting-row-apikey');
  };

  const handleModeChange = (newMode: 'learning' | 'assessment') => {
    if (isCallActive) return;
    setActiveMode(newMode);
    const targetSessionId = sessionsByMode[newMode]?.activeSessionId;
    navigateTo(getChatPath(newMode, targetSessionId));
  };

  // Resets only the active mode's chat, leaving the other mode's session intact!
  const handleNewChat = () => {
    if (isCallActive) {
      void endCall();
    }
    const current = sessionsByMode[activeMode];
    if (current.messages.length > 0) {
      const activeScenario = findActiveScenario(current.messages);
      const effectiveSpeechAct = current.selectedSpeechAct || 'request';
      const title =
        activeScenario?.scenario.title ||
        (current.selectedSpeechAct
          ? `${current.selectedSpeechAct.toUpperCase()} Session`
          : 'Spoken Voice Practice');
      const todayDate = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const lastEval = [...current.messages].reverse().find((m) => m.evaluation)?.evaluation;

      const sessionToSave: HistorySession = {
        id: current.activeSessionId || crypto.randomUUID(),
        speechAct: effectiveSpeechAct,
        mode: activeMode,
        scenarioTitle: title,
        date: todayDate,
        timestamp: nowTime,
        score: lastEval?.overallScore,
        maxScore: lastEval ? 10 : undefined,
        difficultyLevel: studentProfile.difficultyLevel,
        messages: current.messages,
        studentId: studentProfile.studentId || studentProfile.name,
      };
      const updated = addSessionToHistory(sessionToSave);
      setHistorySessions(updated);
    }

    if (activeMode === 'assessment' && activeAssessmentSession && activeAssessmentSession.status === 'in_progress') {
      abandonSession(activeAssessmentSession);
      setActiveAssessmentSession(null);
    }

    setSessionsByMode((prev) => {
      const next = {
        ...prev,
        [activeMode]: {
          messages: [],
          selectedSpeechAct: null,
          activeSessionId: null,
          attemptNumber: 1,
        },
      };
      try {
        localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    setActiveView('chat');
    navigateTo(getNewChatPath(activeMode));
  };

  const handleSelectSession = (session: HistorySession) => {
    if (isCallActive) return;
    const sessionMode = session.mode || activeMode;
    setActiveMode(sessionMode);
    setActiveView('chat');

    if (sessionMode === 'assessment') {
      const allSessions = getAllStudentSessions(studentProfile.studentId, studentProfile.email);
      let matched = allSessions.find(
        (s) => s.id === session.id || (session.assessmentSessionId && s.id === session.assessmentSessionId)
      );

      if (!matched && session.scenarioTitle) {
        const numMatch = session.scenarioTitle.match(/#(\d+)/);
        if (numMatch) {
          const num = parseInt(numMatch[1], 10);
          matched = allSessions.find((s) => s.sessionNumber === num);
        }
      }

      if (matched) {
        matched = syncSessionFromMessages(matched, session.messages || []);
      } else {
        matched = reconstructAssessmentSessionFromHistory(session, studentProfile);
      }

      saveAssessmentSession(matched);
      setActiveAssessmentSession(matched);
    }

    setSessionsByMode((prev) => {
      const next = {
        ...prev,
        [sessionMode]: {
          messages: session.messages || [],
          selectedSpeechAct: session.speechAct || null,
          activeSessionId: session.id,
          attemptNumber: 1,
        },
      };
      try {
        localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    navigateTo(getChatPath(sessionMode, session.id));
  };

  const handleDeleteSession = (sessionId: string) => {
    const target = historySessions.find((s) => s.id === sessionId);
    const allAssessments = getAllStudentSessions(studentProfile.studentId, studentProfile.email);
    const matchedAssessment = allAssessments.find(
      (a) =>
        a.id === sessionId ||
        (target?.assessmentSessionId && a.id === target.assessmentSessionId) ||
        (target?.sessionNumber && a.sessionNumber === target.sessionNumber)
    );

    const assessmentIdToDelete = matchedAssessment?.id || target?.assessmentSessionId || sessionId;

    // 1. Delete from chat history in local storage & React state
    const updated = deleteSessionFromHistory(sessionId);
    setHistorySessions(updated);

    // 2. Delete from assessment sessions in local storage
    deleteAssessmentSession(sessionId);
    if (assessmentIdToDelete) {
      deleteAssessmentSession(assessmentIdToDelete);
    }
    if (target?.assessmentSessionId) {
      deleteAssessmentSession(target.assessmentSessionId);
    }

    // 3. Clear activeAssessmentSession if it matches
    if (
      activeAssessmentSession?.id === sessionId ||
      activeAssessmentSession?.id === assessmentIdToDelete ||
      activeAssessmentSession?.id === target?.assessmentSessionId
    ) {
      setActiveAssessmentSession(null);
    }

    // 4. Reset active mode state if the deleted session was currently open
    let wasCurrentActive = false;
    setSessionsByMode((prev) => {
      let changed = false;
      const next = { ...prev };
      if (next.learning.activeSessionId === sessionId) {
        next.learning = { messages: [], selectedSpeechAct: null, activeSessionId: null, attemptNumber: 1 };
        changed = true;
        if (activeMode === 'learning') wasCurrentActive = true;
      }
      if (
        next.assessment.activeSessionId === sessionId ||
        next.assessment.activeSessionId === assessmentIdToDelete ||
        (target?.assessmentSessionId && next.assessment.activeSessionId === target.assessmentSessionId)
      ) {
        next.assessment = { messages: [], selectedSpeechAct: null, activeSessionId: null, attemptNumber: 1 };
        changed = true;
        if (activeMode === 'assessment') wasCurrentActive = true;
      }
      if (changed) {
        try {
          localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
        } catch { /* ignore */ }
      }
      return changed ? next : prev;
    });

    if (wasCurrentActive) {
      navigateTo(getNewChatPath(activeMode));
    }

    // 5. Delete permanently from Cloudflare D1
    if (studentProfile.email) {
      void deleteConversationFromCloud(sessionId, studentProfile.email);
      void deleteAssessmentSessionFromCloud(sessionId, studentProfile.email);
      if (assessmentIdToDelete && assessmentIdToDelete !== sessionId) {
        void deleteAssessmentSessionFromCloud(assessmentIdToDelete, studentProfile.email);
        void deleteConversationFromCloud(assessmentIdToDelete, studentProfile.email);
      }
      if (target?.assessmentSessionId && target.assessmentSessionId !== sessionId && target.assessmentSessionId !== assessmentIdToDelete) {
        void deleteAssessmentSessionFromCloud(target.assessmentSessionId, studentProfile.email);
        void deleteConversationFromCloud(target.assessmentSessionId, studentProfile.email);
      }
    }
  };

  const handleNextScenario = () => {
    const targetMode = activeMode;
    const current = sessionsByMode[targetMode];
    if (current.selectedSpeechAct) {
      setSessionsByMode((prev) => ({
        ...prev,
        [targetMode]: {
          ...prev[targetMode],
          attemptNumber: prev[targetMode].attemptNumber + 1,
        },
      }));
      void handleStartSpeechAct(current.selectedSpeechAct, targetMode);
    }
  };

  /* ── Assessment Session Handlers ── */

  /**
   * Converts an assessment slot into a ScenarioPayload for rendering.
   */
  const slotToScenarioPayload = (slot: NonNullable<ReturnType<typeof getCurrentSlot>>): ScenarioPayload => ({
    speechAct: slot.speechAct,
    scenario: {
      title: slot.scenarioTitle && slot.scenarioTitle.trim().toLowerCase() !== 'scenario'
        ? slot.scenarioTitle
        : `${slot.speechAct.charAt(0).toUpperCase() + slot.speechAct.slice(1)} Scenario`,
      context: slot.scenarioContext || '',
      relationship: 'You → Other',
      powerDistance: 'medium',
      imposition: 'medium',
      description: slot.scenarioDescription || '',
      promptQuestion: slot.scenarioPromptQuestion || 'How would you respond in English in this situation?',
    },
  });

  /**
   * Presents an assessment slot as a chat message.
   */
  const presentAssessmentSlot = (
    session: AssessmentSession,
    slotIdx: number,
    existingMessages: ChatMessage[]
  ): ChatMessage[] => {
    const slot = session.slots[slotIdx];
    if (!slot) return existingMessages;

    // Safety fallback: if slot does not have a fully populated scenario, backfill from adaptive scenario bank!
    let effectiveSlot = slot;
    if (!isAssessmentSlotScenarioValid(slot)) {
      const fallback = getAdaptiveScenario(
        slot.speechAct,
        session.difficultyLevel || studentProfile.difficultyLevel || 'intermediate'
      );
      effectiveSlot = {
        ...slot,
        scenarioId: slot.scenarioId || fallback.id,
        scenarioTitle: slot.scenarioTitle && slot.scenarioTitle.trim().toLowerCase() !== 'scenario'
          ? slot.scenarioTitle
          : fallback.title,
        scenarioDescription: slot.scenarioDescription?.trim() || fallback.description,
        scenarioContext: slot.scenarioContext?.trim() || fallback.context,
        scenarioPromptQuestion: slot.scenarioPromptQuestion?.trim() || fallback.promptQuestion,
      };
    }

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const firstName = studentProfile.name.split(' ')[0] || 'there';
    const progress = getSessionProgress(session);
    const actLabel = effectiveSlot.speechAct.charAt(0).toUpperCase() + effectiveSlot.speechAct.slice(1);

    const scenarioMsg: ChatMessage = {
      id: `slot-scenario-${effectiveSlot.scenarioId}-${slotIdx}`,
      role: 'assistant',
      text: `**Scenario ${progress.completed + 1} of ${progress.total}** — ${actLabel} (${progress.currentScenarioInAct}/5)\n\nRead the situation below, ${firstName}, and respond in English as you naturally would.`,
      scenario: slotToScenarioPayload(effectiveSlot),
      timestamp: nowTime,
    };

    assessmentSlotStartRef.current = Date.now();
    return [...existingMessages, scenarioMsg];
  };

  /**
   * Helper to persist an assessment session's conversation to history & cloud.
   */
  const syncAssessmentHistorySession = useCallback(
    (session: AssessmentSession, speechAct: SpeechAct, messages: ChatMessage[]) => {
      const todayDate = new Date().toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric',
      });
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const historySession: HistorySession = {
        id: session.id,
        speechAct,
        mode: 'assessment',
        scenarioTitle: `Assessment Session #${session.sessionNumber}`,
        date: todayDate,
        timestamp: nowTime,
        difficultyLevel: studentProfile.difficultyLevel,
        messages,
        studentId: studentProfile.email || studentProfile.studentId || studentProfile.name,
        sessionNumber: session.sessionNumber,
        assessmentSessionId: session.id,
      };
      const updated = addSessionToHistory(historySession);
      setHistorySessions(updated);
      void syncConversationToCloud(historySession, studentProfile);
    },
    [studentProfile]
  );

  /**
   * Loads or dynamically generates the scenario for the specified assessment slot with AI retries,
   * then presents it in the chat messages. Checks prefetch cache first for instant delivery.
   */
  const loadAndPresentAssessmentSlot = useCallback(
    async (
      session: AssessmentSession,
      slotIdx: number,
      baseMessages: ChatMessage[]
    ): Promise<void> => {
      const slot = session.slots[slotIdx];
      if (!slot) return;

      // ── 1. Already generated (resumed / pre-saved in session) → present instantly ──
      if (isAssessmentSlotScenarioValid(slot)) {
        const messagesWithSlot = presentAssessmentSlot(session, slotIdx, baseMessages);
        setSessionsByMode((prev) => {
          const next = {
            ...prev,
            assessment: {
              ...prev.assessment,
              messages: messagesWithSlot,
              selectedSpeechAct: slot.speechAct,
              activeSessionId: session.id,
              attemptNumber: 1,
            },
          };
          try {
            localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
          } catch { /* ignore */ }
          return next;
        });
        syncAssessmentHistorySession(session, slot.speechAct, messagesWithSlot);
        return;
      }

      // ── 2. Check prefetch cache for instant delivery ──
      const cached = prefetchCacheRef.current.get(slotIdx);
      if (
        cached &&
        cached.sessionId === session.id &&
        cached.scenarioTitle?.trim() &&
        cached.scenarioTitle.trim().toLowerCase() !== 'scenario' &&
        cached.scenarioDescription?.trim() &&
        cached.scenarioDescription.trim().length > 10
      ) {
        prefetchCacheRef.current.delete(slotIdx);
        const updatedSlots = [...session.slots];
        updatedSlots[slotIdx] = {
          ...slot,
          scenarioId: slot.scenarioId || `slot-${slot.speechAct}-${slotIdx}`,
          scenarioTitle: cached.scenarioTitle,
          scenarioDescription: cached.scenarioDescription,
          scenarioContext: cached.scenarioContext,
          scenarioPromptQuestion: cached.scenarioPromptQuestion,
        };
        const updatedSession: AssessmentSession = { ...session, slots: updatedSlots };
        setActiveAssessmentSession(updatedSession);
        saveAssessmentSession(updatedSession);
        void syncAssessmentSessionToCloud(updatedSession, studentProfile);

        const finalMessages = presentAssessmentSlot(updatedSession, slotIdx, baseMessages);
        setSessionsByMode((prev) => {
          const next = {
            ...prev,
            assessment: {
              ...prev.assessment,
              messages: finalMessages,
              selectedSpeechAct: slot.speechAct,
              activeSessionId: session.id,
              attemptNumber: 1,
            },
          };
          try {
            localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
          } catch { /* ignore */ }
          return next;
        });
        syncAssessmentHistorySession(updatedSession, slot.speechAct, finalMessages);
        console.log(`[Prefetch] Slot ${slotIdx} served from cache — instant delivery`);
        return;
      }

      // ── 3. Dynamic generation via AI with shimmer skeleton loading state ──
      const loadingMsgId = `slot-loading-${slot.speechAct}-${slotIdx}-${Date.now()}`;
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      const loadingMsg: ChatMessage = {
        id: loadingMsgId,
        role: 'assistant',
        text: '',
        scenarioLoading: true,
        scenario: { speechAct: slot.speechAct, scenario: undefined as any },
        timestamp: nowTime,
      };

      setSessionsByMode((prev) => ({
        ...prev,
        assessment: {
          ...prev.assessment,
          messages: [...baseMessages, loadingMsg],
          selectedSpeechAct: slot.speechAct,
          activeSessionId: session.id,
          attemptNumber: 1,
        },
      }));

      try {
        const generated = await generateScenarioWithRetry({
          apiKey: settings.apiKey,
          teacherGender: settings.teacherGender,
          gradeLevel: 'college',
          chatModel: settings.chatModel,
          speechAct: slot.speechAct,
          mode: 'assessment',
          difficulty: session.difficultyLevel || studentProfile.difficultyLevel || 'intermediate',
          teachingLanguage: settings.teachingLanguage,
          studentName: studentProfile.name,
        });

        const updatedSlots = [...session.slots];
        updatedSlots[slotIdx] = {
          ...slot,
          scenarioId: slot.scenarioId || `slot-${slot.speechAct}-${slotIdx}`,
          scenarioTitle: generated.scenario.title,
          scenarioDescription: generated.scenario.description,
          scenarioContext: generated.scenario.context,
          scenarioPromptQuestion: generated.scenario.promptQuestion,
        };

        const updatedSession: AssessmentSession = {
          ...session,
          slots: updatedSlots,
        };

        setActiveAssessmentSession(updatedSession);
        saveAssessmentSession(updatedSession);
        void syncAssessmentSessionToCloud(updatedSession, studentProfile);

        const finalMessages = presentAssessmentSlot(updatedSession, slotIdx, baseMessages);

        setSessionsByMode((prev) => {
          const next = {
            ...prev,
            assessment: {
              ...prev.assessment,
              messages: finalMessages,
              selectedSpeechAct: slot.speechAct,
              activeSessionId: session.id,
              attemptNumber: 1,
            },
          };
          try {
            localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
          } catch { /* ignore */ }
          return next;
        });

        syncAssessmentHistorySession(updatedSession, slot.speechAct, finalMessages);
      } catch (err) {
        console.error('[Assessment] Failed to generate scenario with retry:', err);
        const actLabel = slot.speechAct.charAt(0).toUpperCase() + slot.speechAct.slice(1);
        const errorText = err instanceof Error && err.message.includes('API Key')
          ? `Please add your Gemini API Key in Settings to generate AI scenarios for **${actLabel}**, or click **Use Standard Scenario** below.`
          : `Unable to generate scenario for **${actLabel}** right now due to a network or AI service error. Please check your connection and API key.`;

        const failMsg: ChatMessage = {
          id: `slot-fail-${slotIdx}-${Date.now()}`,
          role: 'assistant',
          text: errorText,
          failed: true,
          errorType: 'scenario_generation',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setSessionsByMode((prev) => ({
          ...prev,
          assessment: {
            ...prev.assessment,
            messages: [...baseMessages, failMsg],
            selectedSpeechAct: slot.speechAct,
            activeSessionId: session.id,
            attemptNumber: 1,
          },
        }));
      }
    },
    [
      settings.apiKey,
      settings.teacherGender,
      settings.chatModel,
      settings.teachingLanguage,
      studentProfile,
      syncAssessmentHistorySession,
    ]
  );

  /**
   * Pre-fetches the next assessment slot's scenario in the background.
   * Called after the student submits their response for the current slot.
   * The result is stored in prefetchCacheRef for instant delivery when the student advances.
   */
  const prefetchNextSlotScenario = useCallback(
    (session: AssessmentSession, currentSlotIdx: number) => {
      const nextIdx = currentSlotIdx + 1;
      if (nextIdx >= session.slots.length) return; // no more slots
      const nextSlot = session.slots[nextIdx];
      if (!nextSlot || nextSlot.status === 'completed') return;
      if (isAssessmentSlotScenarioValid(nextSlot)) return; // already generated

      // Don't re-fetch if already in flight for this slot
      if (prefetchInFlightRef.current === nextIdx) return;
      prefetchInFlightRef.current = nextIdx;

      console.log(`[Prefetch] Starting background generation for slot ${nextIdx} (${nextSlot.speechAct})`);

      generateScenarioWithRetry({
        apiKey: settings.apiKey,
        teacherGender: settings.teacherGender,
        gradeLevel: 'college',
        chatModel: settings.chatModel,
        speechAct: nextSlot.speechAct,
        mode: 'assessment',
        difficulty: session.difficultyLevel || studentProfile.difficultyLevel || 'intermediate',
        teachingLanguage: settings.teachingLanguage,
        studentName: studentProfile.name,
      })
        .then((generated) => {
          prefetchCacheRef.current.set(nextIdx, {
            scenarioTitle: generated.scenario.title,
            scenarioDescription: generated.scenario.description,
            scenarioContext: generated.scenario.context,
            scenarioPromptQuestion: generated.scenario.promptQuestion,
            sessionId: session.id,
          });
          console.log(`[Prefetch] Slot ${nextIdx} cached successfully — ready for instant delivery`);
        })
        .catch((err) => {
          console.warn(`[Prefetch] Slot ${nextIdx} failed (non-blocking):`, err);
        })
        .finally(() => {
          if (prefetchInFlightRef.current === nextIdx) {
            prefetchInFlightRef.current = null;
          }
        });
    },
    [settings.apiKey, settings.teacherGender, settings.chatModel, settings.teachingLanguage, studentProfile]
  );

  /**
   * Creates a new structured assessment session (15 scenarios)
   * and presents the first scenario in the chat.
   */
  const handleStartAssessmentSession = () => {
    if (!settings.apiKey.trim()) {
      setActiveView('settings');
      return;
    }

    const session = createAssessmentSession(
      studentProfile.studentId,
      studentProfile.difficultyLevel,
      studentProfile.email,
      studentProfile.name
    );
    setActiveAssessmentSession(session);
    void syncAssessmentSessionToCloud(session, studentProfile);

    // Clear any stale prefetch cache from previous sessions
    prefetchCacheRef.current.clear();
    prefetchInFlightRef.current = null;

    // Use session.id as the primary sessionId so the chat conversation and assessment session share the same ID
    const sessionId = session.id;
    navigateTo(getChatPath('assessment', sessionId), true);

    // Present or generate the first scenario dynamically
    void loadAndPresentAssessmentSlot(session, 0, []);
  };

  /**
   * Advances to the next assessment slot after the current one has been evaluated.
   */
  const handleAdvanceAssessmentSlot = () => {
    if (!activeAssessmentSession) return;
    if (checkSessionComplete(activeAssessmentSession)) return;

    // Find the next incomplete slot
    let nextSlotIdx = activeAssessmentSession.currentSlotIndex;
    let nextSlot = activeAssessmentSession.slots[nextSlotIdx];

    if (!nextSlot || nextSlot.status === 'completed') {
      const firstIncompleteIdx = activeAssessmentSession.slots.findIndex((s) => s.status !== 'completed');
      if (firstIncompleteIdx === -1) {
        // All 15 slots completed! Mark session complete
        const completedSession = {
          ...activeAssessmentSession,
          status: 'completed' as const,
          completedAt: new Date().toISOString(),
        };
        const summary = calculateSessionSummary(completedSession);
        Object.assign(completedSession, summary);
        setActiveAssessmentSession(completedSession);
        saveAssessmentSession(completedSession);
        void syncAssessmentSessionToCloud(completedSession, studentProfile);
        return;
      }
      nextSlotIdx = firstIncompleteIdx;
      nextSlot = activeAssessmentSession.slots[firstIncompleteIdx];
    }

    // Ensure next slot is marked active
    const updatedSlots = [...activeAssessmentSession.slots];
    updatedSlots[nextSlotIdx] = {
      ...updatedSlots[nextSlotIdx],
      status: 'active',
    };
    const sessionWithActiveSlot: AssessmentSession = {
      ...activeAssessmentSession,
      currentSlotIndex: nextSlotIdx,
      slots: updatedSlots,
    };
    setActiveAssessmentSession(sessionWithActiveSlot);
    saveAssessmentSession(sessionWithActiveSlot);

    // Sync current session state to Cloudflare D1
    void syncAssessmentSessionToCloud(sessionWithActiveSlot, studentProfile);

    // Load or generate next slot dynamically
    void loadAndPresentAssessmentSlot(
      sessionWithActiveSlot,
      nextSlotIdx,
      sessionsByMode.assessment.messages
    );

    // Reset slot start time
    assessmentSlotStartRef.current = Date.now();
  };

  /**
   * Resumes an in-progress assessment session from where the student left off.
   */
  const handleResumeAssessmentSession = useCallback(() => {
    if (!activeAssessmentSession) return;
    const restoredMessages = reconstructMessagesFromAssessmentSession(
      activeAssessmentSession,
      studentProfile.name
    );
    const currentSlot = getCurrentSlot(activeAssessmentSession);
    const act = currentSlot?.speechAct || 'request';

    setSessionsByMode((prev) => {
      const next = {
        ...prev,
        assessment: {
          messages: restoredMessages,
          selectedSpeechAct: act,
          activeSessionId: activeAssessmentSession.id,
          attemptNumber: 1,
        },
      };
      try {
        localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
      } catch { /* ignore */ }
      return next;
    });

    // If current slot scenario is missing or invalid, generate it dynamically!
    if (currentSlot && !isAssessmentSlotScenarioValid(currentSlot)) {
      void loadAndPresentAssessmentSlot(
        activeAssessmentSession,
        currentSlot.slotIndex,
        restoredMessages
      );
    }
  }, [activeAssessmentSession, studentProfile.name, loadAndPresentAssessmentSlot]);

  // Auto-restore in-progress assessment session if switching to assessment mode with an empty chat
  useEffect(() => {
    if (
      activeMode === 'assessment' &&
      activeAssessmentSession &&
      activeAssessmentSession.status === 'in_progress' &&
      sessionsByMode.assessment.messages.length === 0
    ) {
      handleResumeAssessmentSession();
    }
  }, [activeMode, activeAssessmentSession, sessionsByMode.assessment.messages.length, handleResumeAssessmentSession]);

  // Auto-detect and heal any corrupt/empty scenario card in assessment mode
  useEffect(() => {
    if (activeMode !== 'assessment' || !activeAssessmentSession || activeAssessmentSession.status === 'completed') {
      return;
    }

    const msgs = sessionsByMode.assessment.messages;
    if (msgs.length === 0) return;
    const lastMsg = msgs[msgs.length - 1];

    if (lastMsg && lastMsg.role === 'assistant' && lastMsg.scenario?.scenario) {
      const s = lastMsg.scenario.scenario;
      const title = (s.title || '').trim().toLowerCase();
      const desc = (s.description || '').trim();
      const isCorrupt = !desc || title === 'scenario' || title === 'practice scenario';

      if (isCorrupt) {
        console.warn('[Assessment] Detected corrupt empty scenario card in active chat, auto-healing...');
        const currentSlot = getCurrentSlot(activeAssessmentSession);
        if (currentSlot) {
          const cleanBase = msgs.slice(0, -1);
          void loadAndPresentAssessmentSlot(activeAssessmentSession, currentSlot.slotIndex, cleanBase);
        }
      }
    }
  }, [activeMode, activeAssessmentSession, sessionsByMode.assessment.messages, loadAndPresentAssessmentSlot]);

  /**
   * Resilient Checkpoint Retry: Re-attempts either scenario generation or evaluation.
   */
  const handleRetryMessage = (failedMessageId: string) => {
    const targetMode = activeMode;
    const current = sessionsByMode[targetMode];
    const failedIdx = current.messages.findIndex((m) => m.id === failedMessageId);
    if (failedIdx < 0) return;

    const failedMsg = current.messages[failedIdx];
    const isScenarioFailure =
      failedMsg.errorType === 'scenario_generation' ||
      failedMsg.id.startsWith('slot-fail') ||
      failedMsg.text.toLowerCase().includes('generate scenario') ||
      failedIdx === 0 ||
      (failedIdx > 0 && current.messages[failedIdx - 1].role !== 'user');

    if (isScenarioFailure) {
      // ── SCENARIO GENERATION RETRY ──
      const cleanMessages = current.messages.filter((m) => m.id !== failedMessageId);
      setSessionsByMode((prev) => ({
        ...prev,
        [targetMode]: {
          ...prev[targetMode],
          messages: cleanMessages,
        },
      }));

      if (targetMode === 'assessment' && activeAssessmentSession) {
        const match = failedMessageId.match(/slot-fail-(\d+)/);
        const slotIdx = match ? parseInt(match[1], 10) : activeAssessmentSession.currentSlotIndex;
        void loadAndPresentAssessmentSlot(activeAssessmentSession, slotIdx, cleanMessages);
      } else {
        const act = current.selectedSpeechAct || 'request';
        void handleStartSpeechAct(act, targetMode);
      }
      return;
    }

    // ── EVALUATION RETRY ──
    const userMsg = current.messages[failedIdx - 1];
    if (!userMsg || userMsg.role !== 'user') return;

    // Remove the failed assistant message from current chat
    setSessionsByMode((prev) => ({
      ...prev,
      [targetMode]: {
        ...prev[targetMode],
        messages: current.messages.filter((m) => m.id !== failedMessageId),
      },
    }));

    // Re-evaluate with the preserved user text
    void handleSendMessage(userMsg.text);
  };

  /**
   * Instant offline/fallback scenario trigger if AI service is unavailable.
   */
  const handleFallbackScenario = (failedMessageId: string) => {
    const targetMode = activeMode;
    const current = sessionsByMode[targetMode];
    const cleanMessages = current.messages.filter((m) => m.id !== failedMessageId);

    if (targetMode === 'assessment' && activeAssessmentSession) {
      const match = failedMessageId.match(/slot-fail-(\d+)/);
      const slotIdx = match ? parseInt(match[1], 10) : activeAssessmentSession.currentSlotIndex;
      const slot = activeAssessmentSession.slots[slotIdx];
      if (!slot) return;

      const fallback = getAdaptiveScenario(
        slot.speechAct,
        activeAssessmentSession.difficultyLevel || studentProfile.difficultyLevel || 'intermediate'
      );
      const updatedSlots = [...activeAssessmentSession.slots];
      updatedSlots[slotIdx] = {
        ...slot,
        scenarioId: fallback.id,
        scenarioTitle: fallback.title,
        scenarioDescription: fallback.description,
        scenarioContext: fallback.context,
        scenarioPromptQuestion: fallback.promptQuestion,
      };

      const updatedSession: AssessmentSession = {
        ...activeAssessmentSession,
        slots: updatedSlots,
      };

      setActiveAssessmentSession(updatedSession);
      saveAssessmentSession(updatedSession);
      void syncAssessmentSessionToCloud(updatedSession, studentProfile);

      const finalMessages = presentAssessmentSlot(updatedSession, slotIdx, cleanMessages);

      setSessionsByMode((prev) => {
        const next = {
          ...prev,
          assessment: {
            ...prev.assessment,
            messages: finalMessages,
            selectedSpeechAct: slot.speechAct,
            activeSessionId: updatedSession.id,
            attemptNumber: 1,
          },
        };
        try {
          localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
        } catch { /* ignore */ }
        return next;
      });

      syncAssessmentHistorySession(updatedSession, slot.speechAct, finalMessages);
    }
  };


  /* ── Sync live transcripts into the call's originating mode's messages & history ── */
  useEffect(() => {
    if (!isCallActive || callState.transcripts.length === 0) return;
    const targetMode: 'learning' | 'assessment' = callOriginModeRef.current || activeMode;
    setSessionsByMode((prev) => {
      const modeState = prev[targetMode];
      const currentMessages = modeState.messages;
      let updated = [...currentMessages];
      let hasChanges = false;
      callState.transcripts.forEach((t) => {
        const rawClean = t.speaker === 'assistant'
          ? formatSpokenWordSpacing(stripThinkingPreamble(t.text))
          : t.text;
        const clean = rawClean.trim();
        if (!clean) return;
        const idx = updated.findIndex((m) => m.id === t.id);
        const time = new Date(t.timestamp).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        if (idx !== -1) {
          if (updated[idx].text !== clean) {
            updated[idx] = { ...updated[idx], text: clean, timestamp: time };
            hasChanges = true;
          }
        } else {
          updated.push({
            id: t.id,
            role: t.speaker === 'user' ? 'user' : 'assistant',
            text: clean,
            timestamp: time,
          });
          hasChanges = true;
        }
      });
      if (!hasChanges) return prev;

      const effectiveSessionId = modeState.activeSessionId || crypto.randomUUID();
      const effectiveSpeechAct = modeState.selectedSpeechAct || 'request';

      const next = {
        ...prev,
        [targetMode]: {
          ...modeState,
          activeSessionId: effectiveSessionId,
          selectedSpeechAct: effectiveSpeechAct,
          messages: updated,
        },
      };

      try {
        localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }

      // Continuously persist the live session to History so no conversation is ever lost
      const activeScenario = findActiveScenario(updated);
      const title =
        activeScenario?.scenario.title ||
        (modeState.selectedSpeechAct
          ? `${modeState.selectedSpeechAct.toUpperCase()} Session`
          : 'Spoken Voice Practice');
      const todayDate = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const nowTime = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const lastEval = [...updated].reverse().find((m) => m.evaluation)?.evaluation;

      const liveHistorySession: HistorySession = {
        id: effectiveSessionId,
        speechAct: effectiveSpeechAct,
        mode: targetMode,
        scenarioTitle: title,
        date: todayDate,
        timestamp: nowTime,
        score: lastEval?.overallScore,
        maxScore: lastEval ? 10 : undefined,
        difficultyLevel: studentProfile.difficultyLevel,
        messages: updated,
        studentId: studentProfile.studentId || studentProfile.name,
      };

      const updatedHistory = addSessionToHistory(liveHistorySession);
      setHistorySessions(updatedHistory);

      return next;
    });
  }, [callState.transcripts, isCallActive, activeMode, studentProfile]);

  const handleStartCall = async () => {
    if (activeMode !== 'learning') {
      return;
    }
    if (!settings.apiKey.trim()) {
      setActiveView('settings');
      return;
    }
    callOriginModeRef.current = activeMode;
    const currentModeSession = sessionsByMode[activeMode];
    let currentSessionId = currentModeSession.activeSessionId;
    let speechAct = currentModeSession.selectedSpeechAct;

    // If starting a call without an active session ID (e.g. directly from empty conversation):
    if (!currentSessionId) {
      currentSessionId = crypto.randomUUID();
      speechAct = speechAct || 'request';

      // Immediately sync URL so browser address bar reflects the active session
      navigateTo(getChatPath(activeMode, currentSessionId), true);

      setSessionsByMode((prev) => {
        const next = {
          ...prev,
          [activeMode]: {
            ...prev[activeMode],
            activeSessionId: currentSessionId,
            selectedSpeechAct: speechAct,
          },
        };
        try {
          localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });

      // Immediately record in Chat History so session appears in sidebar right away
      const todayDate = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const initialHistorySession: HistorySession = {
        id: currentSessionId,
        speechAct: speechAct,
        mode: activeMode,
        scenarioTitle: 'Spoken Voice Practice',
        date: todayDate,
        timestamp: nowTime,
        difficultyLevel: studentProfile.difficultyLevel,
        messages: currentModeSession.messages,
        studentId: studentProfile.studentId || studentProfile.name,
      };
      const updatedHistory = addSessionToHistory(initialHistorySession);
      setHistorySessions(updatedHistory);
    }

    const activeScenario = findActiveScenario(currentModeSession.messages);
    await startCall({
      apiKey: settings.apiKey,
      voiceName: settings.voiceName,
      teacherGender: settings.teacherGender,
      gradeLevel: settings.gradeLevel,
      liveModel: settings.liveModel,
      speechAct: speechAct || undefined,
      mode: activeMode,
      difficulty: studentProfile.difficultyLevel,
      teachingLanguage: settings.teachingLanguage,
      studentName: studentProfile.name,
      scenario: activeScenario,
      history: currentModeSession.messages,
    });
  };

  /* ── Send a student response ── */
  const handleSendMessage = async (text: string) => {
    const targetMode = activeMode;
    const current = sessionsByMode[targetMode];
    const effectiveSessionId = current.activeSessionId || crypto.randomUUID();

    // In assessment mode, deterministically lock into the current active slot
    const currentAssessmentSlot =
      targetMode === 'assessment' && activeAssessmentSession
        ? getCurrentSlot(activeAssessmentSession)
        : null;

    const act = currentAssessmentSlot?.speechAct || current.selectedSpeechAct || 'request';

    if (!current.activeSessionId) {
      navigateTo(getChatPath(targetMode, effectiveSessionId), true);
    }

    setIsSending(true);
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsgId = crypto.randomUUID();
    const asstMsgId = crypto.randomUUID();
    const userMsg: ChatMessage = { id: userMsgId, role: 'user', text, timestamp: nowTime };
    const asstMsg: ChatMessage = {
      id: asstMsgId,
      role: 'assistant',
      text: '',
      pending: true,
      timestamp: nowTime,
    };

    setSessionsByMode((prev) => {
      const modeState = prev[targetMode];
      const next = {
        ...prev,
        [targetMode]: {
          ...modeState,
          activeSessionId: effectiveSessionId,
          selectedSpeechAct: act,
          messages: [...modeState.messages, userMsg, asstMsg],
        },
      };
      try {
        localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });

    // In assessment mode, the scenario is 100% deterministic from currentAssessmentSlot
    let activeScenario: ScenarioPayload | undefined;
    let scenarioDescription = '';
    let scenarioTitle = '';

    if (targetMode === 'assessment' && currentAssessmentSlot) {
      activeScenario = slotToScenarioPayload(currentAssessmentSlot);
      scenarioDescription = currentAssessmentSlot.scenarioDescription;
      scenarioTitle = currentAssessmentSlot.scenarioTitle;
    } else {
      activeScenario = findActiveScenario(current.messages);
      scenarioDescription = activeScenario?.scenario.description || 'Scenario not available';
      scenarioTitle = activeScenario?.scenario.title || `${act.toUpperCase()} session`;
    }

    const todayDate = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    try {
      if (!settings.apiKey.trim()) throw new Error('API key not configured.');

      const raw = await evaluateOrCoachResponse({
        apiKey: settings.apiKey,
        teacherGender: settings.teacherGender,
        chatModel: settings.chatModel,
        speechAct: act,
        mode: targetMode,
        difficulty: studentProfile.difficultyLevel,
        scenario: activeScenario,
        scenarioDescription,
        studentResponse: text,
        teachingLanguage: settings.teachingLanguage,
        studentName: studentProfile.name,
        history: targetMode === 'assessment' ? [] : current.messages,
      });

      const interaction = parseInteractionResponse(
        raw,
        act,
        studentProfile.difficultyLevel,
        text,
        targetMode
      );

      // ── Assessment Mode Pipeline (Guaranteed Evaluation & Slot Recording) ──
      if (targetMode === 'assessment') {
        const evaluation: EvaluationPayload = interaction.evaluation || {
          speechAct: act,
          overallScore: 2,
          rating: 'Developing',
          summary:
            interaction.tutorReply ||
            `Your response did not directly perform an appropriate ${act} for this scenario.`,
          dimensions: [
            { name: 'Politeness', score: 1, maxScore: 3, comment: 'Needs refinement for this context' },
            { name: 'Directness', score: 1, maxScore: 3, comment: 'Off-target or inappropriate directness level' },
            { name: 'Formality', score: 1, maxScore: 2, comment: 'Did not match required social distance' },
            { name: 'Pragmatic Appropriateness', score: 1, maxScore: 2, comment: `Did not perform the target ${act}` },
          ],
          strengths: ['Submitted a response for assessment evaluation.'],
          improvements: [`Make sure to formulate a clear, polite ${act} matching the scenario context.`],
          missingElements: [`Clear ${act} semantic formula matching the situation`],
          detectedFeatures: [],
          modelResponse:
            activeScenario?.scenario.promptQuestion
              ? `A polite, direct ${act} tailored to this situation.`
              : '',
          nextDifficulty: studentProfile.difficultyLevel,
          rationale: 'Response was off-target or did not perform the target speech act.',
        };

        const evaluatedAsstMsg: ChatMessage = {
          ...asstMsg,
          text: interaction.tutorReply || '',
          pending: false,
          evaluation,
          evaluatedResponse: text,
        };

        setSessionsByMode((prev) => {
          const modeState = prev.assessment;
          return {
            ...prev,
            assessment: {
              ...modeState,
              messages: modeState.messages.map((m) =>
                m.id === asstMsgId ? evaluatedAsstMsg : m
              ),
            },
          };
        });

        // Record slot response in active assessment session
        let responseTimeMs: number | undefined;
        let currentSlotIndex: number | undefined;
        let currentScenarioId: string | undefined;

        if (activeAssessmentSession) {
          responseTimeMs =
            assessmentSlotStartRef.current > 0
              ? Date.now() - assessmentSlotStartRef.current
              : undefined;
          const currentSlot = getCurrentSlot(activeAssessmentSession);
          currentSlotIndex = currentSlot?.slotIndex;
          currentScenarioId = currentSlot?.scenarioId;

          const updatedSession = submitSlotResponse(
            activeAssessmentSession,
            text,
            evaluation,
            responseTimeMs
          );
          setActiveAssessmentSession(updatedSession);
          saveAssessmentSession(updatedSession);
          void syncAssessmentSessionToCloud(updatedSession, studentProfile);

          // ── Pre-fetch next scenario in background while student reads feedback ──
          if (updatedSession.status !== 'completed') {
            prefetchNextSlotScenario(updatedSession, updatedSession.currentSlotIndex);
          }
        }

        // Research logging
        logResearchEntry({
          studentId: studentProfile.studentId,
          sessionId: effectiveSessionId,
          attemptNumber: current.attemptNumber,
          speechAct: act,
          mode: 'assessment',
          difficultyLevel: studentProfile.difficultyLevel,
          scenarioTitle,
          scenarioDescription,
          studentResponse: text,
          aiFeedback: evaluation.summary,
          score: evaluation.overallScore,
          maxScore: 10,
          rating: evaluation.rating,
          keyPoints: evaluation.strengths,
          modelExample: evaluation.modelResponse,
          evaluationRaw: raw,
          date: todayDate,
          timestamp: nowTime,
          promptVersion: getPromptVersion(),
          evaluationModel: settings.chatModel,
          assessmentSessionId: activeAssessmentSession?.id,
          sessionNumber: activeAssessmentSession?.sessionNumber,
          slotIndex: currentSlotIndex,
          scenarioId: currentScenarioId,
          responseTimeMs,
        });

        // History
        const newSession: HistorySession = {
          id: effectiveSessionId,
          speechAct: act,
          mode: 'assessment',
          scenarioTitle: `Assessment Session #${activeAssessmentSession?.sessionNumber || 1}`,
          date: todayDate,
          timestamp: nowTime,
          score: evaluation.overallScore,
          maxScore: 10,
          difficultyLevel: studentProfile.difficultyLevel,
          messages: [
            ...current.messages,
            userMsg,
            evaluatedAsstMsg,
          ],
          studentId: studentProfile.email || studentProfile.studentId || studentProfile.name,
          sessionNumber: activeAssessmentSession?.sessionNumber,
          assessmentSessionId: activeAssessmentSession?.id,
        };
        const updated = addSessionToHistory(newSession);
        setHistorySessions(updated);
        void syncConversationToCloud(newSession, studentProfile);

        return; // Finished assessment turn!
      }

      // ── Learning Mode Pipeline ──
      // If the student asked a question, sought guidance, or asked what to do:
      if (!interaction.isSpeechActAttempt || !interaction.evaluation) {
        const tutorMsg: ChatMessage = {
          ...asstMsg,
          text: interaction.tutorReply,
          pending: false,
        };

        setSessionsByMode((prev) => {
          const modeState = prev[targetMode];
          return {
            ...prev,
            [targetMode]: {
              ...modeState,
              messages: modeState.messages.map((m) =>
                m.id === asstMsgId ? tutorMsg : m
              ),
            },
          };
        });

        // Save conversational turn without grading or penalty
        const updatedSession: HistorySession = {
          id: effectiveSessionId,
          speechAct: act,
          mode: targetMode,
          scenarioTitle,
          date: todayDate,
          timestamp: nowTime,
          difficultyLevel: studentProfile.difficultyLevel,
          messages: [...current.messages, userMsg, tutorMsg],
          studentId: studentProfile.studentId || studentProfile.name,
        };
        const updated = addSessionToHistory(updatedSession);
        setHistorySessions(updated);
        return;
      }

      // The student actually attempted the speech act! Show dynamic Evaluation Card!
      const evaluation = interaction.evaluation;
      const evaluatedAsstMsg: ChatMessage = {
        ...asstMsg,
        text: interaction.tutorReply || '',
        pending: false,
        evaluation,
        evaluatedResponse: text,
      };

      setSessionsByMode((prev) => {
        const modeState = prev[targetMode];
        return {
          ...prev,
          [targetMode]: {
            ...modeState,
            messages: modeState.messages.map((m) =>
              m.id === asstMsgId ? evaluatedAsstMsg : m
            ),
          },
        };
      });

      // Adaptive difficulty update (only in learning mode — assessment stays fixed)
      if (targetMode === 'learning' && evaluation.nextDifficulty !== studentProfile.difficultyLevel) {
        updateStudentDifficulty(evaluation.nextDifficulty);
        setStudentProfile((p) => ({ ...p, difficultyLevel: evaluation.nextDifficulty }));
      }

      // Research logging for learning mode
      logResearchEntry({
        studentId: studentProfile.studentId,
        sessionId: effectiveSessionId,
        attemptNumber: current.attemptNumber,
        speechAct: act,
        mode: targetMode,
        difficultyLevel: studentProfile.difficultyLevel,
        scenarioTitle,
        scenarioDescription,
        studentResponse: text,
        aiFeedback: evaluation.summary,
        score: evaluation.overallScore,
        maxScore: 10,
        rating: evaluation.rating,
        keyPoints: evaluation.strengths,
        modelExample: evaluation.modelResponse,
        evaluationRaw: raw,
        date: todayDate,
        timestamp: nowTime,
        promptVersion: getPromptVersion(),
        evaluationModel: settings.chatModel,
      });

      // History
      const newSession: HistorySession = {
        id: effectiveSessionId,
        speechAct: act,
        mode: targetMode,
        scenarioTitle,
        date: todayDate,
        timestamp: nowTime,
        score: evaluation.overallScore,
        maxScore: 10,
        difficultyLevel: studentProfile.difficultyLevel,
        messages: [
          ...current.messages,
          userMsg,
          evaluatedAsstMsg,
        ],
        studentId: studentProfile.email || studentProfile.studentId || studentProfile.name,
      };
      const updated = addSessionToHistory(newSession);
      setHistorySessions(updated);
      void syncConversationToCloud(newSession, studentProfile);
    } catch (err) {
      const errorText =
        err instanceof Error ? err.message : 'Unable to evaluate your response.';
      setSessionsByMode((prev) => {
        const modeState = prev[targetMode];
        return {
          ...prev,
          [targetMode]: {
            ...modeState,
            messages: modeState.messages.map((m) =>
              m.id === asstMsgId ? { ...m, text: errorText, pending: false, failed: true } : m
            ),
          },
        };
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleUpdateSettings = (updates: {
    apiKey?: string;
    chatModel?: string;
    liveModel?: string;
    voiceName?: string;
    teacherGender?: TeacherGender;
    difficultyLevel?: DifficultyLevel;
    teachingLanguage?: 'english' | 'urdu';
  }) => {
    setSettings((prev) => {
      const nextKey = updates.apiKey !== undefined ? updates.apiKey.trim() : prev.apiKey;
      const nextChatModel =
        updates.chatModel !== undefined ? updates.chatModel.trim() : prev.chatModel;
      const nextLiveModel =
        updates.liveModel !== undefined ? updates.liveModel.trim() : prev.liveModel;
      const nextVoice = updates.voiceName || prev.voiceName;
      const nextGender = updates.teacherGender || prev.teacherGender;
      const nextLang = updates.teachingLanguage || prev.teachingLanguage;

      if (updates.apiKey !== undefined) saveApiKey(nextKey);
      if (updates.chatModel !== undefined) saveChatModel(nextChatModel);
      if (updates.liveModel !== undefined) saveLiveModel(nextLiveModel);

      if (updates.difficultyLevel) {
        updateStudentDifficulty(updates.difficultyLevel);
        setStudentProfile((p) => ({ ...p, difficultyLevel: updates.difficultyLevel! }));
      }

      return {
        ...prev,
        apiKey: nextKey,
        chatModel: nextChatModel,
        liveModel: nextLiveModel,
        voiceName: nextVoice,
        teacherGender: nextGender,
        teachingLanguage: nextLang,
      };
    });
  };

  const handleLogout = () => {
    const out = studentLogout();
    setStudentProfile(out);
    setActiveAssessmentSession(null);
    try {
      localStorage.removeItem(ACTIVE_SESSIONS_STORAGE_KEY);
    } catch { /* ignore */ }
    setSessionsByMode({
      learning: { messages: [], selectedSpeechAct: null, activeSessionId: null, attemptNumber: 1 },
      assessment: { messages: [], selectedSpeechAct: null, activeSessionId: null, attemptNumber: 1 },
    });
    setActiveView('chat');
    navigateTo(getNewChatPath(), true);
  };

  const handleUpdateDifficulty = (level: DifficultyLevel) => {
    updateStudentDifficulty(level);
    setStudentProfile((prev) => ({ ...prev, difficultyLevel: level }));
  };

  if (!studentProfile.isAuthenticated) {
    return (
      <LoginScreen
        onLoginSuccess={(profile) => {
          setStudentProfile(profile);
          setActiveAssessmentSession(getActiveSession(profile.studentId, profile.email));
          setHistorySessions(getSavedChatHistory());
          setActiveView('chat');
        }}
      />
    );
  }

  if (activeView === 'admin') {
    return (
      <div className="admin-standalone-wrapper">
        <AdminResearchDataPage
          onBackToApp={() => {
            handleViewChange('chat');
            navigateTo(getChatPath(activeMode, activeSessionId || undefined));
          }}
        />
      </div>
    );
  }

  return (
    <div className="app-root">
      <Sidebar
        activeView={activeView}
        onViewChange={handleViewChange}
        onNewChat={handleNewChat}
        sessions={userSessions}
        activeMode={activeMode}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        settingsSection={settingsSection}
        onSelectSettingsSection={handleSelectSettingsSection}
      />

      <div className="main-workspace">
        {isKeyMissing && activeView !== 'settings' && (
          <div className="banner-key">
            <div className="banner-key-inner">
              <KeyRound size={15} />
              <span>
                Add your Gemini API key in Settings to enable live AI scenario generation.
              </span>
            </div>
            <button
              type="button"
              className="banner-key-btn"
              onClick={handleOpenApiKeySettings}
            >
              Open Settings
            </button>
          </div>
        )}

        {activeView === 'settings' ? (
          <SettingsPage
            activeSection={settingsSection}
            onSelectSection={handleSelectSettingsSection}
            onClose={() => {
              setHighlightSettingId(null);
              handleViewChange('chat');
            }}
            studentProfile={studentProfile}
            teacherGender={settings.teacherGender}
            voiceName={settings.voiceName}
            apiKey={settings.apiKey}
            chatModel={settings.chatModel}
            liveModel={settings.liveModel}
            teachingLanguage={settings.teachingLanguage}
            isCallActive={isCallActive}
            highlightSetting={highlightSettingId}
            onLogout={handleLogout}
            onUpdateSettings={handleUpdateSettings}
          />
        ) : (
          <ChatPanel
            mode={activeMode}
            onModeChange={handleModeChange}
            speechAct={selectedSpeechAct}
            onSelectSpeechAct={handleStartSpeechAct}
            difficultyLevel={studentProfile.difficultyLevel}
            onUpdateDifficultyLevel={handleUpdateDifficulty}
            teachingLanguage={settings.teachingLanguage}
            messages={messages}
            onSendMessage={handleSendMessage}
            isSending={isSending}
            instructorName={teacherName}
            studentName={studentProfile.name}
            callStatus={callState.status}
            isCallActive={isCallActive}
            isMuted={callState.muted}
            callLevel={callState.level}
            assistantLevel={callState.assistantLevel}
            activeSpeaker={callState.activeSpeaker}
            callDuration={callState.duration}
            onStartCall={handleStartCall}
            onEndCall={handleEndCall}
            onToggleMute={toggleMute}
            onNextScenario={messages.length > 0 ? handleNextScenario : undefined}
            studentProfile={studentProfile}
            activeAssessmentSession={activeAssessmentSession}
            onStartAssessmentSession={handleStartAssessmentSession}
            onResumeAssessmentSession={handleResumeAssessmentSession}
            onAdvanceAssessmentSlot={handleAdvanceAssessmentSlot}
            onRetryMessage={handleRetryMessage}
            onFallbackScenario={handleFallbackScenario}
          />
        )}

        {/* Persistent Floating Voice Bar across Conversation & Settings (never shifts position or unmounts) */}
        {isCallActive && (
          <div className="global-floating-voice-bar">
            <VoiceBar
              callStatus={callState.status}
              isMuted={callState.muted}
              callLevel={callState.level}
              assistantLevel={callState.assistantLevel}
              activeSpeaker={callState.activeSpeaker}
              instructorName={teacherName}
              duration={callState.duration}
              onToggleMute={toggleMute}
              onEndCall={handleEndCall}
            />
          </div>
        )}
      </div>
    </div>
  );
}
