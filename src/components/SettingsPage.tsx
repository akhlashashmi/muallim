import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  ArrowRight,
  User,
  Sparkles,
  Sliders,
  Database,
  FileText,
  Search,
  X,
  SearchX,
} from 'lucide-react';
import type {
  TeacherGender,
  StudentProfile,
  DifficultyLevel,
  SettingsSection,
} from '../types/api';
import { validateApiKey, EVALUATION_MODELS, DEFAULT_CHAT_MODEL } from '../lib/gemini-rest';
import {
  exportResearchDataToCsv,
  exportResearchDataToJson,
  exportAssessmentSessionsToCsv,
  exportAssessmentSlotsToCsv,
  getSavedResearchLogs,
  getSavedChatHistory,
  clearAllChatHistory,
} from '../lib/research-data';
import { getAllAssessmentSessions } from '../lib/assessment-session';
import { downloadAdminExport } from '../lib/cloud-client';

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
  isCallActive?: boolean;
  highlightSetting?: string | null;
};

interface SearchableSetting {
  id: string;
  section: SettingsSection;
  sectionTitle: string;
  title: string;
  description: string;
  keywords: string[];
  rowId: string;
}

const SEARCHABLE_SETTINGS: SearchableSetting[] = [
  {
    id: 'name',
    section: 'profile',
    sectionTitle: 'Student Profile',
    title: 'Full Name',
    description: 'Registered participant student name used for organizing chat sessions.',
    keywords: ['name', 'student', 'username', 'participant', 'identity'],
    rowId: 'setting-row-fullname',
  },
  {
    id: 'student-id',
    section: 'profile',
    sectionTitle: 'Student Profile',
    title: 'Student ID Code',
    description: 'Privacy-preserving participant code used in the research study records.',
    keywords: ['id', 'student id', 'code', 'participant', 'anonymous', 'credentials'],
    rowId: 'setting-row-studentid',
  },
  {
    id: 'email',
    section: 'profile',
    sectionTitle: 'Student Profile',
    title: 'Student Email Address',
    description: 'Institutional college contact associated with the student participant profile.',
    keywords: ['email', 'address', 'contact', 'institution', 'college'],
    rowId: 'setting-row-email',
  },
  {
    id: 'tier',
    section: 'profile',
    sectionTitle: 'Student Profile',
    title: 'Adaptive Pragmatics Tier (Difficulty)',
    description: 'Sets difficulty level: Novice (guided), Intermediate, or Advanced (high imposition & power asymmetry).',
    keywords: ['tier', 'difficulty', 'level', 'novice', 'intermediate', 'advanced', 'adaptive', 'progression'],
    rowId: 'setting-row-tier',
  },
  {
    id: 'language',
    section: 'profile',
    sectionTitle: 'Student Profile',
    title: 'Instructional & Practice Language',
    description: 'Configure conversational scenarios and evaluations in English or Urdu.',
    keywords: ['language', 'urdu', 'english', 'teaching language', 'target', 'bilingual'],
    rowId: 'setting-row-language',
  },
  {
    id: 'persona',
    section: 'profile',
    sectionTitle: 'Student Profile',
    title: 'Teacher Persona & Vocal Styling',
    description: 'Select instructor persona: Dr. Sarah Mitchell (Female) or Dr. David Miller (Male).',
    keywords: ['persona', 'tutor', 'instructor', 'sarah', 'david', 'gender', 'voice', 'teacher'],
    rowId: 'setting-row-persona',
  },
  {
    id: 'api-key',
    section: 'ai',
    sectionTitle: 'AI Pragmatics Engine',
    title: 'Google Gemini API Key',
    description: 'Google AI Studio API key used for generating pragmatic scenarios and grading speech acts.',
    keywords: ['api key', 'gemini key', 'google api', 'token', 'credentials', 'key', 'ai key'],
    rowId: 'setting-row-apikey',
  },
  {
    id: 'chat-model',
    section: 'ai',
    sectionTitle: 'AI Pragmatics Engine',
    title: 'Pragmatics Evaluation Model',
    description: 'Gemini model invoked for scoring and structured feedback (e.g. gemini-flash-lite-latest, gemini-3.8-flash).',
    keywords: ['model', 'chat model', 'eval model', 'gemini-flash-lite-latest', 'gemini-3.8-flash', 'llm', 'flash'],
    rowId: 'setting-row-chatmodel',
  },
  {
    id: 'live-model',
    section: 'ai',
    sectionTitle: 'AI Pragmatics Engine',
    title: 'Live WebSocket Voice Persona',
    description: 'Native speech timbre and voice persona used in real-time audio calling.',
    keywords: ['live model', 'voice model', 'audio model', 'websocket', 'speech model', 'timbre', 'aoede'],
    rowId: 'setting-row-livemodel',
  },
  {
    id: 'voice-calling',
    section: 'preferences',
    sectionTitle: 'Preferences & Audio',
    title: 'Audio Call Practice Mode',
    description: 'Direct full-duplex verbal speech act conversation practice with real-time audio waveform.',
    keywords: ['voice calling', 'audio call', 'microphone', 'duplex', 'verbal', 'call'],
    rowId: 'setting-row-voicecall',
  },
  {
    id: 'auditory-cues',
    section: 'preferences',
    sectionTitle: 'Preferences & Audio',
    title: 'Auditory Feedback & Sound Chimes',
    description: 'Subtle sound chimes on incoming AI tutor scenarios and evaluation rubric delivery.',
    keywords: ['chimes', 'sound', 'auditory cues', 'feedback', 'audio chimes', 'ding'],
    rowId: 'setting-row-chimes',
  },
  {
    id: 'strategy-tips',
    section: 'preferences',
    sectionTitle: 'Preferences & Audio',
    title: 'Contextual Strategy Tips',
    description: 'Real-time contextual tips on politeness, indirectness, and register in conversations.',
    keywords: ['strategy tips', 'hints', 'tips', 'politeness', 'pragmatics', 'register', 'indirectness'],
    rowId: 'setting-row-tips',
  },
  {
    id: 'csv-export',
    section: 'research',
    sectionTitle: 'Research Datasets',
    title: 'Export SPSS CSV Dataset',
    description: 'Download standard SPSS-ready CSV spreadsheet containing responses, scores, and timestamps.',
    keywords: ['csv', 'spss', 'excel', 'export csv', 'download dataset', 'spreadsheet', 'data'],
    rowId: 'setting-row-csv',
  },
  {
    id: 'json-export',
    section: 'research',
    sectionTitle: 'Research Datasets',
    title: 'Export Full JSON Dataset',
    description: 'Export complete structured JSON research corpus including model interactions and evaluations.',
    keywords: ['json', 'export json', 'raw data', 'evaluations', 'download json', 'dataset'],
    rowId: 'setting-row-json',
  },
  {
    id: 'clear-history',
    section: 'research',
    sectionTitle: 'Research Datasets',
    title: 'Clear Local Chat Cache',
    description: 'Clear cached conversation sessions while strictly preserving all research evaluation logs.',
    keywords: ['clear cache', 'clear history', 'delete chats', 'reset conversations', 'cache'],
    rowId: 'setting-row-clearcache',
  },
  {
    id: 'diagnostics',
    section: 'system',
    sectionTitle: 'System Diagnostics',
    title: 'Application Version & Environment Specs',
    description: 'Review study software release, cohort specifications, and AI inference architecture.',
    keywords: ['system specs', 'runtime', 'diagnostics', 'platform', 'version', 'architecture', 'specs'],
    rowId: 'setting-row-systemspecs',
  },
  {
    id: 'logout',
    section: 'system',
    sectionTitle: 'System Diagnostics',
    title: 'Sign Out / Switch Participant',
    description: 'Terminate current student session and return to identity authentication.',
    keywords: ['switch student', 'logout', 'change username', 'sign out', 'switch user'],
    rowId: 'setting-row-logout',
  },
];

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

