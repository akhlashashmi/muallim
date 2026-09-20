import React, { useState, useEffect } from 'react';
import {
  Key,
  ExternalLink,
  Eye,
  EyeOff,
  AlertCircle,
  Check,
  FileSpreadsheet,
  FileCode,
  ShieldCheck,
  Trash2,
  Activity,
  CheckCircle2,
  LogOut,
  ArrowLeft,
  User,
  Sparkles,
  Sliders,
  Database,
} from 'lucide-react';
import type {
  TeacherGender,
  StudentProfile,
  DifficultyLevel,
  SettingsSection,
} from '../types/api';
import { validateApiKey } from '../lib/gemini-rest';
import {
  exportResearchDataToCsv,
  exportResearchDataToJson,
  getSavedResearchLogs,
  getSavedChatHistory,
  clearAllChatHistory,
} from '../lib/research-data';

type SettingsPageProps = {
  activeSection?: SettingsSection;
  onSelectSection?: (section: SettingsSection) => void;
  onClose?: () => void;
  studentProfile: StudentProfile;
  teacherGender: TeacherGender;
  voiceName: string;
  apiKey: string;
  chatModel: string;
  liveModel: string;
  teachingLanguage: 'english' | 'urdu';
  onLogout: () => void;
  onUpdateSettings: (updates: {
    apiKey?: string;
    chatModel?: string;
    liveModel?: string;
    voiceName?: string;
    teacherGender?: TeacherGender;
    difficultyLevel?: DifficultyLevel;
    teachingLanguage?: 'english' | 'urdu';
  }) => void;
};

