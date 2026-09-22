import React from 'react';
import { Trophy, Target, BarChart3, ArrowRight, RotateCcw } from 'lucide-react';
import type { AssessmentSession, SpeechAct } from '../types/api';
import { getCompletedSlotCount } from '../lib/assessment-session';

type SessionSummaryCardProps = {
  session: AssessmentSession;
  onStartNewSession?: () => void;
  onViewDetails?: () => void;
};

const ACT_META: Record<SpeechAct, { label: string; accent: string; icon: string }> = {
  request: { label: 'Request', accent: '#059669', icon: '📋' },
  refusal: { label: 'Refusal', accent: '#d97706', icon: '🛡️' },
  apology: { label: 'Apology', accent: '#e11d48', icon: '🤝' },
};

function deriveOverallRating(avgScore: number): { label: string; color: string; emoji: string } {
  if (avgScore >= 8.5) return { label: 'Excellent', color: '#059669', emoji: '🌟' };
  if (avgScore >= 7) return { label: 'Good', color: '#0284c7', emoji: '👍' };
  if (avgScore >= 5) return { label: 'Fair', color: '#d97706', emoji: '📈' };
  return { label: 'Developing', color: '#dc2626', emoji: '🌱' };
}

export const SessionSummaryCard: React.FC<SessionSummaryCardProps> = ({
  session,
  onStartNewSession,
  onViewDetails,
}) => {
  const completed = getCompletedSlotCount(session);
  const avgScore = session.averageScore || 0;
  const totalScore = session.totalScore || 0;
  const rating = deriveOverallRating(avgScore);
  const isPartial = session.status === 'abandoned';

  const actScores: Array<{
    act: SpeechAct;
    avgScore: number;
  }> = [
    { act: 'request', avgScore: session.requestAvgScore || 0 },
    { act: 'refusal', avgScore: session.refusalAvgScore || 0 },
    { act: 'apology', avgScore: session.apologyAvgScore || 0 },
  ];

  // Identify strongest and weakest act
  const sorted = [...actScores].sort((a, b) => b.avgScore - a.avgScore);
  const strongest = sorted[0];
  const weakest = sorted[sorted.length - 1];

  return (
    <div className="session-summary-card">
      <div className="session-summary-header">
        <div className="session-summary-trophy-wrap">
          <Trophy size={28} strokeWidth={1.5} />
        </div>
        <div className="session-summary-title-area">
          <h2 className="session-summary-title">
            {isPartial ? 'Session Incomplete' : 'Assessment Session Complete!'}
          </h2>
          <p className="session-summary-subtitle">
            Session #{session.sessionNumber} · {completed}/{session.slots.length} scenarios completed
          </p>
        </div>
      </div>

      {/* Overall score badge */}
      <div className="session-summary-score-banner" style={{ borderColor: rating.color }}>
        <div className="session-summary-score-value">
          <span className="session-summary-score-num">{avgScore.toFixed(1)}</span>
          <span className="session-summary-score-max">/10</span>
        </div>
        <div className="session-summary-rating" style={{ color: rating.color }}>
          {rating.emoji} {rating.label}
        </div>
        <div className="session-summary-total">
          Total: {totalScore}/{session.maxPossibleScore}
        </div>
      </div>

      {/* Per-act breakdown */}
      <div className="session-summary-breakdown">
        <h3 className="session-summary-section-title">
          <BarChart3 size={16} /> Score Breakdown
        </h3>
        <div className="session-summary-act-grid">
          {actScores.map(({ act, avgScore: actAvg }) => {
            const meta = ACT_META[act];
            const barWidth = Math.max(5, (actAvg / 10) * 100);
            return (
              <div key={act} className="session-summary-act-row">
                <div className="session-summary-act-label">
                  <span className="session-summary-act-icon">{meta.icon}</span>
                  <span>{meta.label}</span>
                </div>
                <div className="session-summary-act-bar-track">
                  <div
                    className="session-summary-act-bar-fill"
                    style={{ width: `${barWidth}%`, background: meta.accent }}
                  />
                </div>
                <span className="session-summary-act-score" style={{ color: meta.accent }}>
                  {actAvg.toFixed(1)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Insights */}
      <div className="session-summary-insights">
        <h3 className="session-summary-section-title">
          <Target size={16} /> Key Insights
        </h3>
        <ul className="session-summary-insights-list">
          {strongest && strongest.avgScore > 0 && (
            <li className="insight-positive">
              <strong>Strongest area:</strong> {ACT_META[strongest.act].label} speech acts
              (avg {strongest.avgScore.toFixed(1)}/10)
            </li>
          )}
          {weakest && weakest.avgScore > 0 && weakest.act !== strongest?.act && (
            <li className="insight-growth">
              <strong>Growth area:</strong> {ACT_META[weakest.act].label} speech acts
              (avg {weakest.avgScore.toFixed(1)}/10)
            </li>
          )}
          <li className="insight-neutral">
            Practice the {ACT_META[weakest?.act || 'request'].label.toLowerCase()} scenarios
            in Learning Mode to improve.
          </li>
        </ul>
      </div>

      {/* Actions */}
      <div className="session-summary-actions">
        {onStartNewSession && (
          <button
            type="button"
            className="session-summary-btn session-summary-btn--primary"
            onClick={onStartNewSession}
          >
            <RotateCcw size={15} />
            Start New Session
          </button>
        )}
        {onViewDetails && (
          <button
            type="button"
            className="session-summary-btn session-summary-btn--secondary"
            onClick={onViewDetails}
          >
            View Details
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  );
};