const SECTION_ICONS: Record<SettingsSection, React.ReactNode> = {
  profile: <User size={13} />,
  ai: <Sparkles size={13} />,
  preferences: <Sliders size={13} />,
  research: <Database size={13} />,
  system: <ShieldCheck size={13} />,
};

const SECTION_PATH_TITLES: Record<SettingsSection, string> = {
  profile: 'Profile',
  ai: 'AI Pragmatics Engine',
  preferences: 'Preferences & Audio',
  research: 'Research Datasets',
  system: 'System Diagnostics',
};

function highlightMatch(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const regex = new RegExp(`(${query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, i) =>
    regex.test(part) ? (
      <mark key={i} className="search-highlight">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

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
  isCallActive = false,
  onLogout,
  onUpdateSettings,
  highlightSetting,
}) => {
  const [currentSection, setCurrentSection] = useState<SettingsSection>(activeSection || 'profile');
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeSection) {
      setCurrentSection(activeSection);
    }
  }, [activeSection]);

  // Auto-scroll and highlight target setting tile (e.g. from banner click or URL hash)
  useEffect(() => {
    const hashTarget =
      typeof window !== 'undefined' && window.location.hash
        ? window.location.hash.replace(/^#/, '')
        : null;
    const targetId = highlightSetting || hashTarget;

    if (targetId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('setting-row--highlight-flash');
          const input = el.querySelector<HTMLInputElement>('input');
          input?.focus();
          setTimeout(() => el.classList.remove('setting-row--highlight-flash'), 2500);
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [currentSection, highlightSetting]);

  // Keyboard shortcut: Ctrl+K or / to quickly focus settings search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        setSearchQuery('');
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectSection = (sec: SettingsSection) => {
    setCurrentSection(sec);
    onSelectSection?.(sec);
  };

  // Jump to specific setting card from search results
  const handleJumpToSetting = (section: SettingsSection, rowId: string) => {
    handleSelectSection(section);
    setSearchQuery('');
    setTimeout(() => {
      const el = document.getElementById(rowId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('setting-row--highlight-flash');
        setTimeout(() => el.classList.remove('setting-row--highlight-flash'), 2200);
      }
    }, 120);
  };

  // Preferences
  const [audioCallPref, setAudioCallPref] = useState(true);
  const [audioCuesPref, setAudioCuesPref] = useState(true);
  const [pragmaticTipsPref, setPragmaticTipsPref] = useState(true);

  // AI Config Drafts
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [chatModelDraft, setChatModelDraft] = useState(() => {
    if (chatModel && (EVALUATION_MODELS as readonly string[]).includes(chatModel)) {
      return chatModel;
    }
    return DEFAULT_CHAT_MODEL;
  });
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
  const [assessmentSessionsCount, setAssessmentSessionsCount] = useState(0);

  useEffect(() => {
    setResearchLogsCount(getSavedResearchLogs().length);
    setChatHistoryCount(getSavedChatHistory().length);
    setAssessmentSessionsCount(getAllAssessmentSessions().length);
  }, [activeSection]);

  // Filtered search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return SEARCHABLE_SETTINGS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.sectionTitle.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [searchQuery]);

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

  return (
    <div className={`clean-settings-workspace ${isCallActive ? 'clean-settings-workspace--call-active' : ''}`}>
      <div className="clean-settings-container">
        {/* ── Settings Top Search Row (Search bar at the top) ── */}
        <div className="clean-settings-top-search-row">
          <div className="clean-settings-search-wrap clean-settings-search-wrap--top">
            <Search size={15} className="settings-search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              className="settings-search-input"
              placeholder="Search settings, models, audio, exports…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search settings"
            />
            {searchQuery ? (
              <button
                type="button"
                className="settings-search-clear-btn"
                onClick={() => setSearchQuery('')}
                title="Clear search"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            ) : (
              <span className="settings-search-shortcut" title="Press Ctrl+K to search">
                <kbd>Ctrl</kbd><kbd>K</kbd>
              </span>
            )}
          </div>
        </div>

        {/* ── Settings Path Row (Settings/Section in Sentence case) ── */}
        <div className="clean-settings-path-row">
          <span className="settings-path-text">
            Settings / <span className="settings-path-active">{searchQuery.trim() ? 'Search' : SECTION_PATH_TITLES[currentSection]}</span>
          </span>
        </div>

        {/* ── Search Results View (Active when searching) ── */}
        {searchQuery.trim() ? (
          <div className="settings-search-results-pane">
            <div className="settings-search-summary-bar">
              <span>
                Found {searchResults.length} setting{searchResults.length === 1 ? '' : 's'} matching &ldquo;{searchQuery}&rdquo;
              </span>
              <button
                type="button"
                className="settings-search-clear-query-link"
                onClick={() => setSearchQuery('')}
              >
                Clear search
              </button>
            </div>

            {searchResults.length > 0 ? (
              <div className="settings-search-results-grid">
                {searchResults.map((item) => (
                  <div key={item.id} className="settings-search-card">
                    <div className="search-card-header">
                      <span className="search-card-badge">
                        {SECTION_ICONS[item.section]}
                        <span>{item.sectionTitle}</span>
                      </span>
                      <button
                        type="button"
                        className="search-card-jump-btn"
                        onClick={() => handleJumpToSetting(item.section, item.rowId)}
                        title={`Go to ${item.title}`}
                      >
                        <span>Jump to setting</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                    <h3 className="search-card-title">{highlightMatch(item.title, searchQuery)}</h3>
                    <p className="search-card-desc">{highlightMatch(item.description, searchQuery)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="settings-search-empty">
                <div className="settings-search-empty-icon">
                  <SearchX size={26} />
                </div>
                <h3 className="settings-search-empty-title">
                  No settings found matching &ldquo;{searchQuery}&rdquo;
                </h3>
                <p className="settings-search-empty-desc">
                  Try searching with different keywords or click a popular quick search below:
                </p>
                <div className="settings-search-quick-tags">
                  {['API Key', 'Model', 'Voice Calling', 'Language', 'CSV Export', 'Difficulty Tier'].map(
                    (tag) => (
                      <button
                        key={tag}
                        type="button"
                        className="settings-search-tag"
                        onClick={() => setSearchQuery(tag)}
                      >
                        {tag}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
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
              <div className="clean-settings-pane" key="profile">
                <div className="clean-settings-group">
                  <div className="clean-setting-row" id="setting-row-fullname">
                    <div className="setting-info">
                      <span className="setting-label">Full Name</span>
                      <span className="setting-hint">Registered participant name</span>
                    </div>
                    <span className="setting-static-val">{studentProfile.name}</span>
                  </div>

                  <div className="clean-setting-row" id="setting-row-studentid">
                    <div className="setting-info">
                      <span className="setting-label">De-Identified Participant ID</span>
                      <span className="setting-hint">One-way email hash used for anonymous research records</span>
                    </div>
                    <span className="setting-static-val font-mono">{studentProfile.studentId}</span>
                  </div>

                  <div className="clean-setting-row" id="setting-row-email">
                    <div className="setting-info">
                      <span className="setting-label">Email Address</span>
                      <span className="setting-hint">College institution contact</span>
                    </div>
                    <span className="setting-static-val">{studentProfile.email}</span>
                  </div>

                  <div className="clean-setting-row" id="setting-row-tier">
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

                  <div className="clean-setting-row" id="setting-row-language">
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

                  <div className="clean-setting-row" id="setting-row-persona">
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
              <div className="clean-settings-pane" key="ai">
                <div className="clean-settings-group">
                  {/* API Key */}
                  <div className="clean-setting-row clean-setting-row--stacked" id="setting-row-apikey">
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
                  <div className="clean-setting-row" id="setting-row-chatmodel">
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
                      <option value="gemini-3.8-flash">gemini-3.8-flash</option>
                      <option value="gemini-3.7-flash">gemini-3.7-flash</option>
                      <option value="gemini-3.6-flash">gemini-3.6-flash</option>
                      <option value="gemini-3.5-flash">gemini-3.5-flash</option>
                      <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
                      <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
                      <option value="gemini-flash-latest">gemini-flash-latest</option>
                      <option value="gemini-flash-lite-latest">gemini-flash-lite-latest [default]</option>
                    </select>
                  </div>

                  {/* Live Audio Voice Persona */}
                  <div className="clean-setting-row" id="setting-row-livemodel">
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
                      <option value="Charon">Charon (Calm Resonant Male Voice)</option>
                      <option value="Fenrir">Fenrir (Warm Confident Male Voice)</option>
                      <option value="Kore">Kore (Gentle Friendly Female Voice)</option>
                      <option value="Puck">Puck (Energetic Youthful Voice)</option>
                    </select>
                  </div>

                  {/* Save Button */}
                  <div className="clean-setting-row" id="setting-row-ai-actions">
                    <div className="setting-info">
                      <span className="setting-label">Commit AI Configuration</span>
                      <span className="setting-hint">
                        Save and activate credentials, model choices, and preferences
                      </span>
                    </div>
                    <div className="clean-action-wrapper">
                      {savedNotice && (
                        <span className="clean-saved-tag">
                          <Check size={13} /> Settings Applied
                        </span>
                      )}
                      <button
                        type="button"
                        className="clean-btn clean-btn--primary"
                        onClick={handleSaveAIConfig}
                      >
                        Save Configuration
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ═════════ SECTION 3: PREFERENCES & AUDIO ═════════ */}
            {currentSection === 'preferences' && (
              <div className="clean-settings-pane" key="preferences">
                <div className="clean-settings-group">
                  <div className="clean-setting-row" id="setting-row-voicecall">
                    <div className="setting-info">
                      <span className="setting-label">Direct Voice Practice (Audio Calls)</span>
                      <span className="setting-hint">
                        Enable live voice calling button for spoken speech act exercises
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

                  <div className="clean-setting-row" id="setting-row-chimes">
                    <div className="setting-info">
                      <span className="setting-label">Auditory Cues &amp; Sound Chimes</span>
                      <span className="setting-hint">
                        Play subtle acoustic cues on scenario arrival and feedback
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

                  <div className="clean-setting-row" id="setting-row-tips">
                    <div className="setting-info">
                      <span className="setting-label">Pragmatic Strategy Tips</span>
                      <span className="setting-hint">
                        Provide contextual tips on politeness, indirectness, and register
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
              <div className="clean-settings-pane" key="research">
                <div className="clean-settings-group">
                  <div className="clean-setting-row" id="setting-row-csv">
                    <div className="setting-info">
                      <span className="setting-label">SPSS Interaction Logs CSV</span>
                      <span className="setting-hint">
                        Download raw interaction records ({researchLogsCount} available logs)
                      </span>
                    </div>
                    <button
                      type="button"
                      className="clean-btn clean-btn--secondary"
                      onClick={exportResearchDataToCsv}
                      disabled={researchLogsCount === 0}
                    >
                      <FileSpreadsheet size={15} />
                      <span>Download SPSS CSV</span>
                    </button>
                  </div>

                  <div className="clean-setting-row" id="setting-row-assessment-sessions">
                    <div className="setting-info">
                      <span className="setting-label">Assessment Sessions Summary CSV</span>
                      <span className="setting-hint">
                        Aggregate scores and speech act breakdown per 15-scenario session ({assessmentSessionsCount} sessions)
                      </span>
                    </div>
                    <button
                      type="button"
                      className="clean-btn clean-btn--secondary"
                      onClick={exportAssessmentSessionsToCsv}
                      disabled={assessmentSessionsCount === 0}
                    >
                      <FileSpreadsheet size={15} />
                      <span>Sessions Summary CSV</span>
                    </button>
                  </div>

                  <div className="clean-setting-row" id="setting-row-assessment-slots">
                    <div className="setting-info">
                      <span className="setting-label">Assessment Granular Responses CSV</span>
                      <span className="setting-hint">
                        All individual scenario responses (15 per session), rubric scores, and timestamps
                      </span>
                    </div>
                    <button
                      type="button"
                      className="clean-btn clean-btn--secondary"
                      onClick={exportAssessmentSlotsToCsv}
                      disabled={assessmentSessionsCount === 0}
                    >
                      <FileSpreadsheet size={15} />
                      <span>Scenario Responses CSV</span>
                    </button>
                  </div>

                  <div className="clean-setting-row" id="setting-row-json">
                    <div className="setting-info">
                      <span className="setting-label">Structured JSON Corpus Export</span>
                      <span className="setting-hint">
                        Complete research dataset with prompt snapshots, model outputs, and assessment sessions
                      </span>
                    </div>
                    <button
                      type="button"
                      className="clean-btn clean-btn--secondary"
                      onClick={exportResearchDataToJson}
                      disabled={researchLogsCount === 0 && assessmentSessionsCount === 0}
                    >
                      <FileCode size={15} />
                      <span>Download JSON</span>
                    </button>
                  </div>

                  <div className="clean-setting-row" id="setting-row-admin-portal" style={{ background: '#f8fafc', borderRadius: 8, padding: '14px 16px', border: '1px solid #e2e8f0' }}>
                    <div className="setting-info">
                      <span className="setting-label" style={{ color: '#4f46e5', fontWeight: 700 }}>
                        Unified Admin Research Portal & Transcripts
                      </span>
                      <span className="setting-hint">
                        Explore all participant dialogue turns, copy participant hashes, inspect rubric notes, and download transcripts
                      </span>
                    </div>
                    <a
                      href="/admin/research-data"
                      className="clean-btn clean-btn--primary"
                      onClick={(e) => {
                        e.preventDefault();
                        window.history.pushState(null, '', '/admin/research-data');
                        window.dispatchEvent(new PopStateEvent('popstate'));
                      }}
                    >
                      <Database size={15} />
                      <span>Open Research Portal</span>
                    </a>
                  </div>

                  <div className="clean-setting-row" id="setting-row-cloudflare-transcripts">
                    <div className="setting-info">
                      <span className="setting-label">Cloudflare D1 Formatted Dialogue Transcripts (Admin)</span>
                      <span className="setting-hint">
                        Download readable qualitative conversation logs with prompts, responses, and AI evaluations
                      </span>
                    </div>
                    <button
                      type="button"
                      className="clean-btn clean-btn--secondary"
                      onClick={() => downloadAdminExport('transcripts', 'md')}
                      title="Download central Cloudflare D1 dialogue transcripts"
                    >
                      <FileText size={15} />
                      <span>D1 Transcripts (.md)</span>
                    </button>
                  </div>

                  <div className="clean-setting-row" id="setting-row-cloudflare-sessions">
                    <div className="setting-info">
                      <span className="setting-label">Cloudflare D1 Central Study Sessions (Admin)</span>
                      <span className="setting-hint">
                        Download longitudinal progress summaries for all students across the entire research study
                      </span>
                    </div>
                    <button
                      type="button"
                      className="clean-btn clean-btn--secondary"
                      onClick={() => downloadAdminExport('sessions', 'csv')}
                      title="Download central Cloudflare D1 dataset of all sessions"
                    >
                      <FileSpreadsheet size={15} />
                      <span>D1 All Sessions CSV</span>
                    </button>
                  </div>

                  <div className="clean-setting-row" id="setting-row-cloudflare-slots">
                    <div className="setting-info">
                      <span className="setting-label">Cloudflare D1 Central Utterances & Feedback (Admin)</span>
                      <span className="setting-hint">
                        Download all 15-scenario utterances, pragmatic ratings, and AI model answers for all participants
                      </span>
                    </div>
                    <button
                      type="button"
                      className="clean-btn clean-btn--secondary"
                      onClick={() => downloadAdminExport('slots', 'csv')}
                      title="Download central Cloudflare D1 dataset of all scenario responses"
                    >
                      <FileSpreadsheet size={15} />
                      <span>D1 All Utterances CSV</span>
                    </button>
                  </div>

                  <div className="clean-setting-row" id="setting-row-clearcache">
                    <div className="setting-info">
                      <span className="setting-label">Clear Local Conversation Cache</span>
                      <span className="setting-hint">
                        Remove cached active chats ({chatHistoryCount} stored). Research records stay preserved.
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
              <div className="clean-settings-pane" key="system">
                <div className="clean-settings-group">
                  <div className="clean-setting-row" id="setting-row-systemspecs">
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
                    <span className="setting-static-val">College Level Students in Pakistan (Intermediate &amp; College)</span>
                  </div>

                  <div className="clean-setting-row">
                    <div className="setting-info">
                      <span className="setting-label">AI Architecture</span>
                      <span className="setting-hint">Inference engine</span>
                    </div>
                    <span className="setting-static-val">Gemini 2.5 REST + Multimodal Live WebSocket</span>
                  </div>

                  <div className="clean-setting-row" id="setting-row-logout">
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
          </>
        )}
      </div>
    </div>
  );
};
