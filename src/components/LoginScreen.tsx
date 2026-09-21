import React, { useState } from 'react';
import {
  Sparkles,
  User,
  Mail,
  ShieldCheck,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import {
  studentLogin,
  hashEmailToParticipantId,
  hashEmailSync,
  getSavedStudentProfile,
} from '../lib/student-identity';
import type { StudentProfile } from '../types/api';

type LoginScreenProps = {
  onLoginSuccess: (profile: StudentProfile) => void;
};

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [name, setName] = useState(() => {
    try {
      const saved = getSavedStudentProfile();
      return saved.name && saved.name !== 'Student' ? saved.name : '';
    } catch {
      return '';
    }
  });
  const [email, setEmail] = useState(() => {
    try {
      const saved = getSavedStudentProfile();
      return saved.email && !saved.email.endsWith('@student.edu') ? saved.email : '';
    } catch {
      return '';
    }
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setError('Please enter your name or student username.');
      return;
    }

    if (!cleanEmail) {
      setError('Please enter your college email address.');
      return;
    }

    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setError('Please enter a valid email address (e.g., student@college.edu.pk).');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const participantId = await hashEmailToParticipantId(cleanEmail);
      setTimeout(() => {
        const profile = studentLogin(cleanName, cleanEmail, participantId);
        setIsLoading(false);
        onLoginSuccess(profile);
      }, 200);
    } catch {
      const fallbackId = hashEmailSync(cleanEmail);
      const profile = studentLogin(cleanName, cleanEmail, fallbackId);
      setIsLoading(false);
      onLoginSuccess(profile);
    }
  };

  return (
    <div className="login-page-root">
      <div className="login-ambient-glow" />

      <div className="login-container login-container--compact">
        {/* Left Column: Clean Project Introduction & Speech Acts */}
        <div className="login-overview-panel login-overview-panel--compact">
          <div className="login-header-clean">
            <div className="login-brand-line">
              <div className="login-brand-pod">
                <Sparkles size={18} className="login-brand-icon" />
              </div>
              <span className="login-brand-name">AI-Muallim</span>
            </div>

            <h1 className="login-hero-heading">
              Master English Speech Acts
            </h1>
            <p className="login-hero-lead">
              An adaptive AI learning platform for Pakistani college students to practice 
              polite and contextually appropriate spoken and written English.
            </p>
          </div>

          {/* Three Core Speech Acts (Concise Rows) */}
          <div className="login-acts-compact-list">
            <div className="login-act-row">
              <span className="login-act-tag login-act-tag--request">Request</span>
              <span className="login-act-summary">Polite favors, academic inquiries &amp; deadline extensions</span>
            </div>
            <div className="login-act-row">
              <span className="login-act-tag login-act-tag--refusal">Refusal</span>
              <span className="login-act-summary">Respectfully declining requests while preserving social face</span>
            </div>
            <div className="login-act-row">
              <span className="login-act-tag login-act-tag--apology">Apology</span>
              <span className="login-act-summary">Acknowledging errors, repairing misunderstandings &amp; offering amends</span>
            </div>
          </div>

          {/* Privacy Note (Compact One-Line Strip) */}
          <div className="login-privacy-inline">
            <ShieldCheck size={16} className="login-privacy-inline-icon" />
            <span>
              <strong>Privacy-Preserving Protocol:</strong> Student interactions are anonymously de-identified for research analysis.
            </span>
          </div>
        </div>

        {/* Right Column: Student Identification Form */}
        <div className="login-form-panel">
          <div className="login-form-card login-form-card--compact">
            <div className="login-form-header">
              <h2 className="login-form-title">Student Sign In</h2>
              <p className="login-form-subtext">
                Enter your details to open your adaptive practice workspace.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="login-form-body">
              <div className="login-field-group">
                <label className="login-field-label" htmlFor="student-name-input">
                  Name / Username
                </label>
                <div className="login-input-wrap">
                  <User size={16} className="login-input-icon" />
                  <input
                    id="student-name-input"
                    type="text"
                    className="login-input"
                    placeholder="e.g., Fatima Zahra or Bilal Ahmed"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    autoFocus
                    autoComplete="name"
                    required
                  />
                </div>
              </div>

              <div className="login-field-group">
                <label className="login-field-label" htmlFor="student-email-input">
                  College / Institutional Email
                </label>
                <div className="login-input-wrap">
                  <Mail size={16} className="login-input-icon" />
                  <input
                    id="student-email-input"
                    type="email"
                    className="login-input"
                    placeholder="e.g., student@college.edu.pk"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="login-error-alert" role="alert">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="login-submit-btn"
                disabled={isLoading || !name.trim() || !email.trim()}
              >
                <span>{isLoading ? 'Opening Workspace…' : 'Continue to Workspace'}</span>
                {isLoading ? <Loader2 size={15} className="spin" /> : <ArrowRight size={15} />}
              </button>
            </form>

            <div className="login-footer-strip">
              <div className="login-footer-dot" />
              <span>College Cohort • Spoken &amp; Written Practice • Dr. Sarah &amp; Dr. David</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
