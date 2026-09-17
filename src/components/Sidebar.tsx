import React from 'react';
import { MessageSquare, PhoneCall, Settings, Sparkles, Heart } from 'lucide-react';
import type { ActiveView, TeacherGender } from '../types/api';
import { TeacherMascot } from './TeacherMascot';

type SidebarProps = {
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  onQuickCall: () => void;
  isCallActive: boolean;
  teacherName: string;
  teacherGender: TeacherGender;
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onViewChange,
  onQuickCall,
  isCallActive,
  teacherName,
  teacherGender,
}) => {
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

      {/* Mascot Helper Card */}
      <div className="sidebar-helper-card">
        <div className="helper-mascot-row">
          <TeacherMascot size={52} mood="waving" />
          <div className="helper-badge">
            <Sparkles size={13} />
            <span>Helper</span>
          </div>
        </div>
        <p className="helper-text">
          Need help? Ask <strong>{teacherName}</strong> anything or press Call to talk out loud! 🎈
        </p>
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
