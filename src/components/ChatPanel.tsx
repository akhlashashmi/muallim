import React, { useEffect, useRef, useState } from 'react';
import { Send, Loader2, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { ChatMessage, GradeLevel } from '../types/api';
import { TeacherMascot } from './TeacherMascot';
import { cx } from '../lib/format';

type ChatPanelProps = {
  messages: ChatMessage[];
  onSendMessage: (text: string) => Promise<void>;
  teacherName: string;
  gradeLevel: GradeLevel;
};

const KINDERGARTEN_ACTIVITIES = [
  { icon: '🔤', text: 'Learn the ABCs' },
  { icon: '🔢', text: 'Counting Fun (1 to 20)' },
  { icon: '🐻', text: 'Animal Stories & Sounds' },
  { icon: '🌈', text: 'Colors & Shapes' },
  { icon: '🎵', text: 'Sing a Rhyme' },
  { icon: '🦕', text: 'Tell me about Dinosaurs' },
];

const PRIMARY_ACTIVITIES = [
  { icon: '🌍', text: 'How do volcanoes work?' },
  { icon: '🚀', text: 'Journey through the Solar System' },
  { icon: '➕', text: 'Fun Math Riddle' },
  { icon: '📖', text: 'Adventure Story Challenge' },
  { icon: '🌱', text: 'How do plants grow?' },
  { icon: '🌊', text: 'Secrets of the Deep Ocean' },
];

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  onSendMessage,
  teacherName,
  gradeLevel,
}) => {
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activities = gradeLevel === 'primary' ? PRIMARY_ACTIVITIES : KINDERGARTEN_ACTIVITIES;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || isSending) return;
    setIsSending(true);
    setDraft('');
    try {
      await onSendMessage(text);
    } finally {
      setIsSending(false);
    }
  };

  const handleQuickPrompt = async (promptText: string) => {
    if (isSending) return;
    setIsSending(true);
    try {
      await onSendMessage(promptText);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <section className="chat-card" aria-label="Classroom Chat">
      {/* Message Feed / Central Stage */}
      <div className="chat-feed" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="chat-welcome-stage">
            <div className="welcome-mascot-pod">
              <TeacherMascot size={130} mood="happy" />
            </div>

            <div className="welcome-text-pod">
              <h3 className="welcome-title">
                Hi there! I'm {teacherName}!
              </h3>
              <p className="welcome-subtitle">
                Tap a button below or type to start learning!
              </p>
              <div className="welcome-sun-divider">
                <span>— ☀️ —</span>
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cx('chat-row', msg.role === 'user' ? 'chat-row--user' : 'chat-row--assistant')}
            >
              <div className="chat-avatar" aria-hidden="true">
                {msg.role === 'assistant' ? (
                  <span className="chat-avatar-mascot">
                    <TeacherMascot size={32} mood={msg.pending ? 'listening' : 'talking'} />
                  </span>
                ) : (
                  <span className="chat-avatar-student">🎒</span>
                )}
              </div>

              <div className="chat-bubble">
                <div className="chat-bubble-author">
                  {msg.role === 'assistant' ? teacherName : 'You'}
                </div>
                <div className="chat-bubble-text markdown-body">
                  {msg.pending ? (
                    <div className="typing-dots">
                      <span />
                      <span />
                      <span />
                    </div>
                  ) : (
                    <ReactMarkdown>{msg.text}</ReactMarkdown>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Activity Chips Bar (above input) */}
      <div className="activities-bar">
        <div className="activities-scroll-row">
          {activities.map((item, idx) => (
            <button
              key={idx}
              type="button"
              className="activity-chip"
              onClick={() => handleQuickPrompt(`${item.icon} ${item.text}`)}
              disabled={isSending}
            >
              <span className="activity-chip-icon">{item.icon}</span>
              <span className="activity-chip-text">{item.text}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Input Bar */}
      <div className="chat-input-wrapper">
        <form className="chat-input-pill" onSubmit={handleSubmit}>
          <div className="input-sparkle-icon" aria-hidden="true">
            <Sparkles size={20} />
          </div>
          <input
            type="text"
            className="chat-text-input"
            placeholder={`Ask ${teacherName} anything... 🌟`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={isSending}
            maxLength={1000}
          />
          <button
            type="submit"
            className="chat-airplane-btn"
            disabled={!draft.trim() || isSending}
            aria-label="Send message"
          >
            {isSending ? (
              <Loader2 size={18} className="spinning" />
            ) : (
              <Send size={18} />
            )}
          </button>
        </form>
      </div>
    </section>
  );
};
