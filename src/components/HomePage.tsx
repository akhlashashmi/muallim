import React from 'react';
import { BookOpen, ClipboardCheck, ArrowRight, MessageSquare, ShieldAlert, HeartHandshake } from 'lucide-react';
import type { SpeechAct, StudentProfile } from '../types/api';

type HomePageProps = {
  studentProfile: StudentProfile;
  onSelectMode: (mode: 'learning' | 'assessment', speechAct?: SpeechAct) => void;
};

export const HomePage: React.FC<HomePageProps> = ({ studentProfile, onSelectMode }) => {
  const firstName = studentProfile.name.split(' ')[0] || 'Student';

  return (
    <div className="home-page-container">
      {/* Welcome Greeting Lockup */}
      <section className="home-welcome-section">
        <h1 className="home-welcome-title">
          Hello, {firstName}! <span className="wave-emoji" aria-hidden="true">👋</span>
        </h1>
        <p className="home-welcome-subtitle">
          Choose a mode to continue your learning journey.
        </p>
      </section>

      {/* Main Mode Dual Cards */}
      <section className="home-modes-grid" aria-label="Learning Modes">
        {/* Card 1: Learning Mode */}
        <div
          className="mode-card mode-card--learning"
          onClick={() => onSelectMode('learning')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onSelectMode('learning')}
        >
          <div className="mode-card-icon-pod mode-card-icon-pod--blue">
            <BookOpen size={28} className="mode-icon-blue" />
          </div>

          <div className="mode-card-body">
            <h2 className="mode-card-title">Learning Mode</h2>
            <p className="mode-card-desc">
              Explore the three speech acts through real-life examples, explanations and interactive practice.
            </p>
          </div>

          <button
            type="button"
            className="mode-card-arrow-btn mode-card-arrow-btn--blue"
            aria-label="Enter Learning Mode"
          >
            <ArrowRight size={20} />
          </button>
        </div>

        {/* Card 2: Assessment Mode */}
        <div
          className="mode-card mode-card--assessment"
          onClick={() => onSelectMode('assessment')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onSelectMode('assessment')}
        >
          <div className="mode-card-icon-pod mode-card-icon-pod--purple">
            <ClipboardCheck size={28} className="mode-icon-purple" />
          </div>

          <div className="mode-card-body">
            <h2 className="mode-card-title">Assessment Mode</h2>
            <p className="mode-card-desc">
              Test your understanding with real scenarios. Get instant feedback and improve your skills.
            </p>
          </div>

          <button
            type="button"
            className="mode-card-arrow-btn mode-card-arrow-btn--purple"
            aria-label="Enter Assessment Mode"
          >
            <ArrowRight size={20} />
          </button>
        </div>
      </section>

      {/* The 3 Speech Acts Showcase */}
      <section className="home-speech-acts-section" aria-label="The 3 Speech Acts We Teach">
        <h3 className="speech-acts-section-title">The 3 Speech Acts We Teach</h3>

        <div className="speech-acts-cards-row">
          {/* Act 1: Request */}
          <div
            className="act-mini-card act-mini-card--request"
            onClick={() => onSelectMode('learning', 'request')}
            role="button"
            tabIndex={0}
          >
            <div className="act-mini-icon-pod act-mini-icon-pod--request">
              <MessageSquare size={20} />
            </div>
            <div className="act-mini-info">
              <span className="act-mini-title">Request</span>
              <span className="act-mini-desc">Ask for something politely</span>
            </div>
          </div>

          {/* Act 2: Refusal */}
          <div
            className="act-mini-card act-mini-card--refusal"
            onClick={() => onSelectMode('learning', 'refusal')}
            role="button"
            tabIndex={0}
          >
            <div className="act-mini-icon-pod act-mini-icon-pod--refusal">
              <ShieldAlert size={20} />
            </div>
            <div className="act-mini-info">
              <span className="act-mini-title">Refusal</span>
              <span className="act-mini-desc">Politely say no</span>
            </div>
          </div>

          {/* Act 3: Apology */}
          <div
            className="act-mini-card act-mini-card--apology"
            onClick={() => onSelectMode('learning', 'apology')}
            role="button"
            tabIndex={0}
          >
            <div className="act-mini-icon-pod act-mini-icon-pod--apology">
              <HeartHandshake size={20} />
            </div>
            <div className="act-mini-info">
              <span className="act-mini-title">Apology</span>
              <span className="act-mini-desc">Express regret</span>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Inspiration Tagline */}
      <footer className="home-footer-quote">
        <span>&ldquo;Better English. Better conversations.&rdquo;</span>
      </footer>
    </div>
  );
};
