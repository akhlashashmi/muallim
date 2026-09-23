import React, { useState } from 'react';
import {
  Bookmark,
  Target,
  Users,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  TrendingUp,
  Quote,
  Award,
  MapPin,
  Copy,
  Check,
  Plus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  ScenarioPayload,
  EvaluationPayload,
  SpeechAct,
  Rating,
} from '../types/api';

/* ── Helpers ── */

const ACT_META: Record<
  SpeechAct,
  { label: string; cls: string; accent: string; soft: string; border: string }
> = {
  request: {
    label: 'Request',
    cls: 'act-request',
    accent: '#059669',
    soft: '#ecfdf5',
    border: '#a7f3d0',
  },
  refusal: {
    label: 'Refusal',
    cls: 'act-refusal',
    accent: '#d97706',
    soft: '#fffbeb',
    border: '#fde68a',
  },
  apology: {
    label: 'Apology',
    cls: 'act-apology',
    accent: '#e11d48',
    soft: '#fef2f2',
    border: '#fecaca',
  },
};

const RATING_COLOR: Record<Rating, { color: string; bg: string; ring: string }> = {
  Excellent: { color: '#059669', bg: '#ecfdf5', ring: '#a7f3d0' },
  Good: { color: '#4f46e5', bg: '#eef2ff', ring: '#c7d2fe' },
  Fair: { color: '#d97706', bg: '#fffbeb', ring: '#fde68a' },
  Developing: { color: '#e11d48', bg: '#fef2f2', ring: '#fecaca' },
};

function cleanSettingLabel(context?: string): string | null {
  if (!context) return null;
  const trimmed = context.trim();
  // If it's a long sentence (>32 chars or >4 words), do not force into a small pill
  if (trimmed.length > 32 || trimmed.includes('.') || trimmed.includes(';') || trimmed.split(' ').length > 4) {
    return null;
  }
  return trimmed.replace(/\s*\([^)]*\)/g, '').trim() || null;
}

function getToneLabel(power?: string, imposition?: string): string {
  if (power === 'high') return 'Formal & Respectful';
  if (imposition === 'high') return 'Polite & Careful';
  return 'Friendly & Casual';
}

/* ── Scenario Card ── */

