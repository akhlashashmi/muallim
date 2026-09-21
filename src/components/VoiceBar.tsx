import React from 'react';
import { Mic, MicOff, PhoneOff } from 'lucide-react';
import type { CallStatus } from '../types/api';

export interface VoiceBarProps {
  callStatus: CallStatus;
  isMuted: boolean;
  callLevel?: number;
  assistantLevel?: number;
  activeSpeaker?: 'user' | 'assistant' | 'idle';
  instructorName?: string;
  duration: number;
  onToggleMute: () => void;
  onEndCall: () => void;
}

export function formatCallTimer(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export const VoiceBar: React.FC<VoiceBarProps> = ({
  callStatus,
  isMuted,
  duration,
  onToggleMute,
  onEndCall,
}) => {
  const isLive = callStatus === 'live';

  return (
    <div className="chatgpt-voice-bar" role="region" aria-label="Audio Conversation">
      {/* Left Action: Microphone */}
      <button
        type="button"
        className={`voice-circle-btn ${isMuted ? 'voice-circle-btn--muted' : ''}`}
        onClick={onToggleMute}
        disabled={!isLive}
        aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
        title={!isLive ? 'Connecting audio...' : isMuted ? 'Unmute' : 'Mute'}
      >
        {isMuted ? <MicOff size={16} /> : <Mic size={16} />}
      </button>

      {/* Center Zone: Symmetrical Dots when connecting, Timer when connected (never both, no text) */}
      <div className="voice-middle-zone">
        {!isLive ? (
          <div className="voice-waveform-display voice-waveform-display--connecting" aria-label="Connecting">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <span key={i} className="voice-bar-line" />
            ))}
          </div>
        ) : (
          <span className="voice-timer-display font-mono">{formatCallTimer(duration)}</span>
        )}
      </div>

      {/* Right Action: End Call */}
      <button
        type="button"
        className="voice-circle-btn voice-circle-btn--hangup"
        onClick={onEndCall}
        aria-label={!isLive ? 'Cancel calling' : 'End conversation'}
        title={!isLive ? 'Cancel calling' : 'End conversation'}
      >
        <PhoneOff size={16} />
      </button>
    </div>
  );
};