export const SettingsPage: React.FC<SettingsPageProps> = ({
  activeSection = 'profile',
  onSelectSection,
  onClose,
  studentProfile,
  teacherGender,
  voiceName,
  apiKey,
  chatModel,
  teachingLanguage,
  onLogout,
  onUpdateSettings,
}) => {
  const [currentSection, setCurrentSection] = useState<SettingsSection>(activeSection || 'profile');

  useEffect(() => {
    if (activeSection) {
      setCurrentSection(activeSection);
    }
  }, [activeSection]);

  const handleSelectSection = (sec: SettingsSection) => {
    setCurrentSection(sec);
    onSelectSection?.(sec);
  };
  // Preferences
  const [audioCallPref, setAudioCallPref] = useState(true);
  const [audioCuesPref, setAudioCuesPref] = useState(true);
  const [pragmaticTipsPref, setPragmaticTipsPref] = useState(true);

  // AI Config Drafts
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [chatModelDraft, setChatModelDraft] = useState(chatModel);
  const [voiceDraft, setVoiceDraft] = useState(voiceName);
  const [teacherGenderDraft, setTeacherGenderDraft] = useState<TeacherGender>(teacherGender);
  const [difficultyDraft, setDifficultyDraft] = useState<DifficultyLevel>(
    studentProfile.difficultyLevel || 'intermediate'
  );
  const [languageDraft, setLanguageDraft] = useState<'english' | 'urdu'>(teachingLanguage);

  // Key testing & UI feedback
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  const [savedNotice, setSavedNotice] = useState(false);

  // Research stats
  const [researchLogsCount, setResearchLogsCount] = useState(0);
  const [chatHistoryCount, setChatHistoryCount] = useState(0);

  useEffect(() => {
    setResearchLogsCount(getSavedResearchLogs().length);
    setChatHistoryCount(getSavedChatHistory().length);
  }, [activeSection]);

  const handleSaveAIConfig = () => {
    onUpdateSettings({
      apiKey: keyDraft.trim(),
      chatModel: chatModelDraft,
      voiceName: voiceDraft,
      teacherGender: teacherGenderDraft,
      difficultyLevel: difficultyDraft,
      teachingLanguage: languageDraft,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleTestKey = async () => {
    if (!keyDraft.trim()) return;
    setTestingKey(true);
    setKeyStatus('idle');
    try {
      const isValid = await validateApiKey(keyDraft.trim());
      setKeyStatus(isValid ? 'valid' : 'invalid');
    } catch {
      setKeyStatus('invalid');
    } finally {
      setTestingKey(false);
    }
  };

  const handleClearData = () => {
    if (
      window.confirm(
        'Are you sure you want to clear all locally cached chat conversations? Research records will remain preserved.'
      )
    ) {
      clearAllChatHistory();
      setChatHistoryCount(0);
    }
  };

const SECTION_INFO: Record<SettingsSection, { title: string; desc: string }> = {
  profile: {
    title: 'Student Profile',
    desc: 'Manage student participant credentials, adaptive pragmatics tier, and language.',
  },
  ai: {
    title: 'AI Pragmatics Engine',
    desc: 'Configure Google Gemini credentials, evaluation models, and live voice synthesis.',
  },
  preferences: {
    title: 'Preferences & Audio',
    desc: 'Manage voice calling permissions, auditory feedback, and pragmatic strategy tips.',
  },
  research: {
    title: 'Research Datasets',
    desc: 'Export student responses, AI evaluations, rubric scores, and timestamps for analysis.',
  },
  system: {
    title: 'System Diagnostics',
    desc: 'Platform specifications, research environment build, and session control.',
  },
};

  return (
    <div className="clean-settings-workspace">
      {/* ── Settings Top Bar ── */}
      <div className="clean-settings-topbar">
        <div className="clean-settings-title-block">
          <div className="clean-settings-eyebrow">
            <span>Settings</span>
            <span className="eyebrow-sep">/</span>
            <span className="eyebrow-active">{SECTION_INFO[currentSection]?.title}</span>
          </div>
          <h1 className="clean-settings-main-title">{SECTION_INFO[currentSection]?.title}</h1>
          <p className="clean-settings-subtitle">
            {SECTION_INFO[currentSection]?.desc}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            className="clean-settings-close-btn"
            onClick={onClose}
            title="Return to conversation"
          >
            <ArrowLeft size={15} />
            <span>Back to Chat</span>
          </button>
        )}
      </div>

      {/* ── Settings Navigation Tabs (Mobile Only) ── */}
      <div className="clean-settings-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={currentSection === 'profile'}
          className={`clean-settings-tab ${currentSection === 'profile' ? 'clean-settings-tab--active' : ''}`}
          onClick={() => handleSelectSection('profile')}
        >
          <User size={14} />
          <span>Student Profile</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={currentSection === 'ai'}
          className={`clean-settings-tab ${currentSection === 'ai' ? 'clean-settings-tab--active' : ''}`}
          onClick={() => handleSelectSection('ai')}
        >
          <Sparkles size={14} />
          <span>AI Pragmatics Engine</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={currentSection === 'preferences'}
          className={`clean-settings-tab ${currentSection === 'preferences' ? 'clean-settings-tab--active' : ''}`}
          onClick={() => handleSelectSection('preferences')}
        >
          <Sliders size={14} />
          <span>Preferences &amp; Audio</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={currentSection === 'research'}
          className={`clean-settings-tab ${currentSection === 'research' ? 'clean-settings-tab--active' : ''}`}
          onClick={() => handleSelectSection('research')}
        >
          <Database size={14} />
          <span>Research Datasets</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={currentSection === 'system'}
          className={`clean-settings-tab ${currentSection === 'system' ? 'clean-settings-tab--active' : ''}`}
          onClick={() => handleSelectSection('system')}
        >
          <ShieldCheck size={14} />
          <span>System Diagnostics</span>
        </button>
      </div>

      {/* ═════════ SECTION 1: STUDENT PROFILE ═════════ */}
      {currentSection === 'profile' && (
        <div className="clean-settings-pane">
          <div className="clean-settings-group">
            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Full Name</span>
                <span className="setting-hint">Registered participant name</span>
              </div>
              <span className="setting-static-val">{studentProfile.name}</span>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Student ID</span>
                <span className="setting-hint">Privacy-preserving study identifier</span>
              </div>
              <span className="setting-static-val font-mono">{studentProfile.studentId}</span>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Email Address</span>
                <span className="setting-hint">College institution contact</span>
              </div>
              <span className="setting-static-val">{studentProfile.email}</span>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Adaptive Pragmatics Tier</span>
                <span className="setting-hint">
                  Difficulty level adjusting scenario imposition and directness
                </span>
              </div>
              <select
                className="clean-select"
                value={difficultyDraft}
                onChange={(e) => {
                  const val = e.target.value as DifficultyLevel;
                  setDifficultyDraft(val);
                  onUpdateSettings({ difficultyLevel: val });
                }}
              >
                <option value="beginner">Beginner (Foundational)</option>
                <option value="intermediate">Intermediate (College Standard)</option>
                <option value="advanced">Advanced (High Imposition)</option>
              </select>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Instructional Language</span>
                <span className="setting-hint">Language used for teacher explanations</span>
              </div>
              <div className="clean-segmented-control">
                <button
                  type="button"
                  className={`segmented-btn ${languageDraft === 'english' ? 'active' : ''}`}
                  onClick={() => {
                    setLanguageDraft('english');
                    onUpdateSettings({ teachingLanguage: 'english' });
                  }}
                >
                  English
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${languageDraft === 'urdu' ? 'active' : ''}`}
                  onClick={() => {
                    setLanguageDraft('urdu');
                    onUpdateSettings({ teachingLanguage: 'urdu' });
                  }}
                >
                  Urdu (اردو)
                </button>
              </div>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Teacher Persona</span>
                <span className="setting-hint">AI instructor persona and vocal styling</span>
              </div>
              <div className="clean-segmented-control">
                <button
                  type="button"
                  className={`segmented-btn ${teacherGenderDraft === 'female' ? 'active' : ''}`}
                  onClick={() => {
                    setTeacherGenderDraft('female');
                    onUpdateSettings({ teacherGender: 'female' });
                  }}
                >
                  Dr. Sarah Mitchell
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${teacherGenderDraft === 'male' ? 'active' : ''}`}
                  onClick={() => {
                    setTeacherGenderDraft('male');
                    onUpdateSettings({ teacherGender: 'male' });
                  }}
                >
                  Dr. David Miller
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═════════ SECTION 2: AI ENGINE & MODELS ═════════ */}
      {currentSection === 'ai' && (
        <div className="clean-settings-pane">
          <div className="clean-settings-group">
            {/* API Key */}
            <div className="clean-setting-row clean-setting-row--stacked">
              <div className="setting-info-row">
                <div className="setting-info">
                  <span className="setting-label">Google Gemini API Key</span>
                  <span className="setting-hint">
                    Required for live scenario generation and speech-act evaluation
                  </span>
                </div>
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="clean-link"
                >
                  Get Key in AI Studio <ExternalLink size={12} />
                </a>
              </div>

              <div className="clean-input-action-group">
                <div className="clean-input-wrap">
                  <Key size={14} className="input-prefix-icon" />
                  <input
                    type={showKey ? 'text' : 'password'}
                    className="clean-text-input font-mono"
                    placeholder="Enter AI Studio API Key (AIzaSy...)"
                    value={keyDraft}
                    onChange={(e) => {
                      setKeyDraft(e.target.value);
                      setKeyStatus('idle');
                    }}
                  />
                  <button
                    type="button"
                    className="input-visibility-btn"
                    onClick={() => setShowKey(!showKey)}
                    title={showKey ? 'Hide key' : 'Show key'}
                  >
                    {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                <button
                  type="button"
                  className="clean-btn clean-btn--secondary"
                  onClick={handleTestKey}
                  disabled={testingKey || !keyDraft.trim()}
                >
                  {testingKey ? (
                    <>
                      <Activity size={13} className="spin" />
                      <span>Checking...</span>
                    </>
                  ) : (
                    <span>Test Key</span>
                  )}
                </button>
              </div>

              {keyStatus === 'valid' && (
                <span className="clean-status-message clean-status-message--success">
                  <CheckCircle2 size={14} /> Key successfully verified with Gemini endpoint.
                </span>
              )}
              {keyStatus === 'invalid' && (
                <span className="clean-status-message clean-status-message--error">
                  <AlertCircle size={14} /> Invalid API Key or network connection error.
                </span>
              )}
            </div>

            {/* Chat Evaluation Model */}
            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Pragmatics Evaluation Model</span>
                <span className="setting-hint">
                  Model invoked for scoring and structured feedback
                </span>
              </div>
              <select
                className="clean-select"
                value={chatModelDraft}
                onChange={(e) => setChatModelDraft(e.target.value)}
              >
                <option value="gemini-2.5-flash">gemini-2.5-flash (Fast &amp; Accurate - Recommended)</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro (Deep Pragmatics Reasoning)</option>
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Ultra Fast)</option>
              </select>
            </div>

            {/* Live Audio Voice Persona */}
            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Live WebSocket Voice Persona</span>
                <span className="setting-hint">Native speech timbre used in audio calling</span>
              </div>
              <select
                className="clean-select"
                value={voiceDraft}
                onChange={(e) => setVoiceDraft(e.target.value)}
              >
                <option value="Aoede">Aoede (Natural Articulate Female Voice)</option>
                <option value="Kore">Kore (Warm &amp; Supportive Female Voice)</option>
                <option value="Puck">Puck (Clear &amp; Enthusiastic Male Voice)</option>
                <option value="Fenrir">Fenrir (Authoritative Academic Male Voice)</option>
              </select>
            </div>
          </div>

          <div className="clean-action-bar">
            <button
              type="button"
              className="clean-btn clean-btn--primary"
              onClick={handleSaveAIConfig}
            >
              <Check size={15} />
              <span>Save AI Configuration</span>
            </button>
            {savedNotice && (
              <span className="clean-saved-tag">
                <CheckCircle2 size={14} /> Settings updated!
              </span>
            )}
          </div>
        </div>
      )}

      {/* ═════════ SECTION 3: PREFERENCES & AUDIO ═════════ */}
      {currentSection === 'preferences' && (
        <div className="clean-settings-pane">
          <div className="clean-settings-group">
            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Voice Calling Interface</span>
                <span className="setting-hint">
                  Enable the bottom dock audio call mode for conversational speech practice
                </span>
              </div>
              <label className="clean-toggle">
                <input
                  type="checkbox"
                  checked={audioCallPref}
                  onChange={(e) => setAudioCallPref(e.target.checked)}
                />
                <span className="clean-toggle-slider" />
              </label>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Auditory Soft Chimes</span>
                <span className="setting-hint">
                  Play subtle chimes when starting or ending voice calling sessions
                </span>
              </div>
              <label className="clean-toggle">
                <input
                  type="checkbox"
                  checked={audioCuesPref}
                  onChange={(e) => setAudioCuesPref(e.target.checked)}
                />
                <span className="clean-toggle-slider" />
              </label>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Pragmatic Strategy Tips</span>
                <span className="setting-hint">
                  Display interactive model phrases and key considerations in Learning Mode
                </span>
              </div>
              <label className="clean-toggle">
                <input
                  type="checkbox"
                  checked={pragmaticTipsPref}
                  onChange={(e) => setPragmaticTipsPref(e.target.checked)}
                />
                <span className="clean-toggle-slider" />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ═════════ SECTION 4: RESEARCH DATASETS ═════════ */}
      {currentSection === 'research' && (
        <div className="clean-settings-pane">
          {/* Simple Metrics Strip */}
          <div className="clean-metrics-strip">
            <div className="clean-metric-item">
              <span className="metric-num font-mono">{researchLogsCount}</span>
              <span className="metric-name">Logged Evaluations</span>
            </div>
            <div className="clean-metric-item">
              <span className="metric-num font-mono">{chatHistoryCount}</span>
              <span className="metric-name">Saved Sessions</span>
            </div>
          </div>

          <div className="clean-settings-group">
            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Export SPSS Dataset (CSV)</span>
                <span className="setting-hint">
                  Tabular spreadsheet formatted for quantitative research and statistical analysis
                </span>
              </div>
              <button
                type="button"
                className="clean-btn clean-btn--primary"
                onClick={exportResearchDataToCsv}
              >
                <FileSpreadsheet size={15} />
                <span>Export SPSS CSV</span>
              </button>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Raw Evaluation Records (JSON)</span>
                <span className="setting-hint">
                  Complete prompt versions, raw Gemini outputs, and conversation trajectories
                </span>
              </div>
              <button
                type="button"
                className="clean-btn clean-btn--secondary"
                onClick={exportResearchDataToJson}
              >
                <FileCode size={15} />
                <span>Export JSON</span>
              </button>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label text-danger">Reset Local Chat History</span>
                <span className="setting-hint">
                  Clears local session storage without erasing research export logs
                </span>
              </div>
              <button
                type="button"
                className="clean-btn clean-btn--danger"
                onClick={handleClearData}
              >
                <Trash2 size={14} />
                <span>Clear History</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═════════ SECTION 5: SYSTEM DIAGNOSTICS ═════════ */}
      {currentSection === 'system' && (
        <div className="clean-settings-pane">
          <div className="clean-settings-group">
            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Application Version</span>
                <span className="setting-hint">Study software release</span>
              </div>
              <span className="setting-static-val font-mono">1.0.0 (Research Edition)</span>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Target Cohort</span>
                <span className="setting-hint">Study participant sample</span>
              </div>
              <span className="setting-static-val">20 Class 11 Intermediate Students (Pakistan)</span>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">AI Architecture</span>
                <span className="setting-hint">Inference engine</span>
              </div>
              <span className="setting-static-val">Gemini 2.5 REST + Multimodal Live WebSocket</span>
            </div>

            <div className="clean-setting-row">
              <div className="setting-info">
                <span className="setting-label">Sign Out</span>
                <span className="setting-hint">
                  Terminate current student session and return to identity authentication
                </span>
              </div>
              <button
                type="button"
                className="clean-btn clean-btn--danger"
                onClick={onLogout}
              >
                <LogOut size={15} />
                <span>Log Out ({studentProfile.studentId})</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
