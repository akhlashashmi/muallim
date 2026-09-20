import React, { useState } from 'react';
import {
  MessageSquare,
  Plus,
  Settings,
  Sparkles,
  ChevronDown,
  MessageCircle,
  Trash2,
  ArrowLeft,
  User,
  Sliders,
  Database,
  ShieldCheck,
} from 'lucide-react';
import type { HistorySession, SettingsSection } from '../types/api';
import {
  getChatPath,
  getSettingsPath,
  getNewChatPath,
  handleLinkClick,
} from '../lib/router';

type SidebarProps = {
  activeView: 'chat' | 'settings';
  onViewChange: (view: 'chat' | 'settings') => void;
  onNewChat: () => void;
  sessions: HistorySession[];
  activeMode?: 'learning' | 'assessment';
  activeSessionId?: string | null;
  onSelectSession: (session: HistorySession) => void;
  onDeleteSession?: (sessionId: string) => void;
  settingsSection?: SettingsSection;
  onSelectSettingsSection?: (section: SettingsSection) => void;
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onViewChange,
  onNewChat,
  sessions,
  activeMode = 'learning',
  activeSessionId,
  onSelectSession,
  onDeleteSession,
  settingsSection = 'profile',
  onSelectSettingsSection,
}) => {
  const [displayLimit, setDisplayLimit] = useState(8);

  // Filter history strictly by current active mode
  const filteredSessions = sessions.filter(
    (s) => (s.mode || 'learning') === activeMode
  );

  const displayedSessions = filteredSessions.slice(0, displayLimit);
  const hasMore = filteredSessions.length > displayLimit;

  const currentChatPath = getChatPath(activeMode, activeSessionId);
  const newChatPath = getNewChatPath();

  return (
    <aside className="sidebar-container desktop-sidebar-only" aria-label="Navigation">
      {/* ── Top: Brand & (Conditional) New Chat ── */}
      <div className="sidebar-top-group">
        <a
          href={currentChatPath}
          className="sidebar-brand"
          onClick={(e) => {
            handleLinkClick(e, currentChatPath, () => onViewChange('chat'));
          }}
          title="Speak & Learn"
        >
          <div className="sidebar-brand-avatar">
            <MessageSquare size={18} className="brand-chat-icon" />
            <Sparkles size={9} className="brand-chat-sparkle" />
          </div>
          <div className="sidebar-brand-info">
            <h1 className="sidebar-brand-title">Speak &amp; Learn</h1>
            <span className="sidebar-brand-subtitle">AI Pragmatics Tutor</span>
          </div>
        </a>

        {/* New Chat button is rendered ONLY in chat mode, completely hidden in settings */}
        {activeView === 'chat' && (
          <a
            href={newChatPath}
            className="sidebar-new-chat-btn"
            onClick={(e) => {
              handleLinkClick(e, newChatPath, () => {
                onNewChat();
                onViewChange('chat');
              });
            }}
            title="Start a new conversation"
          >
            <Plus size={16} />
            <span>New Chat</span>
          </a>
        )}
      </div>

      {/* ── Dynamic Middle: Settings Navigation OR Chat History ── */}
      {activeView === 'settings' ? (
        <div className="sidebar-settings-nav-section">
          <div className="sidebar-chats-header">
            <span className="sidebar-chats-title">Settings Sections</span>
          </div>

          <div className="sidebar-settings-menu">
            <a
              href={getSettingsPath('profile')}
              className={`sidebar-settings-item ${
                settingsSection === 'profile' ? 'sidebar-settings-item--active' : ''
              }`}
              onClick={(e) => {
                handleLinkClick(e, getSettingsPath('profile'), () =>
                  onSelectSettingsSection?.('profile')
                );
              }}
            >
              <User size={15} />
              <div className="sidebar-nav-text">
                <span className="nav-main-title">Student Profile</span>
                <span className="nav-sub-desc">Identity &amp; adaptive tier</span>
              </div>
            </a>

            <a
              href={getSettingsPath('ai')}
              className={`sidebar-settings-item ${
                settingsSection === 'ai' ? 'sidebar-settings-item--active' : ''
              }`}
              onClick={(e) => {
                handleLinkClick(e, getSettingsPath('ai'), () =>
                  onSelectSettingsSection?.('ai')
                );
              }}
            >
              <Sparkles size={15} />
              <div className="sidebar-nav-text">
                <span className="nav-main-title">AI Pragmatics Engine</span>
                <span className="nav-sub-desc">API key &amp; eval models</span>
              </div>
            </a>

            <a
              href={getSettingsPath('preferences')}
              className={`sidebar-settings-item ${
                settingsSection === 'preferences' ? 'sidebar-settings-item--active' : ''
              }`}
              onClick={(e) => {
                handleLinkClick(e, getSettingsPath('preferences'), () =>
                  onSelectSettingsSection?.('preferences')
                );
              }}
            >
              <Sliders size={15} />
              <div className="sidebar-nav-text">
                <span className="nav-main-title">Preferences &amp; Audio</span>
                <span className="nav-sub-desc">Voice calling &amp; chimes</span>
              </div>
            </a>

            <a
              href={getSettingsPath('research')}
              className={`sidebar-settings-item ${
                settingsSection === 'research' ? 'sidebar-settings-item--active' : ''
              }`}
              onClick={(e) => {
                handleLinkClick(e, getSettingsPath('research'), () =>
                  onSelectSettingsSection?.('research')
                );
              }}
            >
              <Database size={15} />
              <div className="sidebar-nav-text">
                <span className="nav-main-title">Research Datasets</span>
                <span className="nav-sub-desc">SPSS CSV &amp; JSON exports</span>
              </div>
            </a>

            <a
              href={getSettingsPath('system')}
              className={`sidebar-settings-item ${
                settingsSection === 'system' ? 'sidebar-settings-item--active' : ''
              }`}
              onClick={(e) => {
                handleLinkClick(e, getSettingsPath('system'), () =>
                  onSelectSettingsSection?.('system')
                );
              }}
            >
              <ShieldCheck size={15} />
              <div className="sidebar-nav-text">
                <span className="nav-main-title">System Diagnostics</span>
                <span className="nav-sub-desc">Build specs &amp; platform</span>
              </div>
            </a>
          </div>
        </div>
      ) : (
        <div className="sidebar-chats-section">
          <div className="sidebar-chats-header">
            {/* Title is strictly 'Chats' per user requirement */}
            <span className="sidebar-chats-title">Chats</span>
          </div>

          <div className="sidebar-chats-list">
            {filteredSessions.length === 0 ? (
              <div className="sidebar-chats-empty">
                <span>No {activeMode} chats yet</span>
              </div>
            ) : (
              displayedSessions.map((session) => {
                const isActive = activeSessionId === session.id;
                const sessionPath = getChatPath(session.mode || activeMode, session.id);
                return (
                  <a
                    key={session.id}
                    href={sessionPath}
                    className={`sidebar-chat-item ${isActive ? 'sidebar-chat-item--active' : ''}`}
                    onClick={(e) => {
                      handleLinkClick(e, sessionPath, () => {
                        onSelectSession(session);
                        onViewChange('chat');
                      });
                    }}
                    title={session.scenarioTitle}
                  >
                    <MessageCircle size={14} className="sidebar-chat-item-icon" />
                    <span className="sidebar-chat-item-title">
                      {session.scenarioTitle || 'Conversation'}
                    </span>
                    {session.score !== undefined && activeMode === 'assessment' && (
                      <span className="sidebar-chat-item-score">
                        {session.score}/10
                      </span>
                    )}
                    {onDeleteSession && (
                      <button
                        type="button"
                        className="sidebar-chat-delete-btn"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onDeleteSession(session.id);
                        }}
                        title="Delete conversation"
                        aria-label="Delete conversation"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </a>
                );
              })
            )}

            {hasMore && (
              <button
                type="button"
                className="sidebar-load-more-btn"
                onClick={() => setDisplayLimit((prev) => prev + 8)}
              >
                <span>Show more</span>
                <ChevronDown size={13} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Bottom Dock (Persistent, tile removed) ── */}
      <div className="sidebar-bottom-dock">
        {activeView === 'settings' ? (
          <a
            href={currentChatPath}
            className="sidebar-settings-link-btn sidebar-return-chat-btn"
            onClick={(e) => {
              handleLinkClick(e, currentChatPath, () => onViewChange('chat'));
            }}
            title="Return to conversation"
          >
            <ArrowLeft size={16} />
            <span>Return to Chat</span>
          </a>
        ) : (
          <a
            href={getSettingsPath(settingsSection)}
            className="sidebar-settings-link-btn"
            onClick={(e) => {
              handleLinkClick(e, getSettingsPath(settingsSection), () => onViewChange('settings'));
            }}
            title="Settings"
          >
            <Settings size={17} />
            <span>Settings</span>
          </a>
        )}
      </div>
    </aside>
  );
};
