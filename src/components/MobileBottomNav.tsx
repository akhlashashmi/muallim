import React from 'react';
import { MessageSquare, Settings, PhoneCall, Mic } from 'lucide-react';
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
    <nav className="mobile-bottom-nav mobile-only" aria-label="Mobile Navigation">
      {/* Home Tab */}
      <button
        type="button"
        className={`mobile-nav-btn ${activeView === 'home' ? 'mobile-nav-btn--active' : ''}`}
        onClick={() => onViewChange('home')}
        aria-label="Home"
      >
        <div className="mobile-nav-icon-wrap">
          <MessageSquare size={20} />
        </div>
        <span className="mobile-nav-label">Home</span>
      </button>

      {/* Quick Live Call Action Button */}
      <button
        type="button"
        className={`mobile-nav-call-hero ${isCallActive ? 'mobile-nav-call-hero--live' : ''}`}
        onClick={onQuickCall}
        aria-label={isCallActive ? `Live Call in Progress with ${teacherName}` : `Call ${teacherName}`}
      >
        <div className="mobile-call-icon-pod">
          {isCallActive ? (
            <PhoneCall size={22} className="phone-pulse" />
          ) : (
            <Mic size={22} />
          )}
        </div>
        <span className="mobile-nav-call-label">
          {isCallActive ? 'Live' : 'Call'}
        </span>
      </button>

      {/* Settings Tab */}
      <button
        type="button"
        className={`mobile-nav-btn ${activeView === 'settings' ? 'mobile-nav-btn--active' : ''}`}
        onClick={() => onViewChange('settings')}
        aria-label="Settings"
      >
        <div className="mobile-nav-icon-wrap">
          <Settings size={20} />
        </div>
        <span className="mobile-nav-label">Settings</span>
      </button>
    </nav>
  );
};
