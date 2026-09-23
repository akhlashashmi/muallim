import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ArrowUp,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Sparkles,
  BookOpen,
  ClipboardCheck,
  Copy,
  Check,
  RotateCcw,
  ArrowRight,
  Play,
  AlertCircle,
  ChevronDown,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type {
  ChatMessage,
  SpeechAct,
  CallStatus,
  DifficultyLevel,
  AssessmentSession,
  StudentProfile,
} from '../types/api';
import { formatMarkdownResponse } from '../lib/markdown-utils';
import { ScenarioCard, TeachingBlock, EvaluationCard, ScenarioCardSkeleton } from './DynamicCards';
import { AssessmentProgressBar } from './AssessmentProgressBar';
import { SessionSummaryCard } from './SessionSummaryCard';
import {
  isSessionComplete,
  getSessionProgress,
  getCurrentSlot,
  getCompletedSlotCount,
  syncSessionFromMessages,
  buildAssessmentSessionFromChatMessages,
} from '../lib/assessment-session';

/**
 * Persistent scroll position memory for each mode across unmounts / page navigation
 */
const modeScrollMemory: Record<'learning' | 'assessment', number> = {
  learning: 0,
  assessment: 0,
};

type ChatPanelProps = {
  mode: 'learning' | 'assessment';
  onModeChange: (mode: 'learning' | 'assessment') => void;
  speechAct?: SpeechAct | null;
  onSelectSpeechAct: (act: SpeechAct) => void;
  difficultyLevel: DifficultyLevel;
  onUpdateDifficultyLevel?: (level: DifficultyLevel) => void;
  messages: ChatMessage[];
  onSendMessage: (text: string) => Promise<void>;
  isSending: boolean;
  instructorName: string;
  studentName?: string;
  callStatus: CallStatus;
  isCallActive: boolean;
  isMuted: boolean;
  callLevel: number;
  assistantLevel: number;
  activeSpeaker: 'user' | 'assistant' | 'idle';
  callDuration?: number;
  onStartCall: () => Promise<void>;
  onEndCall: () => Promise<void>;
  onToggleMute: () => void;
  onNextScenario?: () => void;
  teachingLanguage?: 'english' | 'urdu';
  /* Assessment session props */
  studentProfile?: StudentProfile;
  activeAssessmentSession?: AssessmentSession | null;
  onStartAssessmentSession?: () => void;
  onResumeAssessmentSession?: () => void;
  onAdvanceAssessmentSlot?: () => void;
  onRetryMessage?: (failedMessageId: string) => void;
  onFallbackScenario?: (failedMessageId: string) => void;
};

const SPEECH_ACT_OPTIONS: Array<{
  act: SpeechAct;
  label: string;
  promptExample: string;
  accent: string;
  soft: string;
  icon: React.ReactNode;
}> = [
    {
      act: 'request',
      label: 'Request',
      promptExample: 'Seek project extensions, lab assistance, recommendation letters, or favors politely',
      accent: '#059669',
      soft: '#ecfdf5',
      icon: <BookOpen size={16} />,
    },
    {
      act: 'refusal',
      label: 'Refusal',
      promptExample: 'Politely decline social invitations, unmanageable favors, or extra tasks with tact',
      accent: '#d97706',
      soft: '#fffbeb',
      icon: <ClipboardCheck size={16} />,
    },
    {
      act: 'apology',
      label: 'Apology',
      promptExample: 'Offer sincere, culturally balanced repairs for delays, oversights, or missed duties',
      accent: '#e11d48',
      soft: '#fff1f2',
      icon: <RotateCcw size={16} />,
    },
  ];

