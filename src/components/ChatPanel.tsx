import React, { useEffect, useRef, useState } from 'react';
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
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type {
  ChatMessage,
  SpeechAct,
  CallStatus,
  DifficultyLevel,
} from '../types/api';
import { formatMarkdownResponse } from '../lib/markdown-utils';
import { ScenarioCard, TeachingBlock, EvaluationCard } from './DynamicCards';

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
      promptExample: 'Ask a professor for clarification or a classmate for notes politely',
      accent: '#059669',
      soft: '#ecfdf5',
      icon: <BookOpen size={18} />,
    },
    {
      act: 'refusal',
      label: 'Refusal',
      promptExample: 'Decline an invitation or unfeasible favor without damaging the bond',
      accent: '#d97706',
      soft: '#fffbeb',
      icon: <Sparkles size={18} />,
    },
    {
      act: 'apology',
      label: 'Apology',
      promptExample: 'Express genuine regret and offer redress for being late or making an error',
      accent: '#e11d48',
      soft: '#fef2f2',
      icon: <ClipboardCheck size={18} />,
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
}) => {
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages.length, isCallActive, isSending]);

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const newHeight = Math.min(Math.max(el.scrollHeight, 24), 160);
    el.style.height = `${newHeight}px`;
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(e.target.value);
    adjustTextareaHeight();
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || isSending) return;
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
            className={`chatgpt-mode-tab ${mode === 'learning' ? 'chatgpt-mode-tab--active' : ''}`}
            onClick={() => onModeChange('learning')}
          >
            Learning
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'assessment'}
            className={`chatgpt-mode-tab ${mode === 'assessment' ? 'chatgpt-mode-tab--active' : ''}`}
            onClick={() => onModeChange('assessment')}
          >
            Assessment
          </button>
        </div>

        <div className="chatgpt-header-side chatgpt-header-side--right" />
      </header>

      {/* ── Main Conversation Body ── */}
      <main className="chatgpt-scroll-area" ref={scrollRef}>
        <div className="chatgpt-conversation-container">
          {messages.length === 0 ? (
            <div className="chatgpt-empty-view">
              <div className="chatgpt-empty-hero">
                <div className="chatgpt-empty-icon-wrap">
                  <Sparkles size={28} />
                </div>
                <h1 className="chatgpt-empty-title">
                  {mode === 'learning'
                    ? 'What would you like to practice today?'
                    : 'Select a speech act for evaluation'}
                </h1>
                <p className="chatgpt-empty-desc">
                  {mode === 'learning'
                    ? 'Explore contextual nuances of politeness, formality, and directness in Pakistani college scenarios.'
                    : `Receive an authentic realistic scenario, formulate your response in ${teachingLanguage === 'urdu' ? 'Urdu' : 'English'}, and get immediate structured feedback.`}
                </p>
              </div>

              {/* ── High-discovery Voice Practice Banner ── */}
              <div
                className="chatgpt-voice-cta-banner"
                onClick={onStartCall}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onStartCall();
                  }
                }}
                title="Start instant live voice session with AI tutor"
              >
                <div className="voice-cta-icon-wrap">
                  <PhoneCall size={20} className="voice-cta-phone-icon" />
                  <span className="voice-cta-pulse-ring" />
                </div>
                <div className="voice-cta-text-content">
                  <div className="voice-cta-title-line">
                    <span className="voice-cta-title">Live Spoken Voice Practice</span>
                    <span className="voice-cta-live-pill">
                      <span className="voice-cta-live-dot" />
                      Live Audio
                    </span>
                  </div>
                  <p className="voice-cta-subtext">
                    Practice speech acts naturally with real-time vocal feedback from your AI instructor.
                  </p>
                </div>
                <button
                  type="button"
                  className="voice-cta-start-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartCall();
                  }}
                >
                  <PhoneCall size={14} />
                  <span>Start Voice Call</span>
                </button>
              </div>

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
            </div>
          ) : (
            <div className="chatgpt-message-stream">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const senderName = isUser
                  ? studentName || 'You'
                  : instructorName || 'AI Pragmatics Tutor';

                return (
                  <div
                    key={msg.id}
                    className={`chatgpt-message-row ${isUser ? 'chatgpt-row--user' : 'chatgpt-row--assistant'}`}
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
                          {msg.pending && !msg.text && !msg.scenario ? (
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
                              {msg.scenario?.scenario && (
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
              })}
            </div>
          )}
        </div>
      </main>

      {/* ── Bottom Floating Composer & Floating Actions ── */}
      <footer className="chatgpt-composer-wrapper">
        {/* Floating Next Scenario Chip (Clean Standalone Pill, Zero Background Bar) */}
        {messages.length > 0 && onNextScenario && awaitingResponse && !isCallActive && (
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

        {/* Text field and controls with opaque background when call is not active */}
        {!isCallActive && (
          <div className="chatgpt-input-dock">
            <form className="chatgpt-composer-box" onSubmit={handleSubmit}>
              <textarea
                ref={textareaRef}
                rows={1}
                className="chatgpt-composer-textarea"
                placeholder={
                  messages.length === 0
                    ? 'Pick a speech act above to begin practice…'
                    : `Reply in ${teachingLanguage === 'urdu' ? 'Urdu' : 'English'} with appropriate pragmatic register…`
                }
                value={draft}
                onChange={handleTextareaChange}
                onKeyDown={handleKeyDown}
                disabled={isSending || messages.length === 0}
                maxLength={1500}
                aria-label="Your response"
              />

              <div className="chatgpt-composer-actions">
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
                      <span className="composer-call-live-dot" />
                      <PhoneCall size={15} className="composer-call-icon" />
                      <span className="composer-call-btn-text">Voice Call</span>
                    </>
                  )}
                </button>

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
    </section>
  );
};
