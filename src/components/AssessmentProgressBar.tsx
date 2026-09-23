import React from 'react';
import type { AssessmentSession } from '../types/api';
import { getSessionProgress } from '../lib/assessment-session';

type AssessmentProgressBarProps = {
  session: AssessmentSession;
  onSelectSlot?: (slotIndex: number) => void;
};

const ACT_DOT_COLORS: Record<string, { dot: string; glow: string; name: string }> = {
  request: { dot: '#10b981', glow: 'rgba(16, 185, 129, 0.35)', name: 'Request' },
  refusal: { dot: '#f59e0b', glow: 'rgba(245, 158, 11, 0.35)', name: 'Refusal' },
  apology: { dot: '#f43f5e', glow: 'rgba(244, 63, 94, 0.35)', name: 'Apology' },
};

export const AssessmentProgressBar: React.FC<AssessmentProgressBarProps> = ({ session, onSelectSlot }) => {
  const progress = getSessionProgress(session);

  if (progress.isComplete) {
    return (
      <div className="assessment-chip-card" role="status" aria-label="Assessment Complete">
        <span className="assessment-chip-check">✓</span>
        <span className="assessment-chip-title">Assessment Completed</span>
        <span className="assessment-chip-bullet">·</span>
        <span className="assessment-chip-complete-score">15 / 15 (100%)</span>
      </div>
    );
  }

  return (
    <div
      className="assessment-chip-card"
      role="region"
      aria-label={`Assessment progress: Scenario ${progress.completed + 1} of ${progress.total}`}
    >
      {/* 1. Scenario Counter */}
      <div className="assessment-chip-counter">
        <span className="assessment-chip-counter-label">Scenario</span>
        <span className="assessment-chip-counter-numbers">
          <strong>{progress.completed + 1}</strong>
          <span className="assessment-chip-counter-total">/{progress.total}</span>
        </span>
      </div>

      <span className="assessment-chip-divider" />

      {/* 2. Dotted Bar (Each dot represents one of the 15 scenarios, click to jump) */}
      <div
        className="assessment-chip-dots-track"
        role="group"
        aria-label="Scenario navigation dots"
      >
        {session.slots.map((slot, idx) => {
          const isCompleted = slot.status === 'completed';
          const isActive = slot.status === 'active';
          const isClickable = isCompleted || isActive;
          const actColor = ACT_DOT_COLORS[slot.speechAct] || ACT_DOT_COLORS.request;
          const slotNum = idx + 1;

          return (
            <button
              key={slot.slotIndex ?? idx}
              type="button"
              disabled={!isClickable}
              onClick={() => {
                if (isClickable && onSelectSlot) {
                  onSelectSlot(slot.slotIndex ?? idx);
                }
              }}
              className={`assessment-dot ${isCompleted ? 'dot--completed' : ''} ${isActive ? 'dot--active' : 'dot--pending'} ${isClickable ? 'dot--clickable' : ''}`}
              style={{
                backgroundColor: isCompleted
                  ? actColor.dot
                  : isActive
                    ? actColor.dot
                    : undefined,
                boxShadow: isActive ? `0 0 0 3px ${actColor.glow}` : undefined,
              }}
              title={`Scenario ${slotNum} (${actColor.name}) — ${
                isCompleted
                  ? `Completed (Score: ${slot.evaluation?.overallScore ?? '—'}/10) · Click to view`
                  : isActive
                    ? 'Current scenario · Click to view'
                    : 'Pending (Not yet reached)'
              }`}
              aria-label={`Scroll to Scenario ${slotNum}`}
            />
          );
        })}
      </div>

      <span className="assessment-chip-divider" />

      {/* 3. Progress Percentage */}
      <span className="assessment-chip-percent">{progress.percentage}%</span>
    </div>
  );
};