export const ChatPanel: React.FC<ChatPanelProps> = ({
  mode,
  onModeChange,
  speechAct,
  onSelectSpeechAct,
  difficultyLevel,
  onUpdateDifficultyLevel,
  teachingLanguage = 'english',
  messages,
  onSendMessage,
  isSending,
  instructorName,
  studentName,
  callStatus,
  isCallActive,
  isMuted,
  callLevel,
  assistantLevel,
  activeSpeaker,
  callDuration = 0,
  onStartCall,
  onEndCall,
  onToggleMute,
  onNextScenario,
  studentProfile,
  activeAssessmentSession,
  onStartAssessmentSession,
  onResumeAssessmentSession,
  onAdvanceAssessmentSlot,
  onRetryMessage,
  onFallbackScenario,
}) => {
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isRestoringScrollRef = useRef(false);
  const userJustSentRef = useRef(false);
  const prevModeRef = useRef(mode);
  const prevMessagesLengthRef = useRef(messages.length);

  const [showScrollBottom, setShowScrollBottom] = useState(false);

  // Helper to read saved scroll position
  const getSavedScrollTop = useCallback((targetMode: 'learning' | 'assessment'): number => {
    if (modeScrollMemory[targetMode] > 0) {
      return modeScrollMemory[targetMode];
    }
    try {
      const stored = sessionStorage.getItem(`chat_scroll_pos_${targetMode}`);
      if (stored) {
        const val = parseFloat(stored);
        if (!isNaN(val) && val > 0) return val;
      }
    } catch {
      /* ignore */
    }
    return 0;
  }, []);

  // Helper to save scroll position
  const saveCurrentScrollTop = useCallback((targetMode: 'learning' | 'assessment') => {
    const el = scrollRef.current;
    if (!el || isRestoringScrollRef.current) return;
    const top = el.scrollTop;
    modeScrollMemory[targetMode] = top;
    try {
      sessionStorage.setItem(`chat_scroll_pos_${targetMode}`, String(top));
    } catch {
      /* ignore */
    }
  }, []);

  // 1. Save scroll position continuously on user scroll & track distance from bottom
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (!isRestoringScrollRef.current) {
      saveCurrentScrollTop(mode);
    }
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distFromBottom > 140);
  }, [mode, saveCurrentScrollTop]);

  // 2. Save scroll position on unmount (e.g. when navigating to Settings or Admin)
  useEffect(() => {
    return () => {
      saveCurrentScrollTop(mode);
    };
  }, [mode, saveCurrentScrollTop]);

  // 3. Handle Mode Switch and Initial Mount restoration
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    if (prevModeRef.current !== mode) {
      // Save position for the mode we just left
      saveCurrentScrollTop(prevModeRef.current);
      prevModeRef.current = mode;
    }

    const targetTop = getSavedScrollTop(mode);

    isRestoringScrollRef.current = true;
    requestAnimationFrame(() => {
      if (scrollRef.current) {
        if (targetTop > 0) {
          scrollRef.current.scrollTop = targetTop;
        } else if (messages.length > 0) {
          // If never scrolled before in this mode, start at bottom
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      }
      setTimeout(() => {
        isRestoringScrollRef.current = false;
      }, 150);
    });
  }, [mode, getSavedScrollTop, saveCurrentScrollTop, messages.length]);

  // 4. Handle incoming messages or user submissions: always scroll to latest message
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    if (userJustSentRef.current) {
      userJustSentRef.current = false;
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
      return;
    }

    const isNewMessageAdded = messages.length > prevMessagesLengthRef.current;
    prevMessagesLengthRef.current = messages.length;

    if (isNewMessageAdded) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages.length, isSending]);

  const handleScrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, []);

  // 5. Smooth scroll to specific assessment scenario slot when dot is clicked
  const handleScrollToSlot = useCallback((slotIndex: number) => {
    const targetEl = document.getElementById(`assessment-scenario-slot-${slotIndex}`);
    if (targetEl && scrollRef.current) {
      isRestoringScrollRef.current = true;
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });

      // Highlight pulse
      targetEl.classList.remove('scenario-slot-highlight');
      void targetEl.offsetWidth; // trigger reflow
      targetEl.classList.add('scenario-slot-highlight');

      setTimeout(() => {
        targetEl.classList.remove('scenario-slot-highlight');
        if (scrollRef.current) {
          saveCurrentScrollTop('assessment');
        }
        isRestoringScrollRef.current = false;
      }, 1600);
    }
  }, [saveCurrentScrollTop]);

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(e.target.value);
    adjustTextareaHeight();
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || isSending) return;
    userJustSentRef.current = true;
    setDraft('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    await onSendMessage(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Only send on Ctrl+Enter or Cmd+Enter; plain Enter creates a new line
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleInsertPhrase = (phrase: string) => {
    setDraft((prev) => {
      const clean = prev.trim();
      return clean ? `${clean} ${phrase}` : phrase;
    });
    setTimeout(() => {
      adjustTextareaHeight();
      textareaRef.current?.focus();
    }, 0);
  };

  const activeLevel = Math.max(callLevel, assistantLevel);

  const lastAssistantMessage = [...messages].reverse().find((m) => m.role === 'assistant');
  const awaitingResponse =
    messages.length > 0 &&
    lastAssistantMessage &&
    !lastAssistantMessage.pending &&
    !lastAssistantMessage.failed &&
    messages[messages.length - 1].role === 'assistant';

  // Assessment session state: seamlessly derive or synchronize progress with message evaluations
  const isAssessmentMode = mode === 'assessment';
  const effectiveAssessmentSession = React.useMemo(() => {
    if (!isAssessmentMode) return null;
    if (activeAssessmentSession) {
      if (messages.length > 0 && messages.some((m) => m.scenario || m.evaluation)) {
        return syncSessionFromMessages(activeAssessmentSession, messages);
      }
      return activeAssessmentSession;
    }
    if (messages.length > 0 && messages.some((m) => m.scenario || m.evaluation)) {
      return buildAssessmentSessionFromChatMessages(messages, studentProfile);
    }
    return null;
  }, [isAssessmentMode, activeAssessmentSession, messages, studentProfile]);

  const hasActiveAssessmentSession = isAssessmentMode && !!effectiveAssessmentSession;
  const assessmentSessionComplete = hasActiveAssessmentSession && isSessionComplete(effectiveAssessmentSession!);
  const assessmentProgress = hasActiveAssessmentSession ? getSessionProgress(effectiveAssessmentSession!) : null;

  // In assessment mode, check if the current slot is evaluated or if last message has evaluation
  const currentSlot = hasActiveAssessmentSession ? getCurrentSlot(effectiveAssessmentSession!) : null;
  const isCurrentSlotEvaluated = currentSlot
    ? currentSlot.status === 'completed' || !!currentSlot.evaluation
    : false;

  const lastMessage = messages[messages.length - 1];
  const isLastMessageEvaluated =
    lastMessage?.role === 'assistant' &&
    !lastMessage.pending &&
    !lastMessage.failed &&
    !!lastMessage.evaluation;

  const showAssessmentNextBtn =
    isAssessmentMode &&
    hasActiveAssessmentSession &&
    !assessmentSessionComplete &&
    !isCallActive &&
    (isCurrentSlotEvaluated || isLastMessageEvaluated);

  return (
    <section className="chat-panel-root" aria-label="ChatGPT-style Pragmatics Workspace">
      {/* ── Top Header (Centered Mode Switcher) ── */}
      <header className="chatgpt-header">
        <div className="chatgpt-header-side chatgpt-header-side--left" />

        <div className="chatgpt-mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'learning'}
            className={`chatgpt-mode-tab ${mode === 'learning' ? 'chatgpt-mode-tab--active' : ''} ${isCallActive ? 'chatgpt-mode-tab--disabled' : ''}`}
            onClick={() => {
              if (isCallActive) return;
              onModeChange('learning');
            }}
            disabled={isCallActive}
            title={isCallActive ? 'Voice call in progress. End call to switch mode.' : 'Switch to Learning Mode'}
          >
            Learning
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'assessment'}
            className={`chatgpt-mode-tab ${mode === 'assessment' ? 'chatgpt-mode-tab--active' : ''} ${isCallActive ? 'chatgpt-mode-tab--disabled' : ''}`}
            onClick={() => {
              if (isCallActive) return;
              onModeChange('assessment');
            }}
            disabled={isCallActive}
            title={isCallActive ? 'Voice call in progress. End call to switch mode.' : 'Switch to Assessment Mode'}
          >
            Assessment
          </button>
        </div>

        <div className="chatgpt-header-side chatgpt-header-side--right" />
      </header>

      {/* ── Main Conversation Body ── */}
      <main className="chatgpt-scroll-area" ref={scrollRef} onScroll={handleScroll}>
        {/* Floating Pinned Assessment Progress Chip (compact floating pill pinned on top) */}
        {hasActiveAssessmentSession && effectiveAssessmentSession && messages.length > 0 && (
          <div className="assessment-progress-floating-wrap">
            <AssessmentProgressBar
              session={effectiveAssessmentSession}
              onSelectSlot={handleScrollToSlot}
            />
          </div>
        )}

        <div
          className={`chatgpt-conversation-container ${
            hasActiveAssessmentSession && effectiveAssessmentSession && messages.length > 0
              ? 'chatgpt-conversation-container--has-progress'
              : ''
          }`}
        >

          {messages.length === 0 ? (
            <div className="chatgpt-empty-view">
              <div className="chatgpt-empty-hero">
                <div className="chatgpt-empty-icon-wrap">
                  <Sparkles size={28} />
                </div>
                <h1 className="chatgpt-empty-title">
                  {isAssessmentMode
                    ? 'Structured Assessment Session'
                    : 'What would you like to practice today?'}
                </h1>
                <p className="chatgpt-empty-desc">
                  {isAssessmentMode
                    ? 'Complete 15 scenarios (5 Request, 5 Refusal, 5 Apology) in one session. Your responses will be evaluated and your progress tracked across sessions.'
                    : 'Explore contextual nuances of politeness, formality, and directness in Pakistani college scenarios.'}
                </p>
              </div>

              {isAssessmentMode ? (
                /* ── Assessment Mode: Card Grid + Start Action ── */
                <>
                  <div className="chatgpt-prompt-cards-grid">
                    {[
                      {
                        label: 'Request',
                        count: 5,
                        desc: 'Practice polite requests for extensions, assistance, and favors in academic settings',
                        accent: '#059669',
                        soft: '#ecfdf5',
                        icon: '📋',
                      },
                      {
                        label: 'Refusal',
                        count: 5,
                        desc: 'Tactfully decline invitations, unmanageable tasks, and extra obligations',
                        accent: '#d97706',
                        soft: '#fffbeb',
                        icon: '🛡️',
                      },
                      {
                        label: 'Apology',
                        count: 5,
                        desc: 'Offer sincere, culturally appropriate apologies for delays, mistakes, and oversights',
                        accent: '#e11d48',
                        soft: '#fff1f2',
                        icon: '🤝',
                      },
                    ].map((item) => (
                      <div key={item.label} className="chatgpt-prompt-card assessment-act-card">
                        <div className="prompt-card-icon" style={{ background: item.soft, color: item.accent }}>
                          <span style={{ fontSize: 15 }}>{item.icon}</span>
                        </div>
                        <div className="prompt-card-text">
                          <span className="prompt-card-label">{item.label}</span>
                          <p className="prompt-card-hint">{item.desc}</p>
                        </div>
                        <span className="assessment-act-card-count" style={{ color: item.accent, background: item.soft }}>
                          {item.count} scenarios
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="assessment-start-action">
                    <p className="assessment-start-note">
                      Complete all 15 scenarios in one session. Respond in {teachingLanguage === 'urdu' ? 'Urdu' : 'English'}, receive AI feedback, and track progress.
                    </p>
                    {hasActiveAssessmentSession && !assessmentSessionComplete ? (
                      <div className="assessment-start-btns-row">
                        {onResumeAssessmentSession && (
                          <button
                            type="button"
                            className="assessment-start-btn"
                            onClick={onResumeAssessmentSession}
                          >
                            <Play size={18} />
                            Resume Scenario {(assessmentProgress?.completed || 0) + 1} of 15
                          </button>
                        )}
                        {onStartAssessmentSession && (
                          <button
                            type="button"
                            className="assessment-start-btn assessment-start-btn--secondary"
                            onClick={onStartAssessmentSession}
                          >
                            Start Over
                          </button>
                        )}
                      </div>
                    ) : (
                      onStartAssessmentSession && (
                        <button
                          type="button"
                          className="assessment-start-btn"
                          onClick={onStartAssessmentSession}
                        >
                          <Play size={18} />
                          Start Assessment Session
                        </button>
                      )
                    )}
                  </div>
                </>

              ) : (
                /* ── Learning Mode: Speech Act Cards ── */
                <div className="chatgpt-prompt-cards-grid">
                  {SPEECH_ACT_OPTIONS.map((opt) => (
                    <button
                      key={opt.act}
                      type="button"
                      className={`chatgpt-prompt-card ${speechAct === opt.act ? 'chatgpt-prompt-card--selected' : ''}`}
                      onClick={() => onSelectSpeechAct(opt.act)}
                    >
                      <div className="prompt-card-icon" style={{ background: opt.soft, color: opt.accent }}>
                        {opt.icon}
                      </div>
                      <div className="prompt-card-text">
                        <span className="prompt-card-label">{opt.label}</span>
                        <p className="prompt-card-hint">{opt.promptExample}</p>
                      </div>
                      <span className="prompt-card-arrow">→</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="chatgpt-message-stream">
              {(() => {
                let scenarioSlotCounter = 0;
                return messages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  const senderName = isUser
                    ? studentName || 'You'
                    : instructorName || 'AI Pragmatics Tutor';

                  let scenarioSlotId: string | undefined;
                  if (isAssessmentMode && msg.scenario?.scenario) {
                    scenarioSlotId = `assessment-scenario-slot-${scenarioSlotCounter++}`;
                  }

                  return (
                    <div
                      key={msg.id}
                      id={scenarioSlotId}
                      className={`chatgpt-message-row ${isUser ? 'chatgpt-row--user' : 'chatgpt-row--assistant'} ${scenarioSlotId ? 'chatgpt-row--scenario' : ''}`}
                    >
                    {isUser ? (
                      <div className="chatgpt-user-column">
                        <div className="chat-message-meta-row chat-message-meta-row--user">
                          <span className="chat-message-sender-name">{senderName}</span>
                          {msg.timestamp && <span className="chat-message-timestamp">{msg.timestamp}</span>}
                        </div>
                        <div className="chatgpt-user-bubble">
                          <p className="user-text-content">{msg.text}</p>
                        </div>
                      </div>
                    ) : (
                      <div className="chatgpt-assistant-block">
                        <div className="chat-message-meta-row">
                          <span className="chat-message-sender-name">{senderName}</span>
                          {msg.timestamp && <span className="chat-message-timestamp">{msg.timestamp}</span>}
                        </div>

                        <div className="assistant-content-column">
                          {msg.scenarioLoading ? (
                            <ScenarioCardSkeleton
                              speechAct={msg.scenario?.speechAct || speechAct || 'request'}
                              scenarioNumber={isAssessmentMode && effectiveAssessmentSession
                                ? (getCompletedSlotCount(effectiveAssessmentSession) + 1)
                                : undefined}
                              totalScenarios={isAssessmentMode ? 15 : undefined}
                            />
                          ) : msg.pending && !msg.text && !msg.scenario ? (
                            <div className="chatgpt-typing-dots">
                              <span />
                              <span />
                              <span />
                            </div>
                          ) : (
                            <>
                              {msg.text && (
                                <div className={`markdown-body ${msg.failed ? 'text-danger' : ''}`}>
                                  <ReactMarkdown
                                    components={{
                                      h1: ({ children }) => <h1 className="md-heading md-heading-1">{children}</h1>,
                                      h2: ({ children }) => <h2 className="md-heading md-heading-2">{children}</h2>,
                                      h3: ({ children }) => (
                                        <h3 className="md-heading md-heading-3">
                                          <span className="md-heading-accent" />
                                          {children}
                                        </h3>
                                      ),
                                      h4: ({ children }) => <h4 className="md-heading md-heading-4">{children}</h4>,
                                      p: ({ children }) => <p className="md-paragraph">{children}</p>,
                                      ol: ({ children }) => <ol className="md-ordered-list">{children}</ol>,
                                      ul: ({ children }) => <ul className="md-unordered-list">{children}</ul>,
                                      li: ({ children }) => <li className="md-list-item">{children}</li>,
                                      blockquote: ({ children }) => (
                                        <blockquote className="md-blockquote">
                                          <span className="md-quote-glyph">“</span>
                                          <div className="md-quote-content">{children}</div>
                                        </blockquote>
                                      ),
                                      strong: ({ children }) => <strong className="md-strong">{children}</strong>,
                                      em: ({ children }) => <em className="md-em">{children}</em>,
                                      code: ({ children }) => <code className="md-inline-code">{children}</code>,
                                    }}
                                  >
                                    {formatMarkdownResponse(msg.text)}
                                  </ReactMarkdown>
                                </div>
                              )}

                              {/* Structured scenario with integrated tutor guidance */}
                              {msg.scenario?.scenario &&
                                (Boolean(msg.scenario.scenario.description?.trim()) ||
                                  (Boolean(msg.scenario.scenario.title?.trim()) &&
                                    msg.scenario.scenario.title.trim().toLowerCase() !== 'scenario')) && (
                                <ScenarioCard
                                  payload={msg.scenario}
                                  onInsertPhrase={handleInsertPhrase}
                                  onSelectPrompt={() => textareaRef.current?.focus()}
                                />
                              )}

                              {/* Standalone teaching content only if no scenario card exists */}
                              {!msg.scenario?.scenario &&
                                (msg.scenario?.keyConsiderations?.length ||
                                  msg.scenario?.usefulPhrases?.length) ? (
                                <TeachingBlock
                                  intro={msg.scenario.teachingIntro}
                                  considerations={msg.scenario.keyConsiderations}
                                  usefulPhrases={msg.scenario.usefulPhrases}
                                  speechAct={msg.scenario.speechAct}
                                  onInsertPhrase={handleInsertPhrase}
                                />
                              ) : null}

                              {/* Error state with zero-loss Retry button */}
                              {msg.failed && onRetryMessage && (
                                <div className="chatgpt-error-retry-card">
                                  <div className="error-retry-info">
                                    <AlertCircle size={16} />
                                    <span>
                                      {msg.errorType === 'scenario_generation' ||
                                      msg.text?.toLowerCase().includes('generate scenario')
                                        ? 'Scenario generation could not be completed.'
                                        : 'Evaluation could not be completed. Your answer was safely preserved.'}
                                    </span>
                                  </div>
                                  <div className="error-retry-actions">
                                    <button
                                      type="button"
                                      className="error-retry-btn"
                                      onClick={() => onRetryMessage(msg.id)}
                                      disabled={isSending}
                                      title={
                                        msg.errorType === 'scenario_generation' ||
                                        msg.text?.toLowerCase().includes('generate scenario')
                                          ? 'Click to retry scenario generation'
                                          : 'Click to re-attempt evaluation without losing your response'
                                      }
                                    >
                                      <RotateCcw size={13} />
                                      <span>
                                        {msg.errorType === 'scenario_generation' ||
                                        msg.text?.toLowerCase().includes('generate scenario')
                                          ? 'Retry Generation'
                                          : 'Retry Evaluation'}
                                      </span>
                                    </button>

                                    {(msg.errorType === 'scenario_generation' ||
                                      msg.text?.toLowerCase().includes('generate scenario')) &&
                                      onFallbackScenario && (
                                        <button
                                          type="button"
                                          className="error-fallback-btn"
                                          onClick={() => onFallbackScenario(msg.id)}
                                          title="Use pre-built Pakistani college curriculum scenario"
                                        >
                                          <span>Use Standard Scenario</span>
                                        </button>
                                      )}
                                  </div>
                                </div>
                              )}

                              {/* Structured evaluation */}
                              {msg.evaluation && (
                                <EvaluationCard
                                  payload={msg.evaluation}
                                  studentResponse={msg.evaluatedResponse}
                                />
                              )}

                              {/* Action row beneath assistant: only copy icon */}
                              <div className="assistant-action-row">
                                {msg.text && (
                                  <button
                                    type="button"
                                    className="chatgpt-action-btn"
                                    onClick={() => handleCopyMessage(msg.id, msg.text)}
                                    title={copiedId === msg.id ? 'Copied to clipboard' : 'Copy message'}
                                    aria-label="Copy message"
                                  >
                                    {copiedId === msg.id ? (
                                      <Check size={14} className="text-success" />
                                    ) : (
                                      <Copy size={14} />
                                    )}
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>
          )}

          {/* Session Summary Card — shown when all 15 assessment scenarios are completed */}
          {assessmentSessionComplete && effectiveAssessmentSession && (
            <SessionSummaryCard
              session={effectiveAssessmentSession}
              onStartNewSession={onStartAssessmentSession}
            />
          )}
        </div>
      </main>

      {/* ── Bottom Floating Composer & Floating Actions ── */}
      <footer className="chatgpt-composer-wrapper">
        {/* Learning mode: Try another scenario chip */}
        {!isAssessmentMode && messages.length > 0 && onNextScenario && awaitingResponse && !isCallActive && (
          <div className="chatgpt-next-scenario-bar">
            <button
              type="button"
              className="chatgpt-next-scenario-btn"
              onClick={onNextScenario}
              title="Try another scenario"
            >
              <RotateCcw size={12} />
              <span>Try another scenario</span>
            </button>
          </div>
        )}

        {/* Assessment mode: Next Scenario button (matches learning mode pill exactly) */}
        {isAssessmentMode && showAssessmentNextBtn && onAdvanceAssessmentSlot && !isCallActive && (
          <div className="chatgpt-next-scenario-bar">
            <button
              type="button"
              className="chatgpt-next-scenario-btn"
              onClick={onAdvanceAssessmentSlot}
              disabled={isSending}
              title="Proceed to next scenario"
            >
              <span>Next Scenario</span>
              <ArrowRight size={13} />
            </button>
          </div>
        )}

        {/* Text field and controls */}
        {!isCallActive && !assessmentSessionComplete && (
          <div className="chatgpt-input-dock">
            <form className="chatgpt-composer-box" onSubmit={handleSubmit}>
              <textarea
                ref={textareaRef}
                rows={1}
                className="chatgpt-composer-textarea"
                placeholder={
                  isAssessmentMode && hasActiveAssessmentSession
                    ? showAssessmentNextBtn
                      ? 'Click "Next Scenario" above to proceed to the next prompt…'
                      : `Respond to the scenario in ${teachingLanguage === 'urdu' ? 'Urdu' : 'English'}…`
                    : messages.length === 0
                      ? 'Ask anything or pick a speech act above to begin practice…'
                      : `Reply in ${teachingLanguage === 'urdu' ? 'Urdu' : 'English'} with appropriate pragmatic register…`
                }
                value={draft}
                onChange={handleTextareaChange}
                onKeyDown={handleKeyDown}
                disabled={isSending || (isAssessmentMode && showAssessmentNextBtn)}
                maxLength={1500}
                aria-label="Your response"
              />

              <div className="chatgpt-composer-actions">
                {mode === 'learning' && (
                  <button
                    type="button"
                    className="composer-call-btn"
                    onClick={onStartCall}
                    title="Start live voice practice session"
                    aria-label="Start live voice practice session"
                    disabled={callStatus === 'connecting'}
                  >
                    {callStatus === 'connecting' ? (
                      <>
                        <Loader2 size={15} className="spin text-brand" />
                        <span className="composer-call-btn-text">Connecting…</span>
                      </>
                    ) : (
                      <>
                        <PhoneCall size={15} className="composer-call-icon" />
                        <span className="composer-call-btn-text">Voice Call</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="submit"
                  className={`composer-send-btn ${draft.trim() && !isSending ? 'composer-send-btn--active' : ''}`}
                  disabled={!draft.trim() || isSending}
                  aria-label="Send message"
                  title="Send message (or press Ctrl+Enter)"
                >
                  {isSending ? <Loader2 size={15} className="spin" /> : <ArrowUp size={16} />}
                </button>
              </div>
            </form>
          </div>
        )}
      </footer>
      {/* Floating Scroll to Bottom Button */}
      {showScrollBottom && messages.length > 0 && (
        <button
          type="button"
          className="floating-scroll-bottom-btn"
          onClick={handleScrollToBottom}
          title="Scroll to latest message"
          aria-label="Scroll to latest message"
        >
          <ChevronDown size={18} />
        </button>
      )}
    </section>
  );
};
