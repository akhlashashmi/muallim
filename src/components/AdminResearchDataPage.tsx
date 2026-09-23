import React, { useState, useEffect, useMemo } from 'react';
import {
  Database,
  Download,
  Search,
  RefreshCw,
  Copy,
  Check,
  Eye,
  EyeOff,
  Users,
  FileText,
  FileSpreadsheet,
  Layers,
  Award,
  X,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
  Sparkles,
  Filter,
  BarChart2,
} from 'lucide-react';
import type { AdminResearchData } from '../types/api';
import { fetchAllAdminResearchData, downloadAdminExport } from '../lib/cloud-client';

interface AdminResearchDataPageProps {
  onBackToApp?: () => void;
}

export const AdminResearchDataPage: React.FC<AdminResearchDataPageProps> = () => {
  const [data, setData] = useState<AdminResearchData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [speechActFilter, setSpeechActFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showIdentifiableInfo, setShowIdentifiableInfo] = useState<boolean>(false);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [selectedSession, setSelectedSession] = useState<any | null>(null);

  const loadData = async () => {
    setLoading(true);
    const result = await fetchAllAdminResearchData();
    setData(result);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCopyHash = (hash: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  // Filtered assessment sessions
  const filteredSessions = useMemo(() => {
    if (!data?.sessions) return [];
    return data.sessions.filter((s) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        s.participantHash.toLowerCase().includes(q) ||
        s.userEmail.toLowerCase().includes(q) ||
        s.studentName.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'all' || s.status === statusFilter;

      let matchesSpeechAct = true;
      if (speechActFilter !== 'all') {
        matchesSpeechAct = (s.turns || []).some(
          (t: any) => t.scenario?.speechAct?.toLowerCase() === speechActFilter.toLowerCase()
        );
      }

      return matchesSearch && matchesStatus && matchesSpeechAct;
    });
  }, [data, searchQuery, statusFilter, speechActFilter]);

  return (
    <div className="admin-clean-page">
      {/* ── Modern Top Bar ── */}
      <header className="admin-clean-topbar">
        <div className="admin-clean-brand">
          <div className="admin-clean-title-group">
            <div className="admin-live-pill">
              <span className="live-dot-pulse" />
              <Database size={13} />
              <span>Cloudflare D1 Live Research</span>
            </div>
            <h1 className="admin-clean-title">
              Pragmatics Research & Evaluation Portal
            </h1>
            <p className="admin-clean-subtitle">
              Empirical speech-act assessment dataset, longitudinal session tracking & SPSS / R export pipeline
            </p>
          </div>
        </div>

        <div className="admin-clean-actions">
          <button
            type="button"
            className={`admin-clean-btn ${showIdentifiableInfo ? 'admin-clean-btn--active' : ''}`}
            onClick={() => setShowIdentifiableInfo(!showIdentifiableInfo)}
            title="Toggle between de-identified Participant Hashes and student names/emails"
          >
            {showIdentifiableInfo ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>{showIdentifiableInfo ? 'Mask Identities' : 'Reveal Identities'}</span>
          </button>

          <button
            type="button"
            className="admin-clean-btn admin-clean-btn--refresh"
            onClick={loadData}
            disabled={loading}
            title="Refresh database records"
          >
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            <span>Refresh Data</span>
          </button>
        </div>
      </header>

      <main className="admin-clean-content">
        {/* ── Exciting Modern Metric Analytics Cards ── */}
        <section className="admin-clean-metrics-strip" aria-label="Research Metrics Overview">
          {/* Card 1: Participants */}
          <div className="admin-metric-card card--indigo">
            <div className="metric-card-top">
              <span className="metric-strip-label">Participants</span>
              <div className="metric-icon-wrap icon-indigo">
                <Users size={18} />
              </div>
            </div>
            <div className="metric-card-value">
              <span className="metric-strip-num">{data?.metrics.totalParticipants ?? 0}</span>
              <span className="metric-badge-pill">De-identified</span>
            </div>
            <span className="metric-subtext">Active student cohorts</span>
          </div>

          {/* Card 2: Sessions */}
          <div className="admin-metric-card card--cyan">
            <div className="metric-card-top">
              <span className="metric-strip-label">Total Sessions</span>
              <div className="metric-icon-wrap icon-cyan">
                <Layers size={18} />
              </div>
            </div>
            <div className="metric-card-value">
              <span className="metric-strip-num">{data?.metrics.totalSessions ?? 0}</span>
              <span className="metric-badge-pill">15-Slot Protocol</span>
            </div>
            <span className="metric-subtext">Longitudinal assessment runs</span>
          </div>

          {/* Card 3: Evaluated Turns */}
          <div className="admin-metric-card card--emerald">
            <div className="metric-card-top">
              <span className="metric-strip-label">Evaluated Turns</span>
              <div className="metric-icon-wrap icon-emerald">
                <CheckCircle2 size={18} />
              </div>
            </div>
            <div className="metric-card-value">
              <span className="metric-strip-num">{data?.metrics.totalEvaluatedTurns ?? 0}</span>
              <span className="metric-badge-pill">SPSS & R Ready</span>
            </div>
            <span className="metric-subtext">Pragmatic speech act turns</span>
          </div>

          {/* Card 4: Mean Pragmatic Score */}
          <div className="admin-metric-card card--amber">
            <div className="metric-card-top">
              <span className="metric-strip-label">Mean Pragmatic Score</span>
              <div className="metric-icon-wrap icon-amber">
                <Award size={18} />
              </div>
            </div>
            <div className="metric-card-value">
              <span className="metric-strip-num">
                {data?.metrics.averageScoreOverall ? `${data.metrics.averageScoreOverall}` : '—'}
                <span className="metric-denom">/10</span>
              </span>
              <span className="metric-badge-pill">Rubric Avg</span>
            </div>
            <span className="metric-subtext">Pragmatic appropriateness</span>
          </div>
        </section>

        {/* ── Modern Export Dataset Toolbar ── */}
        <section className="admin-clean-export-section">
          <div className="export-section-head">
            <div className="export-section-title">
              <Download size={16} />
              <span>Research Dataset Export Pipeline</span>
            </div>
            <span className="export-section-desc">
              Download sanitized datasets formatted for empirical research analysis, SPSS, and R
            </span>
          </div>

          <div className="export-btn-group">
            <button
              type="button"
              className="export-pill-btn export-pill-btn--transcripts"
              onClick={() => downloadAdminExport('transcripts', 'md')}
              title="Download human-readable Markdown transcripts"
            >
              <FileText size={14} />
              <span>Transcripts (.md)</span>
            </button>

            <button
              type="button"
              className="export-pill-btn export-pill-btn--spss"
              onClick={() => downloadAdminExport('slots', 'csv')}
              title="Download turn-by-turn spreadsheet for SPSS and R"
            >
              <FileSpreadsheet size={14} />
              <span>SPSS / R Turns (CSV)</span>
            </button>

            <button
              type="button"
              className="export-pill-btn export-pill-btn--sessions"
              onClick={() => downloadAdminExport('sessions', 'csv')}
              title="Download longitudinal session summary spreadsheet"
            >
              <BarChart2 size={14} />
              <span>Sessions Summary (CSV)</span>
            </button>

            <button
              type="button"
              className="export-pill-btn export-pill-btn--corpus"
              onClick={() => downloadAdminExport('corpus', 'json')}
              title="Download complete raw hierarchical database corpus"
            >
              <Database size={14} />
              <span>Corpus (JSON)</span>
            </button>

            <button
              type="button"
              className="export-pill-btn export-pill-btn--deid"
              onClick={() => downloadAdminExport('hashmap', 'csv')}
              title="Download participant de-identification crosswalk"
            >
              <ShieldCheck size={14} />
              <span>De-ID Key (CSV)</span>
            </button>
          </div>
        </section>

        {/* ── Sessions & Turns Table ── */}
        <section className="admin-clean-table-section">
          {/* Filters Bar */}
          <div className="admin-table-filters-row">
            <div className="table-search-box">
              <Search size={15} />
              <input
                type="text"
                placeholder="Search participant hash, email, or session..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Quick Filter Pills */}
            <div className="table-filter-group">
              <div className="filter-pill-selector">
                <span className="filter-selector-label">Speech Act:</span>
                <button
                  type="button"
                  className={`filter-chip ${speechActFilter === 'all' ? 'filter-chip--active' : ''}`}
                  onClick={() => setSpeechActFilter('all')}
                >
                  All
                </button>
                <button
                  type="button"
                  className={`filter-chip chip--request ${speechActFilter === 'request' ? 'filter-chip--active' : ''}`}
                  onClick={() => setSpeechActFilter('request')}
                >
                  Request
                </button>
                <button
                  type="button"
                  className={`filter-chip chip--refusal ${speechActFilter === 'refusal' ? 'filter-chip--active' : ''}`}
                  onClick={() => setSpeechActFilter('refusal')}
                >
                  Refusal
                </button>
                <button
                  type="button"
                  className={`filter-chip chip--apology ${speechActFilter === 'apology' ? 'filter-chip--active' : ''}`}
                  onClick={() => setSpeechActFilter('apology')}
                >
                  Apology
                </button>
              </div>

              <div className="filter-pill-selector">
                <span className="filter-selector-label">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="filter-select-modern"
                >
                  <option value="all">All Statuses</option>
                  <option value="completed">Completed (15/15)</option>
                  <option value="in_progress">In Progress</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="admin-table-wrap">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Session</th>
                  <th>Level</th>
                  <th>Protocol Turns</th>
                  <th>Speech Act Scores (Req / Ref / Apo)</th>
                  <th>Overall Score</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Dialogue</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="table-loading-cell">
                      <RefreshCw size={22} className="spin" />
                      <span>Loading empirical research records from Cloudflare D1…</span>
                    </td>
                  </tr>
                ) : filteredSessions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="table-empty-cell">
                      <span>No assessment records found matching your filters.</span>
                    </td>
                  </tr>
                ) : (
                  filteredSessions.map((session) => {
                    const completedTurns = (session.turns || []).filter(
                      (t: any) => t.status === 'completed' || (t.response && t.feedback)
                    ).length;
                    const percentComplete = Math.round((completedTurns / 15) * 100);
                    const isFullyCompleted = completedTurns === 15 || session.status === 'completed';

                    return (
                      <tr
                        key={session.id}
                        className="admin-table-row"
                        onClick={() => setSelectedSession(session)}
                      >
                        {/* Participant info */}
                        <td className="participant-cell">
                          <div className="participant-badge-row">
                            <code className="participant-hash-code" title="De-identified Participant Hash">
                              {session.participantHash}
                            </code>
                            <button
                              type="button"
                              className="copy-hash-btn"
                              onClick={(e) => handleCopyHash(session.participantHash, e)}
                              title="Copy Participant Hash"
                            >
                              {copiedHash === session.participantHash ? (
                                <Check size={12} className="text-success" />
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                          </div>
                          {showIdentifiableInfo && (
                            <span className="real-identity-hint">
                              {session.studentName} ({session.userEmail})
                            </span>
                          )}
                        </td>

                        {/* Session Number */}
                        <td>
                          <div className="session-number-pill">
                            <span className={`status-dot ${isFullyCompleted ? 'status-dot--done' : 'status-dot--active'}`} />
                            <span>Session #{session.sessionNumber}</span>
                          </div>
                        </td>

                        {/* Difficulty Level */}
                        <td>
                          <span className="level-badge">{session.difficultyLevel}</span>
                        </td>

                        {/* Turns Progress */}
                        <td>
                          <div className="turns-progress-cell">
                            <div className="turns-progress-meta">
                              <span className="turns-text">
                                <strong>{completedTurns}</strong> / 15
                              </span>
                              <span className="turns-pct">{percentComplete}%</span>
                            </div>
                            <div className="mini-progress-bar">
                              <div
                                className={`mini-progress-fill ${isFullyCompleted ? 'fill--done' : 'fill--active'}`}
                                style={{ width: `${percentComplete}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Act scores */}
                        <td>
                          <div className="scores-chip-row">
                            <span className="score-act-chip req" title="Request average score">
                              <small>Req</small>
                              <strong>{session.requestAvgScore ? `${session.requestAvgScore}` : '—'}</strong>
                            </span>
                            <span className="score-act-chip ref" title="Refusal average score">
                              <small>Ref</small>
                              <strong>{session.refusalAvgScore ? `${session.refusalAvgScore}` : '—'}</strong>
                            </span>
                            <span className="score-act-chip apo" title="Apology average score">
                              <small>Apo</small>
                              <strong>{session.apologyAvgScore ? `${session.apologyAvgScore}` : '—'}</strong>
                            </span>
                          </div>
                        </td>

                        {/* Overall score */}
                        <td>
                          <div className="overall-score-pill">
                            <strong>{session.averageScore ? `${session.averageScore}` : '—'}</strong>
                            <span>/10</span>
                          </div>
                        </td>

                        {/* Date */}
                        <td className="date-cell">
                          {session.startedAt
                            ? new Date(session.startedAt).toLocaleDateString([], {
                                month: 'short',
                                day: 'numeric',
                              })
                            : '—'}
                        </td>

                        {/* Inspect action */}
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="inspect-dialogue-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSession(session);
                            }}
                          >
                            <span>Inspect</span>
                            <ChevronRight size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* ── Modern Turn Dialogue Inspector Modal ── */}
      {selectedSession && (
        <div className="admin-modal-overlay" onClick={() => setSelectedSession(null)}>
          <div className="admin-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div className="modal-header-info">
                <div className="modal-top-badges">
                  <span className="modal-badge-session">Session #{selectedSession.sessionNumber}</span>
                  <span className="modal-badge-level">{selectedSession.difficultyLevel}</span>
                  {selectedSession.averageScore ? (
                    <span className="modal-badge-score">Score: {selectedSession.averageScore}/10</span>
                  ) : (
                    <span className="modal-badge-score in-prog">In Progress</span>
                  )}
                </div>
                <h2>Dialogue & Pragmatic Evaluation Transcript</h2>
                <div className="modal-header-meta">
                  <span>Participant: <code>{selectedSession.participantHash}</code></span>
                  {showIdentifiableInfo && (
                    <span>· {selectedSession.studentName} ({selectedSession.userEmail})</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedSession(null)}
                aria-label="Close dialogue inspector"
              >
                <X size={18} />
              </button>
            </div>

            <div className="admin-modal-body">
              {(selectedSession.turns || []).map((turn: any, i: number) => {
                const isAnswered = !!turn.response;
                const feedback = turn.feedback;
                const act = (turn.scenario?.speechAct || 'request').toLowerCase();

                return (
                  <div key={i} className={`turn-dialogue-card ${isAnswered ? 'answered' : 'pending'}`}>
                    <div className="turn-card-head">
                      <span className={`turn-act-pill act-${act}`}>
                        Turn {turn.slotIndex !== undefined ? turn.slotIndex + 1 : i + 1}/15 · {act.toUpperCase()}
                      </span>
                      {feedback?.score !== undefined && (
                        <span className="turn-score-badge">
                          Score: <strong>{feedback.score}/10</strong> {feedback.rating ? `(${feedback.rating})` : ''}
                        </span>
                      )}
                    </div>

                    <h4 className="turn-scenario-title">{turn.scenario?.title || `Scenario ${i + 1}`}</h4>
                    {turn.scenario?.context && (
                      <p className="turn-scenario-context"><strong>Context:</strong> {turn.scenario.context}</p>
                    )}
                    <p className="turn-scenario-desc">{turn.scenario?.description}</p>
                    {turn.scenario?.promptQuestion && (
                      <p className="turn-scenario-prompt"><strong>Task Prompt:</strong> {turn.scenario.promptQuestion}</p>
                    )}

                    <div className="turn-exchange-box">
                      <div className="student-response-block">
                        <span className="exchange-label">Participant Submission:</span>
                        <p className="exchange-text">
                          {turn.response ? `“${turn.response}”` : <em className="text-muted">[No response submitted yet]</em>}
                        </p>
                      </div>

                      {feedback && (
                        <div className="ai-feedback-block">
                          <span className="exchange-label">AI Examiner Feedback:</span>
                          <p className="feedback-summary">{feedback.summary}</p>
                          {feedback.modelResponse && (
                            <div className="feedback-model-box">
                              <span className="model-label">Suggested Model Response:</span>
                              <p className="feedback-model">“{feedback.modelResponse}”</p>
                            </div>
                          )}
                          {feedback.strengths && feedback.strengths.length > 0 && (
                            <div className="feedback-points-group">
                              <span className="points-label strengths-label">Identified Strengths:</span>
                              <ul className="points-list">
                                {feedback.strengths.map((s: string, idx: number) => (
                                  <li key={idx}>{s}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {feedback.improvements && feedback.improvements.length > 0 && (
                            <div className="feedback-points-group">
                              <span className="points-label improvements-label">Areas for Refinement:</span>
                              <ul className="points-list">
                                {feedback.improvements.map((imp: string, idx: number) => (
                                  <li key={idx}>{imp}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
