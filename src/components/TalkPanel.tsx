import React, { useEffect, useRef } from 'react';
import { Mic, MicOff, PhoneOff, RotateCcw, Sparkles, AlertCircle } from 'lucide-react';
import type { CallStatus, TranscriptEntry, TeacherGender } from '../types/api';
import { cx } from '../lib/format';

type TalkPanelProps = {
  status: CallStatus;
  muted: boolean;
  error: string | null;
  notice: string | null;
  transcripts: TranscriptEntry[];
  level: number;
  assistantLevel?: number;
  activeSpeaker?: 'user' | 'assistant' | 'idle';
  onStart: () => Promise<void>;
  onEnd: () => Promise<void>;
  onReset?: () => Promise<void> | void;
  onMute: () => void;
  onFinishTurn?: () => void;
  teacherName: string;
  teacherGender: TeacherGender;
};

export const TalkPanel: React.FC<TalkPanelProps> = ({
  status,
  muted,
  error,
  notice,
  transcripts,
  level,
  assistantLevel = 0,
  activeSpeaker = 'idle',
  onStart,
  onEnd,
  onReset,
  onMute,
  onFinishTurn,
  teacherName,
  teacherGender,
}) => {
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const isLive = status === 'live';
  const isConnecting = status === 'connecting' || status === 'permission';

  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [transcripts]);

  const effectiveLevel = activeSpeaker === 'assistant' ? assistantLevel : level;
  const pulseScale = 1 + Math.min(0.25, effectiveLevel * 0.35);

  const mascotMood =
    activeSpeaker === 'assistant'
      ? 'talking'
      : activeSpeaker === 'user'
      ? 'listening'
      : 'happy';

  return (
    <div className="talk-card" aria-label="Voice Classroom">
      {/* Header bar */}
      <div className="talk-card-header">
        <div className="talk-header-left">
          <div className="talk-header-badge">🎙️</div>
          <div>
            <h3>Voice Classroom</h3>
            <p>Talk out loud with {teacherName}</p>
          </div>
        </div>

        {isLive && (
          <div className="talk-live-indicator">
            <span className="live-dot-pulse" />
            <span>LIVE AUDIO</span>
          </div>
        )}
      </div>

      {error && (
        <div className="banner banner--error" role="alert">
          <div className="banner-content">
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
          {onReset && (
            <button type="button" className="btn btn-sm btn-outline" onClick={onReset}>
              <RotateCcw size={14} /> Try Again
            </button>
          )}
        </div>
      )}

      {notice && !error && (
        <div className="banner banner--notice" role="status">
          <Sparkles size={16} />
          <span>{notice}</span>
        </div>
      )}

      {/* Real-time Transcript Subtitles */}
      <div className="transcript-panel">
        <div className="transcript-panel-header">
          <span className="transcript-panel-title">✨ What We're Saying</span>
          {transcripts.length > 0 && (
            <span className="transcript-count-badge">{transcripts.length} turns</span>
          )}
        </div>

        <div className="transcript-scroll-area" ref={transcriptRef}>
          {transcripts.length === 0 ? (
            <div className="transcript-placeholder">
              <span className="placeholder-icon">🎈</span>
              <p>When you start talking, our words will appear here like magic!</p>
            </div>
          ) : (
            transcripts.map((item) => (
              <div
                key={item.id}
                className={cx('transcript-speech-bubble', `transcript-speech-bubble--${item.speaker}`)}
              >
                <span className="speaker-tag">
                  {item.speaker === 'assistant' ? `🌟 ${teacherName}` : '🎒 You'}
                </span>
                <p className="speech-text">{item.text}</p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Call Actions Footer */}
      <div className="voice-footer">
        {!isLive && !isConnecting ? (
          <button
            type="button"
            className="btn-call-hero"
            onClick={onStart}
            disabled={status === 'ending'}
          >
            <Mic size={26} />
            <span>Talk with {teacherName}! 🎤</span>
          </button>
        ) : isConnecting ? (
          <button type="button" className="btn-call-hero btn-call-hero--connecting" disabled>
            <span className="spinner" />
            <span>Connecting to {teacherName}...</span>
          </button>
        ) : (
          <div className="live-call-controls">
            <button
              type="button"
              className={cx('btn-call-control', muted && 'btn-call-control--muted')}
              onClick={onMute}
            >
              {muted ? <MicOff size={22} /> : <Mic size={22} />}
              <span>{muted ? "I'm back! 🔊" : 'Shhh 🤫'}</span>
            </button>

            {onFinishTurn && (
              <button
                type="button"
                className="btn-call-control btn-call-control--finish"
                onClick={onFinishTurn}
                title="Send turn to teacher"
              >
                <span>Done Talking ➡️</span>
              </button>
            )}

            <button
              type="button"
              className="btn-call-control btn-call-control--danger"
              onClick={onEnd}
            >
              <PhoneOff size={22} />
              <span>Say Goodbye 👋</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
