import React, { useState } from 'react';
import type { ParticipantSessionPoint } from '../lib/student-progress';
import { TrendingUp, Award, Calendar, CheckCircle2 } from 'lucide-react';

interface ParticipantProgressChartProps {
  sessions: ParticipantSessionPoint[];
  participantHash: string;
}

export const ParticipantProgressChart: React.FC<ParticipantProgressChartProps> = ({
  sessions,
  participantHash,
}) => {
  const [activeSeries, setActiveSeries] = useState<{
    overall: boolean;
    request: boolean;
    refusal: boolean;
    apology: boolean;
  }>({
    overall: true,
    request: false,
    refusal: false,
    apology: false,
  });

  const [hoveredPoint, setHoveredPoint] = useState<{
    point: ParticipantSessionPoint;
    x: number;
    y: number;
    score: number;
  } | null>(null);

  // Filter only sessions that have at least one valid score > 0
  const validSessions = sessions.filter(
    (s) =>
      (s.overallScore !== null && s.overallScore > 0) ||
      (s.requestScore !== null && s.requestScore > 0) ||
      (s.refusalScore !== null && s.refusalScore > 0) ||
      (s.apologyScore !== null && s.apologyScore > 0)
  );

  if (validSessions.length === 0) {
    return (
      <div className="progress-chart-empty">
        <p>No evaluated assessment scores recorded yet for this participant.</p>
      </div>
    );
  }

  // Chart layout dimensions
  const width = 640;
  const height = 230;
  const paddingLeft = 45;
  const paddingRight = 25;
  const paddingTop = 25;
  const paddingBottom = 45;

  const chartW = width - paddingLeft - paddingRight;
  const chartH = height - paddingTop - paddingBottom;

  // Scale Y: 0 to 10
  const getY = (val: number) => {
    const clamped = Math.max(0, Math.min(10, val));
    return paddingTop + chartH - (clamped / 10) * chartH;
  };

  // Scale X: by session index
  const getX = (index: number) => {
    if (validSessions.length === 1) {
      return paddingLeft + chartW / 2;
    }
    return paddingLeft + (index / (validSessions.length - 1)) * chartW;
  };

  // Generate SVG path for a metric
  const makeLinePath = (getValue: (s: ParticipantSessionPoint) => number | null): string => {
    const points: Array<[number, number]> = [];
    validSessions.forEach((s, idx) => {
      const val = getValue(s);
      if (val !== null) {
        points.push([getX(idx), getY(val)]);
      }
    });

    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;

    // Smooth bezier curve
    return points.reduce((acc, curr, i, arr) => {
      if (i === 0) return `M ${curr[0]},${curr[1]}`;
      const prev = arr[i - 1];
      const cpX1 = prev[0] + (curr[0] - prev[0]) / 2;
      const cpY1 = prev[1];
      const cpX2 = prev[0] + (curr[0] - prev[0]) / 2;
      const cpY2 = curr[1];
      return `${acc} C ${cpX1},${cpY1} ${cpX2},${cpY2} ${curr[0]},${curr[1]}`;
    }, '');
  };

  // Area path for overall score gradient fill
  const makeAreaPath = (): string => {
    const points: Array<[number, number]> = [];
    validSessions.forEach((s, idx) => {
      const val = s.overallScore;
      if (val !== null) {
        points.push([getX(idx), getY(val)]);
      }
    });

    if (points.length < 2) return '';
    const linePart = points.reduce((acc, curr, i, arr) => {
      if (i === 0) return `M ${curr[0]},${curr[1]}`;
      const prev = arr[i - 1];
      const cpX1 = prev[0] + (curr[0] - prev[0]) / 2;
      const cpY1 = prev[1];
      const cpX2 = prev[0] + (curr[0] - prev[0]) / 2;
      const cpY2 = curr[1];
      return `${acc} C ${cpX1},${cpY1} ${cpX2},${cpY2} ${curr[0]},${curr[1]}`;
    }, '');

    const firstX = points[0][0];
    const lastX = points[points.length - 1][0];
    const baselineY = paddingTop + chartH;

    return `${linePart} L ${lastX},${baselineY} L ${firstX},${baselineY} Z`;
  };

  const overallPath = activeSeries.overall ? makeLinePath((s) => s.overallScore) : '';
  const overallArea = activeSeries.overall ? makeAreaPath() : '';
  const requestPath = activeSeries.request ? makeLinePath((s) => s.requestScore) : '';
  const refusalPath = activeSeries.refusal ? makeLinePath((s) => s.refusalScore) : '';
  const apologyPath = activeSeries.apology ? makeLinePath((s) => s.apologyScore) : '';

  // Proficiency target line at score 8.0
  const targetY = getY(8.0);

  return (
    <div className="progress-chart-card">
      <div className="progress-chart-header">
        <div className="chart-header-left">
          <div className="chart-title-row">
            <TrendingUp size={16} className="text-emerald" />
            <h4 className="chart-title">Pragmatic Learning Trajectory</h4>
            <span className="chart-session-count-badge">
              {validSessions.length} {validSessions.length === 1 ? 'Session' : 'Sessions'} Recorded
            </span>
          </div>
          <p className="chart-subtitle">
            Longitudinal rubric scores tracked chronologically across assessment attempts
          </p>
        </div>

        {/* Series Toggles */}
        <div className="chart-series-toggles">
          <button
            type="button"
            className={`series-pill series--overall ${activeSeries.overall ? 'active' : ''}`}
            onClick={() => setActiveSeries((c) => ({ ...c, overall: !c.overall }))}
          >
            <span className="series-dot dot--overall" />
            <span>Overall Score</span>
          </button>

          <button
            type="button"
            className={`series-pill series--request ${activeSeries.request ? 'active' : ''}`}
            onClick={() => setActiveSeries((c) => ({ ...c, request: !c.request }))}
          >
            <span className="series-dot dot--request" />
            <span>Request</span>
          </button>

          <button
            type="button"
            className={`series-pill series--refusal ${activeSeries.refusal ? 'active' : ''}`}
            onClick={() => setActiveSeries((c) => ({ ...c, refusal: !c.refusal }))}
          >
            <span className="series-dot dot--refusal" />
            <span>Refusal</span>
          </button>

          <button
            type="button"
            className={`series-pill series--apology ${activeSeries.apology ? 'active' : ''}`}
            onClick={() => setActiveSeries((c) => ({ ...c, apology: !c.apology }))}
          >
            <span className="series-dot dot--apology" />
            <span>Apology</span>
          </button>
        </div>
      </div>

      <div className="progress-chart-svg-wrap">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="progress-svg-canvas"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient id={`grad-overall-${participantHash}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
            </linearGradient>
            <filter id="glow-marker" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#059669" floodOpacity="0.35" />
            </filter>
          </defs>

          {/* Background horizontal guide grid lines (0, 2, 4, 6, 8, 10) */}
          {[0, 2, 4, 6, 8, 10].map((scoreVal) => {
            const y = getY(scoreVal);
            return (
              <g key={scoreVal} className="chart-grid-row">
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray={scoreVal === 8 ? '4 4' : undefined}
                  strokeWidth={scoreVal === 8 ? 1.5 : 1}
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="chart-y-axis-label"
                  fill={scoreVal === 8 ? '#0284c7' : '#94a3b8'}
                  fontSize="11"
                  fontWeight={scoreVal === 8 ? '600' : '400'}
                >
                  {scoreVal}
                </text>
              </g>
            );
          })}

          {/* Proficiency Target benchmark label */}
          <text
            x={width - paddingRight}
            y={targetY - 6}
            textAnchor="end"
            className="chart-target-benchmark-label"
            fill="#0284c7"
            fontSize="10"
            fontWeight="600"
          >
            Target Proficiency (8.0/10)
          </text>

          {/* Gradient area under overall curve */}
          {overallArea && (
            <path
              d={overallArea}
              fill={`url(#grad-overall-${participantHash})`}
              className="chart-area-fill"
            />
          )}

          {/* Speech act secondary lines */}
          {requestPath && (
            <path
              d={requestPath}
              fill="none"
              stroke="#059669"
              strokeWidth="2"
              strokeDasharray="3 3"
              className="chart-line-request"
            />
          )}
          {refusalPath && (
            <path
              d={refusalPath}
              fill="none"
              stroke="#d97706"
              strokeWidth="2"
              strokeDasharray="3 3"
              className="chart-line-refusal"
            />
          )}
          {apologyPath && (
            <path
              d={apologyPath}
              fill="none"
              stroke="#e11d48"
              strokeWidth="2"
              strokeDasharray="3 3"
              className="chart-line-apology"
            />
          )}

          {/* Primary Overall line */}
          {overallPath && (
            <path
              d={overallPath}
              fill="none"
              stroke="#10b981"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="chart-line-overall"
            />
          )}

          {/* X Axis baseline */}
          <line
            x1={paddingLeft}
            y1={paddingTop + chartH}
            x2={width - paddingRight}
            y2={paddingTop + chartH}
            stroke="#cbd5e1"
            strokeWidth="1.5"
          />

          {/* Data points & X-axis labels */}
          {validSessions.map((s, idx) => {
            const x = getX(idx);
            const score = s.overallScore;
            const y = score !== null ? getY(score) : null;
            const isHovered = hoveredPoint?.point.id === s.id;

            return (
              <g key={s.id} className="chart-datapoint-group">
                {/* Vertical session guide line */}
                <line
                  x1={x}
                  y1={paddingTop}
                  x2={x}
                  y2={paddingTop + chartH}
                  stroke="#f1f5f9"
                  strokeWidth="1"
                />

                {/* Data point circle */}
                {y !== null && score !== null && activeSeries.overall && (
                  <g
                    className="chart-point-anchor"
                    onMouseEnter={() =>
                      setHoveredPoint({ point: s, x, y, score })
                    }
                    onMouseLeave={() => setHoveredPoint(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={isHovered ? 7 : 5}
                      fill="#ffffff"
                      stroke="#10b981"
                      strokeWidth={isHovered ? 3.5 : 2.5}
                      filter="url(#glow-marker)"
                      className="chart-data-circle"
                    />
                    {/* Score badge label directly on top of point */}
                    <text
                      x={x}
                      y={y - 10}
                      textAnchor="middle"
                      fill="#065f46"
                      fontSize="11"
                      fontWeight="700"
                      className="chart-point-val-label"
                    >
                      {score.toFixed(1)}
                    </text>
                  </g>
                )}

                {/* X Axis Session & Date labels */}
                <text
                  x={x}
                  y={paddingTop + chartH + 16}
                  textAnchor="middle"
                  fill="#1e293b"
                  fontSize="11"
                  fontWeight="600"
                  className="chart-x-axis-session"
                >
                  S#{s.sessionNumber}
                </text>
                <text
                  x={x}
                  y={paddingTop + chartH + 29}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="9.5"
                  className="chart-x-axis-date"
                >
                  {s.formattedDate.replace(/,\s*\d{4}/, '')}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Overlay */}
        {hoveredPoint && (
          <div
            className="chart-tooltip-floating"
            style={{
              left: `${(hoveredPoint.x / width) * 100}%`,
              top: `${(hoveredPoint.y / height) * 100}%`,
            }}
          >
            <div className="tooltip-head">
              <Calendar size={12} />
              <span>Session #{hoveredPoint.point.sessionNumber} · {hoveredPoint.point.formattedDate}</span>
            </div>
            <div className="tooltip-score-row">
              <span className="tooltip-label">Overall Score:</span>
              <strong className="tooltip-score-val">{hoveredPoint.score.toFixed(1)} / 10</strong>
            </div>
            <div className="tooltip-sub-scores">
              {hoveredPoint.point.requestScore !== null && (
                <span className="tooltip-sub-chip req">
                  Req: {hoveredPoint.point.requestScore.toFixed(1)}
                </span>
              )}
              {hoveredPoint.point.refusalScore !== null && (
                <span className="tooltip-sub-chip ref">
                  Ref: {hoveredPoint.point.refusalScore.toFixed(1)}
                </span>
              )}
              {hoveredPoint.point.apologyScore !== null && (
                <span className="tooltip-sub-chip apo">
                  Apo: {hoveredPoint.point.apologyScore.toFixed(1)}
                </span>
              )}
            </div>
            <div className="tooltip-meta-foot">
              <span>{hoveredPoint.point.difficultyLevel.toUpperCase()}</span>
              <span>{hoveredPoint.point.turnsCompleted}/15 turns</span>
            </div>
          </div>
        )}
      </div>

      {validSessions.length === 1 && (
        <div className="chart-baseline-notice">
          <Award size={14} className="text-amber" />
          <span>
            <strong>Initial Baseline Session:</strong> Subsequent assessment attempts by this participant will plot their longitudinal progression and score trajectory over time.
          </span>
        </div>
      )}
    </div>
  );
};
