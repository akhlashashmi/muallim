import React, { useState } from 'react';
import { Sparkles, User, ArrowRight, Loader2 } from 'lucide-react';
import { studentLogin } from '../lib/student-identity';
import type { StudentProfile } from '../types/api';

type LoginScreenProps = {
  onLoginSuccess: (profile: StudentProfile) => void;
};

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = username.trim();

    if (!cleanUsername) {
      setError('Please enter your username to continue.');
      return;
    }

    setError(null);
    setIsLoading(true);
    setTimeout(() => {
      const profile = studentLogin(cleanUsername, undefined, cleanUsername);
      setIsLoading(false);
      onLoginSuccess(profile);
    }, 180);
  };

  return (
    <div className="welcome-screen-container">
      <div className="welcome-screen-ambient" />

      <div className="welcome-card-wrapper">
        {/* Brand Emblem & Header */}
        <div className="welcome-brand-header">
          <div className="welcome-icon-pod">
            <Sparkles size={24} className="welcome-icon" />
          </div>

          <h1 className="welcome-title">Speak &amp; Learn</h1>
          <p className="welcome-subtitle">AI Pragmatics Learning Workspace</p>
        </div>

        {/* Username Entry Form */}
        <div className="welcome-form-card">
          <form onSubmit={handleSubmit} className="welcome-form">
            <div className="welcome-field-group">
              <label className="welcome-field-label" htmlFor="student-username-input">
                Username
              </label>
              <div className="welcome-input-wrap">
                <User size={18} className="welcome-input-icon" />
                <input
                  id="student-username-input"
                  type="text"
                  className="welcome-input"
                  placeholder="Enter your name or ID"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError(null);
                  }}
                  autoFocus
                  autoComplete="username"
                  required
                />
              </div>
              {error && <p className="welcome-field-error">{error}</p>}
            </div>

            <button type="submit" className="welcome-submit-btn" disabled={isLoading || !username.trim()}>
              <span>{isLoading ? 'Opening Workspace…' : 'Continue'}</span>
              {isLoading ? <Loader2 size={16} className="spin" /> : <ArrowRight size={16} />}
            </button>
          </form>

          <div className="welcome-card-note">
            Your conversations and learning progress are automatically organized by this username.
          </div>
        </div>
      </div>
    </div>
  );
};
