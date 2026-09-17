import React from 'react';
import { Sparkles, PhoneCall } from 'lucide-react';
import type { HealthResponse, TeacherGender } from '../types/api';

type HeaderProps = {
  health: HealthResponse | null;
  teacherName: string;
  teacherGender: TeacherGender;
  isCallActive?: boolean;
};

export const Header: React.FC<HeaderProps> = ({
  health,
  teacherName,
  teacherGender,
  isCallActive = false,
}) => {
  const isReady = Boolean(health?.gemini_configured);

  return (
    <header className="top-header" aria-label="Classroom Header">
      <div className="top-greeting-lockup">
        <h2 className="top-greeting-title">
          Good day! {teacherName} is here! 🌟
        </h2>
        <span className="top-greeting-subtitle">
          Kindergarten &amp; Primary School Teacher
        </span>
      </div>

      <div className="top-actions">
        {isCallActive ? (
          <div className="status-badge status-badge--call">
            <span className="status-badge-dot status-badge-dot--pulse" />
            <span className="status-badge-text">In Live Call with {teacherName}</span>
          </div>
        ) : (
          <div className={`status-badge ${isReady ? 'status-badge--ready' : 'status-badge--connecting'}`}>
            <span className="status-badge-dot" />
            <span className="status-badge-text">
              {isReady ? 'Ready to teach' : 'Connecting to teacher...'}
            </span>
          </div>
        )}
      </div>
    </header>
  );
};
