import React from 'react';
import { MessageSquare, PhoneCall, Settings, Mic } from 'lucide-react';
import type { ActiveView } from '../types/api';

type MobileBottomNavProps = {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  onQuickCall: () => void;
  isCallActive: boolean;
  teacherName: string;
};

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeView,
  onViewChange,
  onQuickCall,
  isCallActive,
  teacherName,
}) => {
  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
      {/* 1. Chat Tab */}
      <button
        type="button"
        className={`mobile-nav-btn ${activeView === 'chat' ? 'mobile-nav-btn--active' : ''}`}
        onClick={() => onViewChange('chat')}
        aria-label="Classroom Chat"
      >
        <div className="mobile-nav-icon-wrap">
          <MessageSquare size={22} />
        </div>
        <span className="mobile-nav-label">Chat</span>
      </button>

      {/* 2. Elevated Center Call Button */}
      <button
        type="button"
        className={`mobile-nav-call-hero ${isCallActive ? 'mobile-nav-call-hero--live' : ''} ${activeView === 'call' ? 'mobile-nav-call-hero--active' : ''}`}
        onClick={() => {
          if (isCallActive) {
            onViewChange('call');
          } else {
            onQuickCall();
          }
        }}
        aria-label={isCallActive ? `Live Call with ${teacherName}` : `Call ${teacherName}`}
      >
        <div className="mobile-call-icon-pod">
          {isCallActive ? (
            <PhoneCall size={26} className="phone-pulse" />
          ) : (
            <Mic size={26} />
          )}
          {isCallActive && <span className="mobile-call-pulse-ring" />}
        </div>
        <span className="mobile-nav-call-label">
          {isCallActive ? 'Live Call' : 'Call'}
        </span>
      </button>

      {/* 3. Settings Tab */}
      <button
        type="button"
        className={`mobile-nav-btn ${activeView === 'settings' ? 'mobile-nav-btn--active' : ''}`}
        onClick={() => onViewChange('settings')}
        aria-label="Teacher Settings"
      >
        <div className="mobile-nav-icon-wrap">
          <Settings size={22} />
        </div>
        <span className="mobile-nav-label">Settings</span>
      </button>
    </nav>
  );
};
