import React from 'react';
import type { AssessmentSession } from '../types/api';
import { getSessionProgress } from '../lib/assessment-session';

type AssessmentProgressBarProps = {
  session: AssessmentSession;
};

const ACT_COLORS: Record<string, { accent: string; soft: string; label: string }> = {
  request: { accent: '#059669', soft: '#ecfdf5', label: 'Request' },
  refusal: { accent: '#d97706', soft: '#fffbeb', label: 'Refusal' },
  apology: { accent: '#e11d48', soft: '#fef2f2', label: 'Apology' },
};

export const AssessmentProgressBar: React.FC<AssessmentProgressBarProps> = ({ session }) => {
  const progress = getSessionProgress(session);

  return (
    <div className="assessment-progress-bar assessment-progress-bar--compact">
      <div className="assessment-progress-info">
        <div className="assessment-progress-label">
          {progress.isComplete ? (
            <span className="assessment-progress-complete-badge">✓ Session Complete</span>
          ) : (
            <>
              <span className="progress-step-text">
                Scenario <strong>{progress.completed + 1}</strong> of <strong>{progress.total}</strong>
              </span>
              <span className="assessment-progress-separator">·</span>
              <span
                className="assessment-progress-act-badge"
                style={{
                  background: ACT_COLORS[progress.currentAct || 'request']?.soft,
                  color: ACT_COLORS[progress.currentAct || 'request']?.accent,
                }}
              >
                {progress.currentActLabel} ({progress.currentScenarioInAct}/5)
              </span>
            </>
          )}
        </div>
        <span className="assessment-progress-pct">{progress.percentage}%</span>
      </div>

      {/* Sleek Segmented Track */}
      <div
        className="assessment-progress-track"
        role="progressbar"
        aria-valuenow={progress.completed}
        aria-valuemin={0}
        aria-valuemax={progress.total}
      >
        {session.slots.map((slot, idx) => {
          const act = slot.speechAct;
          const color = ACT_COLORS[act] || ACT_COLORS.request;
          const isCompleted = slot.status === 'completed';
          const isActive = slot.status === 'active';

          return (
            <div
              key={slot.slotIndex}
              className={`assessment-progress-segment ${isCompleted ? 'segment--completed' : ''} ${isActive ? 'segment--active' : ''}`}
              style={{
                background: isCompleted
                  ? color.accent
                  : isActive
                    ? `${color.accent}55`
                    : undefined,
                borderColor: isActive ? color.accent : undefined,
              }}
              title={`${color.label} #${(idx % 5) + 1} — ${isCompleted ? 'Completed' : isActive ? 'Current' : 'Pending'}`}
            />
          );
        })}
      </div>
    </div>
  );
};
