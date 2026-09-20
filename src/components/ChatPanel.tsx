import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Bot,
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
  messages: ChatMessage[];
  onSendMessage: (text: string) => Promise<void>;
  isSending: boolean;
  instructorName: string;
  callStatus: CallStatus;
  isCallActive: boolean;
  isMuted: boolean;
  callLevel: number;
  assistantLevel: number;
  activeSpeaker: 'user' | 'assistant' | 'idle';
  onStartCall: () => Promise<void>;
  onEndCall: () => Promise<void>;
  onToggleMute: () => void;
  onNextScenario?: () => void;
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
  messages,
  onSendMessage,
  isSending,
  instructorName,
  callStatus,
  isCallActive,
  isMuted,
  callLevel,
  assistantLevel,
  activeSpeaker,
  onStartCall,
  onEndCall,
  onToggleMute,
  onNextScenario,
}) => {
  const [draft, setDraft] = useState('');
  const [callDuration, setCallDuration] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages.length, isCallActive, isSending]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (callStatus === 'live') {
      setCallDuration(0);
      interval = setInterval(() => setCallDuration((p) => p + 1), 1000);
    } else {
      setCallDuration(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [callStatus]);

  const formatTimer = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || isSending) return;
    setDraft('');
    await onSendMessage(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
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
    inputRef.current?.focus();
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
      {/* ── Top Header ── */}
      <header className="chatgpt-header">
        <div className="chatgpt-mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'learning'}
            className={`chatgpt-mode-tab ${mode === 'learning' ? 'chatgpt-mode-tab--active' : ''}`}
            onClick={() => onModeChange('learning')}
          >
            <BookOpen size={14} />
            <span>Learning Mode</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'assessment'}
            className={`chatgpt-mode-tab ${mode === 'assessment' ? 'chatgpt-mode-tab--active' : ''}`}
            onClick={() => onModeChange('assessment')}
          >
            <ClipboardCheck size={14} />
            <span>Assessment Mode</span>
          </button>
        </div>

        <div className="chatgpt-header-meta">
          <span className="chatgpt-difficulty-badge">
            Tier: <strong>{difficultyLevel}</strong>
          </span>
          {isCallActive && (
            <span className="chatgpt-voice-pill">
              <span className="voice-pulse-dot" />
              Voice Session
            </span>
          )}
        </div>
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
                    : 'Receive an authentic realistic scenario, formulate your response in English, and get immediate structured feedback.'}
                </p>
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
                return (
                  <div
                    key={msg.id}
                    className={`chatgpt-message-row ${isUser ? 'chatgpt-row--user' : 'chatgpt-row--assistant'}`}
                  >
                    {isUser ? (
                      <div className="chatgpt-user-bubble">
                        <p className="user-text-content">{msg.text}</p>
                        {msg.timestamp && <span className="bubble-time">{msg.timestamp}</span>}
                      </div>
                    ) : (
                      <div className="chatgpt-assistant-block">
                        <div className="assistant-avatar-badge">
                          <Bot size={15} />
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
                                  onSelectPrompt={() => inputRef.current?.focus()}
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

                              {/* Action row beneath assistant */}
                              <div className="assistant-action-row">
                                {msg.text && (
                                  <button
                                    type="button"
                                    className="chatgpt-action-btn"
                                    onClick={() => handleCopyMessage(msg.id, msg.text)}
                                    title="Copy response"
                                  >
                                    {copiedId === msg.id ? (
                                      <Check size={13} className="text-success" />
                                    ) : (
                                      <Copy size={13} />
                                    )}
                                    <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                                  </button>
                                )}
                                {msg.timestamp && (
                                  <span className="assistant-time-tag">{msg.timestamp}</span>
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
        {/* Floating Next Scenario Chip */}
        {messages.length > 0 && onNextScenario && awaitingResponse && !isCallActive && (
          <div className="chatgpt-next-scenario-bar">
            <button type="button" className="chatgpt-next-scenario-btn" onClick={onNextScenario}>
              <RotateCcw size={12} />
              <span>Generate another scenario</span>
              <span className="scenario-tier-pill">{difficultyLevel}</span>
            </button>
          </div>
        )}

        {isCallActive ? (
          <div className="chatgpt-voice-bar" role="region" aria-label="Audio Conversation">
            <button
              type="button"
              className={`voice-circle-btn ${isMuted ? 'voice-circle-btn--muted' : ''}`}
              onClick={onToggleMute}
              disabled={callStatus === 'connecting'}
              aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              title={callStatus === 'connecting' ? 'Connecting audio...' : isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <MicOff size={16} /> : <Mic size={16} />}
            </button>

            <div className="voice-middle-zone">
              <div
                className={`voice-waveform-display ${
                  callStatus === 'connecting' ? 'voice-waveform-display--connecting' : ''
                }`}
                aria-hidden="true"
              >
                {[0.4, 0.7, 1, 0.6, 0.9, 0.5, 0.8, 0.45].map((f, i) => {
                  const h =
                    callStatus === 'connecting'
                      ? 4
                      : isMuted
                      ? 4
                      : Math.max(4, Math.min(22, 5 + activeLevel * 24 * f));
                  return <span key={i} className="voice-bar-line" style={{ height: `${h}px` }} />;
                })}
              </div>

              {callStatus === 'live' ? (
                <span className="voice-timer-display font-mono">{formatTimer(callDuration)}</span>
              ) : (
                <div className="voice-connecting-pill">
                  <span className="voice-pulse-dot" />
                  <span>Connecting...</span>
                </div>
              )}
            </div>

            <button
              type="button"
              className="voice-circle-btn voice-circle-btn--hangup"
              onClick={onEndCall}
              aria-label={callStatus === 'connecting' ? 'Cancel calling' : 'End conversation'}
              title={callStatus === 'connecting' ? 'Cancel calling' : 'End conversation'}
            >
              <PhoneOff size={16} />
            </button>

            <span className="voice-status-caption">
              {callStatus === 'connecting'
                ? `Calling ${instructorName}…`
                : activeSpeaker === 'assistant'
                ? `${instructorName} is speaking…`
                : activeSpeaker === 'user'
                ? 'Listening to you…'
                : 'Live audio session active'}
            </span>
          </div>
        ) : (
          <form className="chatgpt-composer-box" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              className="chatgpt-composer-input"
              placeholder={
                messages.length === 0
                  ? 'Pick a speech act above to begin practice…'
                  : 'Reply in English with appropriate pragmatic register…'
              }
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isSending || messages.length === 0}
              maxLength={1200}
              aria-label="Your response"
            />

            <div className="chatgpt-composer-actions">
              <button
                type="button"
                className="composer-icon-btn"
                onClick={onStartCall}
                title="Start Voice Session"
                aria-label="Start Voice Session"
                disabled={callStatus === 'connecting' || messages.length === 0}
              >
                {callStatus === 'connecting' ? (
                  <Loader2 size={17} className="spin text-brand" />
                ) : (
                  <PhoneCall size={17} />
                )}
              </button>

              <button
                type="submit"
                className={`composer-send-btn ${draft.trim() && !isSending ? 'composer-send-btn--active' : ''}`}
                disabled={!draft.trim() || isSending}
                aria-label="Send message"
              >
                {isSending ? <Loader2 size={15} className="spin" /> : <ArrowUp size={16} />}
              </button>
            </div>
          </form>
        )}

        <div className="chatgpt-disclaimer">
          Speak &amp; Learn Class 11 Pragmatics AI · Intermediate English Research Study
        </div>
      </footer>
    </section>
  );
};
