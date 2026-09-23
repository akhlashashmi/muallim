import React, { useState, useEffect } from 'react';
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
  activeView: 'chat' | 'settings' | 'admin';
  onViewChange: (view: 'chat' | 'settings' | 'admin') => void;
  activeMode: 'learning' | 'assessment';
  activeSessionId: string | null;
  onSelectSession: (session: HistorySession) => void;
  onNewChat: () => void;
  sessions: HistorySession[];
  onDeleteSession?: (sessionId: string) => void;
  settingsSection?: SettingsSection;
  onSelectSettingsSection?: (section: SettingsSection) => void;
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onViewChange,
  activeMode,
  activeSessionId,
  onSelectSession,
  onNewChat,
  sessions,
  onDeleteSession,
  settingsSection = 'profile',
  onSelectSettingsSection,
}) => {
  const [displayLimit, setDisplayLimit] = useState(8);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.sidebar-delete-confirm-popover') && !target.closest('.sidebar-chat-delete-btn')) {
        setConfirmDeleteId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmDeleteId(null);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [confirmDeleteId]);

  // Filter history strictly by current active mode
  const filteredSessions = sessions.filter(
    (s) => (s.mode || 'learning') === activeMode
  );

  const displayedSessions = filteredSessions.slice(0, displayLimit);
  const hasMore = filteredSessions.length > displayLimit;

  const currentChatPath = getChatPath(activeMode, activeSessionId);
  const newChatPath = getNewChatPath(activeMode);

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
          title="AI-Muallim"
        >
          <div className="sidebar-brand-avatar">
            <MessageSquare size={18} className="brand-chat-icon" />
            <Sparkles size={9} className="brand-chat-sparkle" />
          </div>
          <div className="sidebar-brand-info">
            <h1 className="sidebar-brand-title">AI-Muallim</h1>
            <span className="sidebar-brand-subtitle">AI Pragmatics Tutor</span>
          </div>
        </a>

        {/* New Chat button is rendered ONLY in chat mode, smoothly animated */}
        {activeView === 'chat' && (
          <div className="sidebar-new-chat-wrap">
            <a
              href={newChatPath}
              className="sidebar-new-chat-btn"
              onClick={(e) => {
                e.preventDefault();
                onNewChat();
              }}
              title="Start a new conversation"
            >
              <Plus size={16} />
              <span>New Chat</span>
            </a>
          </div>
        )}
      </div>

      {/* ── Dynamic Middle: Settings Navigation OR Chat History ── */}
      <div className="sidebar-dynamic-middle" key={activeView}>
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
              <span className="nav-main-title">Student Profile</span>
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
              <span className="nav-main-title">AI Pragmatics Engine</span>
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
              <span className="nav-main-title">Preferences &amp; Audio</span>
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
              <span className="nav-main-title">Research Datasets</span>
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
              <span className="nav-main-title">System Diagnostics</span>
            </a>
          </div>
        </div>
      ) : (
        <div className="sidebar-chats-section">
          <div className="sidebar-chats-header">
            <div className="sidebar-chats-header-left">
              <MessageSquare size={13} className="sidebar-chats-header-icon" />
              <span className="sidebar-chats-title">Chats</span>
            </div>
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
                      e.preventDefault();
                      onSelectSession(session);
                    }}
                    title={session.scenarioTitle}
                  >
                    <span className="sidebar-chat-item-title">
                      {session.scenarioTitle || 'Conversation'}
                    </span>
                    {session.score !== undefined && activeMode === 'assessment' && (
                      <span className="sidebar-chat-item-score">
                        {session.score}/10
                      </span>
                    )}
                    {onDeleteSession && (
                      <div className="sidebar-delete-btn-anchor">
                        <button
                          type="button"
                          className={`sidebar-chat-delete-btn ${
                            confirmDeleteId === session.id ? 'sidebar-chat-delete-btn--active' : ''
                          }`}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setConfirmDeleteId((prev) => (prev === session.id ? null : session.id));
                          }}
                          title="Delete conversation"
                          aria-label="Delete conversation"
                        >
                          <Trash2 size={12} />
                        </button>

                        {confirmDeleteId === session.id && (
                          <div
                            className="sidebar-delete-confirm-popover"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                          >
                            <span className="sidebar-delete-confirm-text">Delete conversation?</span>
                            <div className="sidebar-delete-confirm-actions">
                              <button
                                type="button"
                                className="sidebar-delete-confirm-cancel"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setConfirmDeleteId(null);
                                }}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                className="sidebar-delete-confirm-delete"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setConfirmDeleteId(null);
                                  onDeleteSession(session.id);
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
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
      </div>

      {/* ── Bottom Dock (Persistent, smooth transition) ── */}
      <div className="sidebar-bottom-dock" key={`dock-${activeView}`}>
        {activeView === 'settings' || activeView === 'admin' ? (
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
            <Settings size={16} />
            <span>Settings</span>
          </a>
        )}
      </div>
    </aside>
  );
};
