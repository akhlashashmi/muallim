import React from 'react';
import type { HealthResponse, TeacherGender, GradeLevel } from '../types/api';
import { TeacherMascot } from './TeacherMascot';

type HeaderProps = {
  health: HealthResponse | null;
  teacherName: string;
  teacherGender: TeacherGender;
  gradeLevel?: GradeLevel;
  isCallActive?: boolean;
};

export const Header: React.FC<HeaderProps> = ({
  health,
  teacherName,
  teacherGender,
  gradeLevel = 'kindergarten',
  isCallActive = false,
}) => {
  const isReady = Boolean(health?.gemini_configured);
  const gradeLabel = gradeLevel === 'primary' ? 'Primary School' : 'Kindergarten';

  return (
    <header className="top-header" aria-label="Classroom Header">
      {/* Mobile-Only Header Brand Lockup */}
      <div className="mobile-header-brand">
        <div className="mobile-header-avatar">
          <TeacherMascot size={34} mood={isCallActive ? 'talking' : 'happy'} />
        </div>
        <div className="mobile-header-info">
          <span className="mobile-header-name">{teacherName}</span>
          <span className="mobile-header-grade">{gradeLabel}</span>
        </div>
      </div>

      {/* Desktop Greeting Lockup */}
      <div className="top-greeting-lockup">
        <h2 className="top-greeting-title">
          Good day! {teacherName} is here! 🌟
        </h2>
        <span className="top-greeting-subtitle">
          Kindergarten &amp; Primary School Teacher
        </span>
      </div>

      {/* Status Badges */}
      <div className="top-actions">
        {isCallActive ? (
          <div className="status-badge status-badge--call">
            <span className="status-badge-dot status-badge-dot--pulse" />
            <span className="status-badge-text desktop-only">In Live Call with {teacherName}</span>
            <span className="status-badge-text mobile-only">Live Call</span>
          </div>
        ) : (
          <div className={`status-badge ${isReady ? 'status-badge--ready' : 'status-badge--connecting'}`}>
            <span className="status-badge-dot" />
            <span className="status-badge-text desktop-only">
              {isReady ? 'Ready to teach' : 'Connecting to teacher...'}
            </span>
            <span className="status-badge-text mobile-only">
              {isReady ? 'Online' : 'Connecting...'}
            </span>
          </div>
        )}
      </div>
    </header>
  );
};