export const ScenarioCard: React.FC<{
  payload: ScenarioPayload;
  onSelectPrompt?: (q: string) => void;
  onInsertPhrase?: (phrase: string) => void;
  hideTeaching?: boolean;
}> = ({ payload, onSelectPrompt, onInsertPhrase, hideTeaching = false }) => {
  const { scenario, speechAct } = payload;
  const meta = ACT_META[speechAct];
  const [copied, setCopied] = useState(false);
  const [isGuidanceOpen, setIsGuidanceOpen] = useState(true);

  const handleCopy = () => {
    navigator.clipboard.writeText(
      `${scenario.title}\n\n${scenario.description}\n\nTask: ${scenario.promptQuestion}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const settingLabel = cleanSettingLabel(scenario.context);
  const toneLabel = getToneLabel(scenario.powerDistance, scenario.imposition);

  const hasConsiderations = Boolean(payload.keyConsiderations && payload.keyConsiderations.length > 0);
  const hasPhrases = Boolean(payload.usefulPhrases && payload.usefulPhrases.length > 0);
  const hasGuidance = !hideTeaching && (hasConsiderations || hasPhrases);

  const isContextSentence = Boolean(
    scenario.context &&
    !settingLabel &&
    scenario.context.length > 25 &&
    !scenario.description.toLowerCase().includes(scenario.context.slice(0, 20).toLowerCase())
  );

  return (
    <div className={`dyn-card scenario-card ${meta.cls}`}>
      {/* Top action row */}
      <div className="scenario-card-top">
        <div className="scenario-card-badges">
          <span
            className="dyn-badge dyn-badge--act"
            style={{ background: meta.soft, color: meta.accent, borderColor: meta.border }}
          >
            <Bookmark size={11} />
            <span>{meta.label}</span>
          </span>
          <span className="dyn-badge dyn-badge--mode">Practice Scenario</span>
        </div>

        <button
          type="button"
          className="scenario-copy-btn"
          onClick={handleCopy}
          title="Copy scenario details"
          aria-label="Copy scenario"
        >
          {copied ? (
            <>
              <Check size={12} className="text-success" />
              <span className="text-success">Copied</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Main scenario title */}
      <h3 className="scenario-title">
        {scenario.title && scenario.title.trim().toLowerCase() !== 'scenario'
          ? scenario.title
          : `${meta.label} Scenario`}
      </h3>

      {/* Contextual badges */}
      <div className="scenario-meta-row">
        {settingLabel && (
          <span className="meta-chip meta-chip--setting">
            <MapPin size={11} />
            <span>{settingLabel}</span>
          </span>
        )}
        {scenario.relationship && (
          <span className="meta-chip meta-chip--rel">
            <Users size={11} />
            <span>{scenario.relationship}</span>
          </span>
        )}
        {scenario.powerDistance && (
          <span className="meta-chip meta-chip--tone">
            <Target size={11} />
            <span>{toneLabel}</span>
          </span>
        )}
      </div>

      {/* Primary Hero: Scenario Narrative / Situation */}
      {scenario.description && scenario.description.trim() ? (
        <div className="scenario-narrative-card">
          <p className="scenario-narrative-text">{scenario.description}</p>
        </div>
      ) : null}

      {/* Natural prompt question — clean and integrated without stealing visual hierarchy */}
      {scenario.promptQuestion && scenario.promptQuestion.trim() ? (
        <div
          className="scenario-prompt-inline"
          onClick={() => onSelectPrompt?.(scenario.promptQuestion)}
          role="button"
          tabIndex={0}
          title="Click to focus input"
        >
          <span className="scenario-prompt-glyph">💬</span>
          <p className="scenario-prompt-question">{scenario.promptQuestion}</p>
        </div>
      ) : null}

      {/* Integrated Guidance section */}
      {hasGuidance && (
        <div className="scenario-guidance-wrapper">
          <div
            className="scenario-guidance-toggle"
            onClick={() => setIsGuidanceOpen(!isGuidanceOpen)}
            role="button"
            tabIndex={0}
          >
            <div className="guidance-toggle-label">
              <Lightbulb size={13} className="guidance-bulb-icon" />
              <span>Tutor Guidance & Useful Phrases</span>
            </div>
            <button
              type="button"
              className="guidance-chevron-btn"
              aria-label="Toggle guidance"
              onClick={(e) => {
                e.stopPropagation();
                setIsGuidanceOpen(!isGuidanceOpen);
              }}
            >
              {isGuidanceOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>

          {isGuidanceOpen && (
            <div className="scenario-guidance-content">
              {payload.teachingIntro &&
                payload.teachingIntro.length > 25 &&
                !payload.teachingIntro.toLowerCase().includes('read the situation') && (
                  <p className="guidance-intro-text">{payload.teachingIntro}</p>
                )}

              {hasConsiderations && (
                <div className="guidance-section">
                  <span className="guidance-section-label">
                    <Target size={11} /> Recommended Steps:
                  </span>
                  <ul className="guidance-list">
                    {payload.keyConsiderations!.map((c, i) => (
                      <li key={i}>
                        <span className="guidance-dot" style={{ background: meta.accent }} />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {hasPhrases && (
                <div className="guidance-section">
                  <span className="guidance-section-label">
                    <Quote size={11} /> Helpful Model Phrases{' '}
                    <span className="guidance-subtle-hint">(click to insert)</span>:
                  </span>
                  <div className="phrase-chips">
                    {payload.usefulPhrases!.map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        className="phrase-chip-btn"
                        onClick={() => onInsertPhrase?.(p)}
                        title="Click to insert phrase into response"
                      >
                        <span>{p}</span>
                        <Plus size={11} className="phrase-chip-add" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* ── Teaching Block (Standalone fallback) ── */

export const TeachingBlock: React.FC<{
  intro?: string;
  considerations?: string[];
  usefulPhrases?: string[];
  speechAct: SpeechAct;
  onInsertPhrase?: (phrase: string) => void;
}> = ({ intro, considerations, usefulPhrases, speechAct, onInsertPhrase }) => {
  const meta = ACT_META[speechAct];
  const hasConsiderations = Boolean(considerations && considerations.length > 0);
  const hasPhrases = Boolean(usefulPhrases && usefulPhrases.length > 0);

  // Clutter prevention: Never render an empty box
  if (!hasConsiderations && !hasPhrases) return null;

  return (
    <div className="dyn-card teaching-card">
      <div className="dyn-card-head">
        <div className="dyn-card-head-icon teaching-icon">
          <Lightbulb size={14} />
        </div>
        <span className="dyn-card-eyebrow teaching-eyebrow">Tutor Guidance</span>
        <span className="dyn-card-pill" style={{ background: meta.soft, color: meta.accent }}>
          {meta.label} Tips
        </span>
      </div>

      {intro && intro.length > 25 && !intro.toLowerCase().includes('read the situation') && (
        <p className="teaching-intro">{intro}</p>
      )}

      {hasConsiderations && (
        <div className="teaching-section">
          <span className="teaching-section-label">
            <Target size={11} /> Key steps to include
          </span>
          <ul className="teaching-list">
            {considerations!.map((c, i) => (
              <li key={i}>
                <span className="bullet-dot" style={{ background: meta.accent }} />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {hasPhrases && (
        <div className="teaching-section">
          <span className="teaching-section-label">
            <Quote size={11} /> Useful model phrases (click to use)
          </span>
          <div className="phrase-chips">
            {usefulPhrases!.map((p, i) => (
              <button
                key={i}
                type="button"
                className="phrase-chip-btn"
                onClick={() => onInsertPhrase?.(p)}
                title="Click to insert phrase into response"
              >
                <span>{p}</span>
                <Plus size={11} className="phrase-chip-add" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ── Score Ring ── */

const ScoreRing: React.FC<{ score: number; max: number; color: string; ring: string }> = ({
  score,
  max,
  color,
  ring,
}) => {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, score / max));
  const dash = circumference * progress;

  return (
    <div className="score-ring-wrap" aria-label={`Score ${score} out of ${max}`}>
      <svg viewBox="0 0 80 80" className="score-ring-svg">
        <circle cx="40" cy="40" r={radius} fill="none" stroke={ring} strokeWidth="6" />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          transform="rotate(-90 40 40)"
          style={{ transition: 'stroke-dasharray 0.8s cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="score-ring-inner">
        <span className="score-ring-number" style={{ color }}>
          {score}
        </span>
        <span className="score-ring-max">/ {max}</span>
      </div>
    </div>
  );
};

/* ── Evaluation Card ── */

export const EvaluationCard: React.FC<{
  payload: EvaluationPayload;
  studentResponse?: string;
  onUseModel?: (model: string) => void;
}> = ({ payload, studentResponse, onUseModel }) => {
  const tone = RATING_COLOR[payload.rating];
  const meta = ACT_META[payload.speechAct];
  const [copiedModel, setCopiedModel] = useState(false);

  const handleCopyModel = () => {
    navigator.clipboard.writeText(payload.modelResponse);
    setCopiedModel(true);
    setTimeout(() => setCopiedModel(false), 1800);
  };

  return (
    <div className={`dyn-card evaluation-card ${meta.cls}`}>
      {/* Header row */}
      <div className="eval-header">
        <div className="eval-header-left">
          <div className="dyn-card-head-icon" style={{ background: tone.bg, color: tone.color }}>
            <Award size={14} />
          </div>
          <div>
            <span className="eval-eyebrow">Pragmatic Evaluation</span>
            <span className="eval-act-label">{meta.label} Speech Act</span>
          </div>
        </div>
        <span className="eval-rating-pill" style={{ background: tone.bg, color: tone.color }}>
          {payload.rating}
        </span>
      </div>

      {/* Score row */}
      <div className="eval-score-row">
        <ScoreRing
          score={payload.overallScore}
          max={10}
          color={tone.color}
          ring={tone.ring}
        />
        <div className="eval-summary-wrap">
          <span className="eval-summary-label">Evaluator Impression</span>
          <p className="eval-summary">{payload.summary}</p>
        </div>
      </div>

      {/* Dimensions */}
      {payload.dimensions.length > 0 && (
        <div className="eval-block">
          <span className="eval-block-label">
            <TrendingUp size={12} /> Pragmatic breakdown
          </span>
          <div className="dimension-grid">
            {payload.dimensions.map((d, i) => {
              const pct = d.maxScore > 0 ? (d.score / d.maxScore) * 100 : 0;
              return (
                <div key={i} className="dimension-item">
                  <div className="dimension-head">
                    <span className="dimension-name">{d.name}</span>
                    <span className="dimension-score">
                      {d.score}
                      <span className="dimension-max">/{d.maxScore}</span>
                    </span>
                  </div>
                  <div className="dimension-bar">
                    <div
                      className="dimension-bar-fill"
                      style={{ width: `${pct}%`, background: tone.color }}
                    />
                  </div>
                  {d.comment && <p className="dimension-comment">{d.comment}</p>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Strengths + Improvements */}
      <div className="eval-two-col">
        {payload.strengths.length > 0 && (
          <div className="eval-block">
            <span className="eval-block-label eval-block-label--good">
              <CheckCircle2 size={12} /> Strengths
            </span>
            <ul className="eval-list">
              {payload.strengths.map((s, i) => (
                <li key={i} className="eval-list-item eval-list-item--good">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        )}

        {payload.improvements.length > 0 && (
          <div className="eval-block">
            <span className="eval-block-label eval-block-label--warn">
              <AlertTriangle size={12} /> Areas for refinement
            </span>
            <ul className="eval-list">
              {payload.improvements.map((s, i) => (
                <li key={i} className="eval-list-item eval-list-item--warn">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Missing elements */}
      {payload.missingElements.length > 0 && (
        <div className="eval-block">
          <span className="eval-block-label eval-block-label--muted">
            <AlertTriangle size={12} /> Missing pragmatic components
          </span>
          <div className="missing-chips">
            {payload.missingElements.map((m, i) => (
              <span key={i} className="missing-chip">
                {m}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Detected features */}
      {payload.detectedFeatures.length > 0 && (
        <div className="eval-block">
          <span className="eval-block-label eval-block-label--muted">
            <Sparkles size={12} /> Detected pragmatic markers
          </span>
          <div className="detected-chips">
            {payload.detectedFeatures.map((f, i) => (
              <span key={i} className="detected-chip">
                {f}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Comparison: student's answer vs model */}
      <div className="eval-block">
        <span className="eval-block-label">
          <Quote size={12} /> Response comparison
        </span>
        <div className="compare-grid">
          {studentResponse && (
            <div className="compare-card compare-card--student">
              <span className="compare-tag">You submitted</span>
              <p className="compare-text">&ldquo;{studentResponse}&rdquo;</p>
            </div>
          )}
          <div className="compare-card compare-card--model">
            <div className="compare-head">
              <span className="compare-tag compare-tag--model">
                <Sparkles size={11} /> Model response
              </span>
              <div className="compare-actions">
                <button
                  type="button"
                  className="compare-copy-btn"
                  onClick={handleCopyModel}
                  title="Copy model response"
                >
                  {copiedModel ? <Check size={12} className="text-success" /> : <Copy size={12} />}
                  <span>{copiedModel ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
            <p className="compare-text">&ldquo;{payload.modelResponse}&rdquo;</p>
          </div>
        </div>
      </div>

      {/* Rationale */}
      {payload.rationale && (
        <div className="eval-rationale">
          <span className="eval-rationale-label">Examiner rationale</span>
          <p>{payload.rationale}</p>
        </div>
      )}
    </div>
  );
};

/* ── Scenario Card Skeleton (Shimmer placeholder while AI generates) ── */

export const ScenarioCardSkeleton: React.FC<{
  speechAct?: SpeechAct;
  scenarioNumber?: number;
  totalScenarios?: number;
}> = ({ speechAct = 'request', scenarioNumber, totalScenarios }) => {
  const meta = ACT_META[speechAct];
  const actCls = meta.cls;

  return (
    <div className={`dyn-card scenario-card scenario-card--skeleton ${actCls}`}>
      {/* Badges shimmer row */}
      <div className="scenario-card-top">
        <div className="scenario-card-badges">
          <span
            className="dyn-badge dyn-badge--act"
            style={{ background: meta.soft, color: meta.accent, borderColor: meta.border }}
          >
            <Bookmark size={11} />
            <span>{meta.label}</span>
          </span>
          <span className="dyn-badge dyn-badge--mode">
            {scenarioNumber && totalScenarios
              ? `Scenario ${scenarioNumber} of ${totalScenarios}`
              : 'Practice Scenario'}
          </span>
        </div>
      </div>

      {/* Title shimmer */}
      <div className="skeleton-row skeleton-title" />

      {/* Meta chips shimmer */}
      <div className="scenario-meta-row">
        <div className="skeleton-chip" />
        <div className="skeleton-chip skeleton-chip--md" />
        <div className="skeleton-chip skeleton-chip--sm" />
      </div>

      {/* Description shimmer block */}
      <div className="scenario-narrative-card scenario-narrative-card--skeleton">
        <div className="skeleton-row skeleton-line skeleton-line--full" />
        <div className="skeleton-row skeleton-line skeleton-line--90" />
        <div className="skeleton-row skeleton-line skeleton-line--75" />
        <div className="skeleton-row skeleton-line skeleton-line--60" />
      </div>

      {/* Prompt shimmer */}
      <div className="scenario-prompt-inline scenario-prompt-inline--skeleton">
        <span className="scenario-prompt-glyph">💬</span>
        <div className="skeleton-row skeleton-line skeleton-line--80" />
      </div>

      {/* Generating label */}
      <div className="skeleton-generating-label">
        <Sparkles size={13} className="skeleton-sparkle-icon" />
        <span>Generating scenario…</span>
      </div>
    </div>
  );
};
