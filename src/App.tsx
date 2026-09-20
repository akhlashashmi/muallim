import React, { useEffect, useState } from 'react';
import { KeyRound, Sparkles } from 'lucide-react';
import type { ChatMessage, TeacherGender, GradeLevel, ActiveView } from './types/api';
import {
  resolveApiKey,
  saveApiKey,
  resolveChatModel,
  saveChatModel,
  sendChatMessageDirect,
} from './lib/gemini-rest';
import { resolveLiveModel, saveLiveModel } from './lib/gemini-live-client';
import {
  getSavedStudentId,
  saveStudentId,
  clearStudentId,
} from './lib/student-identity';
import { useLiveAudioCall } from './hooks/useLiveAudioCall';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ChatPanel } from './components/ChatPanel';
import { TalkPanel } from './components/TalkPanel';
import { SettingsPage } from './components/SettingsPage';
import { MobileBottomNav } from './components/MobileBottomNav';
import { StudentIdModal } from './components/StudentIdModal';

const LOCAL_STORAGE_SETTINGS = 'teacher_assistant_settings_v2';

interface AppSettings {
  teacherGender: TeacherGender;
  gradeLevel: GradeLevel;
  voiceName: string;
  apiKey: string;
  chatModel: string;
  liveModel: string;
}

function loadSavedSettings(): AppSettings {
  let gender: TeacherGender = 'female';
  let grade: GradeLevel = 'kindergarten';
  let voice = 'Aoede';

  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.teacherGender === 'male') gender = 'male';
      if (parsed.gradeLevel === 'primary') grade = 'primary';
      if (parsed.voiceName) voice = parsed.voiceName;
    }
  } catch {
    // Fall back to default
  }

  const key = resolveApiKey();
  const chatModel = resolveChatModel();
  const liveModel = resolveLiveModel();

  return {
    teacherGender: gender,
    gradeLevel: grade,
    voiceName: voice || (gender === 'male' ? 'Puck' : 'Aoede'),
    apiKey: key,
    chatModel,
    liveModel,
  };
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [settings, setSettings] = useState<AppSettings>(loadSavedSettings);
  const [studentId, setStudentId] = useState<string | null>(getSavedStudentId);
  const [isStudentModalOpen, setIsStudentModalOpen] = useState<boolean>(() => !getSavedStudentId());

  const teacherName = settings.teacherGender === 'male' ? 'Mr. Oliver' : 'Miss Sparkle';

  const { state: callState, startCall, endCall, resetCall, toggleMute, finishTurn } = useLiveAudioCall();

  const handleSaveStudentId = (code: string) => {
    saveStudentId(code);
    setStudentId(code);
    setIsStudentModalOpen(false);
  };

  const handleOpenStudentModal = () => {
    setIsStudentModalOpen(true);
  };

  const handleClearStudentId = () => {
    clearStudentId();
    setStudentId(null);
    setIsStudentModalOpen(true);
  };

  const handleUpdateSettings = (updates: {
    teacherGender?: TeacherGender;
    gradeLevel?: GradeLevel;
    voiceName?: string;
    apiKey?: string;
    chatModel?: string;
    liveModel?: string;
  }) => {
    setSettings((prev) => {
      const nextGender = updates.teacherGender ?? prev.teacherGender;
      const nextGrade = updates.gradeLevel ?? prev.gradeLevel;
      const nextVoice =
        updates.voiceName ??
        (updates.teacherGender
          ? updates.teacherGender === 'male'
            ? 'Puck'
            : 'Aoede'
          : prev.voiceName);
      const nextKey = updates.apiKey !== undefined ? updates.apiKey.trim() : prev.apiKey;
      const nextChatModel =
        updates.chatModel !== undefined ? updates.chatModel.trim() : prev.chatModel;
      const nextLiveModel =
        updates.liveModel !== undefined ? updates.liveModel.trim() : prev.liveModel;

      if (updates.apiKey !== undefined) saveApiKey(nextKey);
      if (updates.chatModel !== undefined) saveChatModel(nextChatModel);
      if (updates.liveModel !== undefined) saveLiveModel(nextLiveModel);

      const updated = {
        teacherGender: nextGender,
        gradeLevel: nextGrade,
        voiceName: nextVoice,
        apiKey: nextKey,
        chatModel: nextChatModel,
        liveModel: nextLiveModel,
      };

      try {
        localStorage.setItem(
          LOCAL_STORAGE_SETTINGS,
          JSON.stringify({
            teacherGender: nextGender,
            gradeLevel: nextGrade,
            voiceName: nextVoice,
          })
        );
      } catch {
        // Ignore localStorage quota errors
      }

      return updated;
    });
  };

  // Auto-switch to call view when live or connecting
  useEffect(() => {
    if (['permission', 'connecting', 'live'].includes(callState.status)) {
      setActiveView('call');
    }
  }, [callState.status]);

  const handleStartCall = async () => {
    if (!settings.apiKey.trim()) {
      setActiveView('settings');
      return;
    }
    setActiveView('call');
    await startCall({
      apiKey: settings.apiKey,
      voiceName: settings.voiceName,
      teacherGender: settings.teacherGender,
      gradeLevel: settings.gradeLevel,
      liveModel: settings.liveModel,
    });
  };

  const handleSendMessage = async (text: string) => {
    if (!settings.apiKey.trim()) {
      setActiveView('settings');
      return;
    }

    const userMsgId = crypto.randomUUID();
    const userMsg: ChatMessage = { id: userMsgId, role: 'user', text };

    const asstMsgId = crypto.randomUUID();
    const asstMsg: ChatMessage = { id: asstMsgId, role: 'assistant', text: '', pending: true };

    setMessages((prev) => [...prev, userMsg, asstMsg]);

    try {
      const responseText = await sendChatMessageDirect({
        apiKey: settings.apiKey,
        message: text,
        history: messages,
        teacherGender: settings.teacherGender,
        gradeLevel: settings.gradeLevel,
        chatModel: settings.chatModel,
      });

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === asstMsgId ? { ...msg, text: responseText, pending: false } : msg
        )
      );
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : `Oops! ${teacherName} didn't quite catch that. Let's try again! 🌟`;

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === asstMsgId
            ? {
                ...msg,
                text: errorMessage,
                pending: false,
                failed: true,
              }
            : msg
        )
      );
    }
  };

  const isCallActive = ['permission', 'connecting', 'live', 'reconnecting'].includes(callState.status);
  const isKeyMissing = !settings.apiKey.trim();

  // Virtual health status for header
  const virtualHealth = {
    status: 'ok' as const,
    app: 'Kindergarten & Primary AI Teacher (Stateless)',
    environment: 'stateless',
    gemini_configured: !isKeyMissing,
    timestamp: new Date().toISOString(),
  };

  return (
    <div className="desktop-layout-root">
      {/* Left Sidebar */}
      <Sidebar
        activeView={activeView}
        onViewChange={setActiveView}
        onQuickCall={handleStartCall}
        isCallActive={isCallActive}
        teacherName={teacherName}
        teacherGender={settings.teacherGender}
        callStatus={callState.status}
        muted={callState.muted}
        activeSpeaker={callState.activeSpeaker}
        level={callState.level}
        assistantLevel={callState.assistantLevel}
        studentId={studentId}
        onOpenStudentModal={handleOpenStudentModal}
      />

      {/* Main Workspace Area */}
      <div className="main-workspace">
        {/* Top Header */}
        <Header
          health={virtualHealth}
          teacherName={teacherName}
          teacherGender={settings.teacherGender}
          gradeLevel={settings.gradeLevel}
          isCallActive={isCallActive}
          studentId={studentId}
          onOpenStudentModal={handleOpenStudentModal}
        />

        {/* Central Display Card */}
        <main className="center-stage-card">
          {/* Missing Key Notification Banner */}
          {isKeyMissing && activeView !== 'settings' && (
            <div className="missing-key-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <KeyRound size={18} />
                <span>Connect your free Gemini API Key to talk with your teacher!</span>
              </div>
              <button
                type="button"
                className="missing-key-btn"
                onClick={() => setActiveView('settings')}
              >
                Add Key in Settings
              </button>
            </div>
          )}

          {activeView === 'chat' && (
            <ChatPanel
              messages={messages}
              onSendMessage={handleSendMessage}
              teacherName={teacherName}
              gradeLevel={settings.gradeLevel}
            />
          )}

          {activeView === 'call' && (
            <TalkPanel
              status={callState.status}
              muted={callState.muted}
              error={callState.error}
              notice={callState.notice}
              transcripts={callState.transcripts}
              level={callState.level}
              assistantLevel={callState.assistantLevel}
              activeSpeaker={callState.activeSpeaker}
              onStart={handleStartCall}
              onEnd={endCall}
              onReset={resetCall}
              onMute={toggleMute}
              onFinishTurn={finishTurn}
              teacherName={teacherName}
              teacherGender={settings.teacherGender}
            />
          )}

          {activeView === 'settings' && (
            <SettingsPage
              teacherGender={settings.teacherGender}
              gradeLevel={settings.gradeLevel}
              voiceName={settings.voiceName}
              apiKey={settings.apiKey}
              chatModel={settings.chatModel}
              liveModel={settings.liveModel}
              studentId={studentId}
              onOpenStudentModal={handleOpenStudentModal}
              onClearStudentId={handleClearStudentId}
              onUpdate={handleUpdateSettings}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Visible only on mobile/tablets) */}
      <MobileBottomNav
        activeView={activeView}
        onViewChange={setActiveView}
        onQuickCall={handleStartCall}
        isCallActive={isCallActive}
        teacherName={teacherName}
      />

      {/* Student Identification Modal */}
      <StudentIdModal
        isOpen={isStudentModalOpen}
        currentStudentId={studentId}
        teacherName={teacherName}
        onSave={handleSaveStudentId}
        onClose={studentId ? () => setIsStudentModalOpen(false) : undefined}
      />
    </div>
  );
}
