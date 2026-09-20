import React from 'react';
import { MessageSquare, PhoneCall, Settings } from 'lucide-react';
import type { ActiveView, CallStatus, TeacherGender } from '../types/api';
import { TeacherMascot } from './TeacherMascot';
import { cx } from '../lib/format';

type SidebarProps = {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  onQuickCall: () => void;
  isCallActive: boolean;
  teacherName: string;
  teacherGender: TeacherGender;
  callStatus: CallStatus;
  muted: boolean;
  activeSpeaker: 'user' | 'assistant' | 'idle';
  level: number;
  assistantLevel: number;
  studentId?: string | null;
  onOpenStudentModal?: () => void;
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onViewChange,
  onQuickCall,
  isCallActive,
  teacherName,
  teacherGender,
  callStatus,
  muted,
  activeSpeaker,
  level,
  assistantLevel,
  studentId,
  onOpenStudentModal,
}) => {
  const isLive = callStatus === 'live';
  const isConnecting = callStatus === 'connecting' || callStatus === 'permission';
  const effectiveLevel = activeSpeaker === 'assistant' ? assistantLevel : level;
  const pulseScale = 1 + Math.min(0.25, effectiveLevel * 0.35);

  const mascotMood =
    activeSpeaker === 'assistant'
      ? 'talking'
      : activeSpeaker === 'user'
      ? 'listening'
      : 'happy';

  return (
    <aside className="sidebar-container desktop-sidebar-only" aria-label="Sidebar Navigation">
      {/* Brand Header */}
      <div className="sidebar-brand">
        <div className="sidebar-brand-avatar">
          <TeacherMascot size={42} mood="happy" />
        </div>
        <div className="sidebar-brand-info">
          <h1 className="sidebar-brand-title">Kindergarten</h1>
          <span className="sidebar-brand-subtitle">AI Teacher</span>
        </div>
      </div>

      {/* Nav Menu */}
      <nav className="sidebar-nav">
        <button
          type="button"
          className={`sidebar-nav-item ${activeView === 'chat' ? 'sidebar-nav-item--active' : ''}`}
          onClick={() => onViewChange('chat')}
        >
          <div className="nav-item-icon-wrap">
            <MessageSquare size={20} />
          </div>
          <span className="nav-item-label">Chat</span>
        </button>

        <button
          type="button"
          className={`sidebar-nav-item ${activeView === 'call' ? 'sidebar-nav-item--active' : ''}`}
          onClick={() => onViewChange('call')}
        >
          <div className="nav-item-icon-wrap">
            <PhoneCall size={20} />
          </div>
          <span className="nav-item-label">Audio Call</span>
          {isCallActive && <span className="nav-live-dot" title="Call in progress" />}
        </button>

        <button
          type="button"
          className={`sidebar-nav-item ${activeView === 'settings' ? 'sidebar-nav-item--active' : ''}`}
          onClick={() => onViewChange('settings')}
        >
          <div className="nav-item-icon-wrap">
            <Settings size={20} />
          </div>
          <span className="nav-item-label">Settings</span>
        </button>
      </nav>

      {/* Student Identification Card */}
      <div className="sidebar-student-card">
        <div className="sidebar-student-info">
          <span className="sidebar-student-avatar">🎒</span>
          <div className="sidebar-student-meta">
            <span className="sidebar-student-label">Student ID</span>
            <span className="sidebar-student-code">
              {studentId ? `#${studentId}` : 'Not Set'}
            </span>
          </div>
        </div>
        <button
          type="button"
          className="sidebar-student-switch-btn"
          onClick={onOpenStudentModal}
          title={studentId ? 'Switch Student Code' : 'Enter Student Code'}
        >
          {studentId ? 'Switch' : 'Enter'}
        </button>
      </div>

      {/* Voice Orb Cartoon */}
      <div className="sidebar-voice-stage">
        <div className="sidebar-voice-orb-wrapper">
          {isLive && (
            <div
              className={cx(
                'voice-ripple',
                activeSpeaker === 'assistant' && 'voice-ripple--assistant',
                activeSpeaker === 'user' && 'voice-ripple--user',
              )}
              style={{
                transform: `scale(${1 + Math.min(0.45, effectiveLevel * 0.6)})`,
                opacity: effectiveLevel > 0.05 ? 0.7 : 0.2,
              }}
            />
          )}
          <div
            className={cx(
              'voice-orb-circle',
              isLive && 'voice-orb-circle--live',
              isLive && activeSpeaker === 'assistant' && 'voice-orb-circle--assistant',
              isLive && activeSpeaker === 'user' && 'voice-orb-circle--user',
              isLive && muted && 'voice-orb-circle--muted',
              isConnecting && 'voice-orb-circle--connecting',
            )}
            style={{ transform: `scale(${pulseScale})` }}
          >
            <div className="voice-orb-inner">
              <TeacherMascot size={56} mood={mascotMood} className="voice-mascot-element" />
            </div>
          </div>
        </div>
        <div className="sidebar-voice-status">
          {isLive ? (
            <span className="sidebar-voice-status-text sidebar-voice-status-text--live">
              🎵 Listening!
            </span>
          ) : isConnecting ? (
            <span className="sidebar-voice-status-text sidebar-voice-status-text--connecting">
              ✨ Ringing...
            </span>
          ) : (
            <span className="sidebar-voice-status-text">
              🎤 Ready to talk!
            </span>
          )}
        </div>
      </div>

      {/* Bottom Action Button: Call Your Teacher */}
      <div className="sidebar-bottom-action">
        <button
          type="button"
          className={`sidebar-call-btn ${isCallActive ? 'sidebar-call-btn--active' : ''}`}
          onClick={onQuickCall}
        >
          <PhoneCall size={20} className={isCallActive ? 'phone-pulse' : ''} />
          <span>{isCallActive ? 'In Call...' : 'Call Your Teacher'}</span>
        </button>
      </div>
    </aside>
  );
};
