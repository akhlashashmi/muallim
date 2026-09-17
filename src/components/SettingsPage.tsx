import React, { useState } from 'react';
import {
  Sparkles,
  Volume2,
  CheckCircle,
  GraduationCap,
  Key,
  ExternalLink,
  Eye,
  EyeOff,
  AlertCircle,
  Check,
} from 'lucide-react';
import type { TeacherGender, GradeLevel } from '../types/api';
import { validateApiKey } from '../lib/gemini-rest';

type SettingsPageProps = {
  teacherGender: TeacherGender;
  gradeLevel: GradeLevel;
  voiceName: string;
  apiKey: string;
  onUpdate: (updates: {
    teacherGender?: TeacherGender;
    gradeLevel?: GradeLevel;
    voiceName?: string;
    apiKey?: string;
  }) => void;
};

export const SettingsPage: React.FC<SettingsPageProps> = ({
  teacherGender,
  gradeLevel,
  voiceName,
  apiKey,
  onUpdate,
}) => {
  const [justSaved, setJustSaved] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [testingKey, setTestingKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');

  const notifyChange = (updates: {
    teacherGender?: TeacherGender;
    gradeLevel?: GradeLevel;
    voiceName?: string;
    apiKey?: string;
  }) => {
    onUpdate(updates);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  };

  const handleGenderSelect = (gender: TeacherGender) => {
    const defaultVoice = gender === 'male' ? 'Puck' : 'Aoede';
    notifyChange({ teacherGender: gender, voiceName: defaultVoice });
  };

  const handleGradeSelect = (grade: GradeLevel) => {
    notifyChange({ gradeLevel: grade });
  };

  const handleVoiceSelect = (voice: string) => {
    notifyChange({ voiceName: voice });
  };

  const handleSaveKey = () => {
    notifyChange({ apiKey: keyDraft });
    setKeyStatus('idle');
  };

  const handleTestKey = async () => {
    const keyToTest = keyDraft.trim();
    if (!keyToTest) return;
    setTestingKey(true);
    setKeyStatus('idle');
    try {
      const isValid = await validateApiKey(keyToTest);
      setKeyStatus(isValid ? 'valid' : 'invalid');
      if (isValid) {
        notifyChange({ apiKey: keyToTest });
      }
    } catch {
      setKeyStatus('invalid');
    } finally {
      setTestingKey(false);
    }
  };

  return (
    <div className="settings-container" aria-label="Classroom Settings">
      <div className="settings-header">
        <div className="settings-header-lockup">
          <div className="settings-header-icon">⚙️</div>
          <div>
            <h2>Classroom Settings</h2>
            <p>Personalize your teacher persona, voice, and cloud API key</p>
          </div>
        </div>

        {justSaved && (
          <div className="save-badge">
            <CheckCircle size={16} />
            <span>Saved!</span>
          </div>
        )}
      </div>

      <div className="settings-content">
        {/* Section 1: Gemini API Key (Stateless / Free Cloud Hosting) */}
        <section className="settings-section">
          <div className="section-title-row">
            <span className="section-step-num">1</span>
            <div>
              <h3>Gemini API Configuration</h3>
              <p>Direct browser connection to Google Gemini. Zero backend needed.</p>
            </div>
          </div>

          <div className="api-key-box">
            <div className="api-key-input-row">
              <Key size={20} className="api-key-icon" />
              <input
                type={showKey ? 'text' : 'password'}
                className="api-key-input"
                placeholder="Enter your Gemini API key (AIzaSy...)"
                value={keyDraft}
                onChange={(e) => {
                  setKeyDraft(e.target.value);
                  setKeyStatus('idle');
                }}
              />
              <button
                type="button"
                className="api-key-toggle-btn"
                onClick={() => setShowKey(!showKey)}
                aria-label={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
              <button
                type="button"
                className="api-key-save-btn"
                onClick={handleSaveKey}
                disabled={keyDraft === apiKey}
              >
                Save
              </button>
              <button
                type="button"
                className="api-key-test-btn"
                onClick={handleTestKey}
                disabled={testingKey || !keyDraft.trim()}
              >
                {testingKey ? 'Testing...' : 'Test Key'}
              </button>
            </div>

            {keyStatus === 'valid' && (
              <div className="key-feedback key-feedback--success">
                <Check size={16} />
                <span>API Key verified! Direct connection to Gemini is ready.</span>
              </div>
            )}

            {keyStatus === 'invalid' && (
              <div className="key-feedback key-feedback--error">
                <AlertCircle size={16} />
                <span>Invalid API key or network error. Please verify your key.</span>
              </div>
            )}

            <div className="api-key-help-row">
              <span>Need a key? It's 100% free with generous daily quotas:</span>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                className="api-key-link"
              >
                Get Free API Key on Google AI Studio <ExternalLink size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* Section 2: Teacher Persona */}
        <section className="settings-section">
          <div className="section-title-row">
            <span className="section-step-num">2</span>
            <div>
              <h3>Choose Your Teacher Persona</h3>
              <p>Select whether you want a female or male teacher persona</p>
            </div>
          </div>

          <div className="persona-grid">
            {/* Female Teacher: Miss Sparkle */}
            <div
              className={`persona-card ${teacherGender === 'female' ? 'persona-card--selected' : ''}`}
              onClick={() => handleGenderSelect('female')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleGenderSelect('female')}
            >
              <div className="persona-card-header">
                <div className="persona-avatar persona-avatar--female">
                  <span>👩‍🏫</span>
                </div>
                <div className="persona-meta">
                  <span className="persona-title">Miss Sparkle</span>
                  <span className="persona-badge persona-badge--female">Female Teacher</span>
                </div>
                <div className="selection-indicator">
                  {teacherGender === 'female' && <CheckCircle size={22} className="check-icon" />}
                </div>
              </div>
              <p className="persona-desc">
                Warm, nurturing, and cheerful! Miss Sparkle speaks with encouragement, uses gentle words, and celebrates every little discovery.
              </p>
              <div className="persona-tags">
                <span className="persona-tag">🌟 She / Her</span>
                <span className="persona-tag">🎤 Default Voice: Aoede</span>
              </div>
            </div>

            {/* Male Teacher: Mr. Oliver */}
            <div
              className={`persona-card ${teacherGender === 'male' ? 'persona-card--selected' : ''}`}
              onClick={() => handleGenderSelect('male')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleGenderSelect('male')}
            >
              <div className="persona-card-header">
                <div className="persona-avatar persona-avatar--male">
                  <span>👨‍🏫</span>
                </div>
                <div className="persona-meta">
                  <span className="persona-title">Mr. Oliver</span>
                  <span className="persona-badge persona-badge--male">Male Teacher</span>
                </div>
                <div className="selection-indicator">
                  {teacherGender === 'male' && <CheckCircle size={22} className="check-icon" />}
                </div>
              </div>
              <p className="persona-desc">
                Energetic, enthusiastic, and adventurous! Mr. Oliver makes learning feel like an exciting quest and inspires students to explore.
              </p>
              <div className="persona-tags">
                <span className="persona-tag">🚀 He / Him</span>
                <span className="persona-tag">🎤 Default Voice: Puck</span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Learning Level */}
        <section className="settings-section">
          <div className="section-title-row">
            <span className="section-step-num">3</span>
            <div>
              <h3>Select Learning Level</h3>
              <p>Tailors the explanation depth, vocabulary, and topics</p>
            </div>
          </div>

          <div className="grade-grid">
            <div
              className={`grade-card ${gradeLevel === 'kindergarten' ? 'grade-card--selected' : ''}`}
              onClick={() => handleGradeSelect('kindergarten')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleGradeSelect('kindergarten')}
            >
              <div className="grade-card-top">
                <div className="grade-icon-wrap grade-icon-wrap--k">
                  <Sparkles size={24} />
                </div>
                <div className="grade-title-box">
                  <h4>Kindergarten</h4>
                  <span className="grade-age">Ages 4 – 6</span>
                </div>
                {gradeLevel === 'kindergarten' && <CheckCircle size={20} className="check-icon" />}
              </div>
              <p className="grade-desc">
                Playful, simple words, ABCs, phonics, counting 1 to 20, animal sounds, colors, shapes, and cheerful nursery rhymes.
              </p>
            </div>

            <div
              className={`grade-card ${gradeLevel === 'primary' ? 'grade-card--selected' : ''}`}
              onClick={() => handleGradeSelect('primary')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleGradeSelect('primary')}
            >
              <div className="grade-card-top">
                <div className="grade-icon-wrap grade-icon-wrap--primary">
                  <GraduationCap size={24} />
                </div>
                <div className="grade-title-box">
                  <h4>Primary School</h4>
                  <span className="grade-age">Ages 6 – 10</span>
                </div>
                {gradeLevel === 'primary' && <CheckCircle size={20} className="check-icon" />}
              </div>
              <p className="grade-desc">
                Clear conceptual explanations, curious science, nature, early math, reading, and captivating educational stories.
              </p>
            </div>
          </div>
        </section>

        {/* Section 4: Audio Voice */}
        <section className="settings-section">
          <div className="section-title-row">
            <span className="section-step-num">4</span>
            <div>
              <h3>Teacher Voice Persona</h3>
              <p>Choose the audio voice for live voice calls with your teacher</p>
            </div>
          </div>

          <div className="voice-selector-box">
            <div className="voice-selector-row">
              <Volume2 size={20} className="voice-icon" />
              <label htmlFor="voice-select" className="voice-label">
                Voice for {teacherGender === 'female' ? 'Miss Sparkle' : 'Mr. Oliver'}:
              </label>
              <select
                id="voice-select"
                className="voice-select-input"
                value={voiceName}
                onChange={(e) => handleVoiceSelect(e.target.value)}
              >
                {teacherGender === 'female' ? (
                  <>
                    <option value="Aoede">Aoede (Cheerful & Bright Female - Recommended)</option>
                    <option value="Kore">Kore (Calm & Gentle Female)</option>
                  </>
                ) : (
                  <>
                    <option value="Puck">Puck (Friendly & Playful Male - Recommended)</option>
                    <option value="Fenrir">Fenrir (Warm & Clear Male)</option>
                  </>
                )}
              </select>
            </div>
            <p className="voice-hint">
              {teacherGender === 'female'
                ? 'Miss Sparkle speaks with gentle, feminine warmth.'
                : 'Mr. Oliver speaks with friendly, masculine enthusiasm.'}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
