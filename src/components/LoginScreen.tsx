import React, { useState } from 'react';
import { MessageSquare, User, Lock, ArrowRight, Sparkles } from 'lucide-react';
import { studentLogin } from '../lib/student-identity';
import type { StudentProfile } from '../types/api';

type LoginScreenProps = {
  onLoginSuccess: (profile: StudentProfile) => void;
};

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [studentId, setStudentId] = useState('001');
  const [password, setPassword] = useState('••••••••');
  const [name, setName] = useState('Ayesha Student');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setTimeout(() => {
      const profile = studentLogin(studentId || '001', password, name);
      setIsLoading(false);
      onLoginSuccess(profile);
    }, 300);
  };

  return (
    <div className="login-page-container">
      {/* Background ambient glow */}
      <div className="login-bg-glow" />

      {/* Center Lockup */}
      <div className="login-card-wrapper">
        {/* Brand Header */}
        <div className="login-brand-header">
          <div className="login-brand-icon-pod">
            <div className="login-brand-icon-inner">
              <MessageSquare size={32} className="login-speech-icon" />
              <Sparkles size={14} className="login-sparkle-dot" />
            </div>
          </div>

          <h1 className="login-brand-title">Speak &amp; Learn</h1>
          <p className="login-brand-subtitle">AI-Powered English Pragmatics</p>
          <p className="login-brand-desc">
            Master the speech acts of Request, Refusal, and Apology through interactive AI conversations.
          </p>
        </div>

        {/* Form Card */}
        <div className="login-form-card">
          <h2 className="login-form-title">Student Login</h2>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="login-field-group">
              <label className="login-field-label" htmlFor="student-id-input">
                Student ID
              </label>
              <div className="login-input-wrap">
                <User size={17} className="login-input-icon" />
                <input
                  id="student-id-input"
                  type="text"
                  className="login-input"
                  placeholder="Enter Student ID (e.g. 001 to 020)"
                  value={studentId}
                  onChange={(e) => {
                    setStudentId(e.target.value);
                    if (e.target.value !== '001') {
                      setName(`Student ${e.target.value}`);
                    } else {
                      setName('Ayesha Student');
                    }
                  }}
                  required
                />
              </div>
            </div>

            <div className="login-field-group">
              <label className="login-field-label" htmlFor="student-pass-input">
                Password
              </label>
              <div className="login-input-wrap">
                <Lock size={17} className="login-input-icon" />
                <input
                  id="student-pass-input"
                  type="password"
                  className="login-input"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="login-submit-btn" disabled={isLoading}>
              <span>{isLoading ? 'Signing In...' : 'Sign In'}</span>
              {!isLoading && <ArrowRight size={17} />}
              {isLoading && <Loader size={17} />}
            </button>
          </form>

          <div className="login-card-footer">
            <span>Better Communication • Brighter Future</span>
          </div>
        </div>

        {/* Decorative silhouette */}
        <div className="login-silhouette-accent" aria-hidden="true">
          <svg viewBox="0 0 800 120" preserveAspectRatio="none" className="login-skyline-svg">
            <path
              d="M0,120 L0,85 L40,85 L40,55 L70,55 L70,85 L120,85 L140,40 L160,85 L220,85 L220,60 L240,60 L240,25 L250,25 L250,60 L280,60 L300,85 L380,85 L390,45 L410,20 L430,45 L440,85 L520,85 L520,65 L560,65 L560,85 L620,85 L640,40 L660,85 L720,85 L720,55 L750,55 L750,85 L800,85 L800,120 Z"
              fill="rgba(255, 255, 255, 0.03)"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};

// Simple loader component for the button
const Loader: React.FC<{ size: number }> = ({ size }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="spinning"
  >
    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
  </svg>
);
