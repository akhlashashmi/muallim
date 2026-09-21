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
} from './types/api';
import {
  resolveApiKey,
  saveApiKey,
  resolveChatModel,
  saveChatModel,
  generateScenario,
  evaluateResponse,
  evaluateOrCoachResponse,
  getPromptVersion,
} from './lib/gemini-rest';
import { resolveLiveModel, saveLiveModel } from './lib/gemini-live-client';
import {
  getSavedStudentProfile,
  studentLogout,
  updateStudentDifficulty,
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
import { useLiveAudioCall } from './hooks/useLiveAudioCall';

import { LoginScreen } from './components/LoginScreen';
import { Sidebar } from './components/Sidebar';
import { ChatPanel } from './components/ChatPanel';
import { SettingsPage } from './components/SettingsPage';
import { VoiceBar } from './components/VoiceBar';
import {
  parsePath,
  getChatPath,
  getSettingsPath,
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
        learning: { ...defaults.learning, ...(parsed.learning || {}) },
        assessment: { ...defaults.assessment, ...(parsed.assessment || {}) },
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

  const [activeView, setActiveView] = useState<'chat' | 'settings'>(initialRoute.view);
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
    const activeUser = (studentProfile.studentId || studentProfile.name || '').trim().toLowerCase();
    if (!activeUser) return historySessions;
    return historySessions.filter((s) => {
      if (!s.studentId) return true;
      return s.studentId.trim().toLowerCase() === activeUser;
    });
  }, [historySessions, studentProfile]);

  const [settings, setSettings] = useState<AppSettings>(loadSavedSettings);
  const [isSending, setIsSending] = useState(false);
  const callOriginModeRef = useRef<'learning' | 'assessment' | null>(null);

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
      const raw = await generateScenario({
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

      const payload = parseScenarioResponse(raw, act, studentProfile.difficultyLevel);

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

  const handleViewChange = (view: 'chat' | 'settings') => {
    setActiveView(view);
    if (view === 'settings') {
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
    const updated = deleteSessionFromHistory(sessionId);
    setHistorySessions(updated);
    let wasCurrentActive = false;
    setSessionsByMode((prev) => {
      let changed = false;
      const next = { ...prev };
      if (next.learning.activeSessionId === sessionId) {
        next.learning = { messages: [], selectedSpeechAct: null, activeSessionId: null, attemptNumber: 1 };
        changed = true;
        if (activeMode === 'learning') wasCurrentActive = true;
      }
      if (next.assessment.activeSessionId === sessionId) {
        next.assessment = { messages: [], selectedSpeechAct: null, activeSessionId: null, attemptNumber: 1 };
        changed = true;
        if (activeMode === 'assessment') wasCurrentActive = true;
      }
      return changed ? next : prev;
    });
    if (wasCurrentActive) {
      navigateTo(getNewChatPath());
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
        const clean = t.text.trim();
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
    const act = current.selectedSpeechAct || 'request';
    const effectiveSessionId = current.activeSessionId || crypto.randomUUID();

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

    // Find the active scenario from current session messages
    const activeScenario = findActiveScenario(current.messages);
    const scenarioDescription =
      activeScenario?.scenario.description ||
      'Scenario not available';
    const scenarioTitle =
      activeScenario?.scenario.title ||
      `${act.toUpperCase()} session`;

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
        history: current.messages,
      });

      const interaction = parseInteractionResponse(
        raw,
        act,
        studentProfile.difficultyLevel,
        text
      );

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

      // Adaptive difficulty update
      if (evaluation.nextDifficulty !== studentProfile.difficultyLevel) {
        updateStudentDifficulty(evaluation.nextDifficulty);
        setStudentProfile((p) => ({ ...p, difficultyLevel: evaluation.nextDifficulty }));
      }

      // Research logging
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
        studentId: studentProfile.studentId || studentProfile.name,
      };
      const updated = addSessionToHistory(newSession);
      setHistorySessions(updated);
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
          setHistorySessions(getSavedChatHistory());
          setActiveView('chat');
        }}
      />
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
