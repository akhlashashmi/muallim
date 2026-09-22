import React, { useState, useEffect, useMemo } from 'react';
import {
  Database,
  Download,
  Search,
  ArrowLeft,
  RefreshCw,
  Copy,
  Check,
  Eye,
  EyeOff,
  UserCheck,
  FileText,
  FileSpreadsheet,
  Layers,
  Award,
  Clock,
  X,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import type { AdminResearchData } from '../types/api';
import { fetchAllAdminResearchData, downloadAdminExport } from '../lib/cloud-client';

interface AdminResearchDataPageProps {
  onBackToApp: () => void;
}

export const AdminResearchDataPage: React.FC<AdminResearchDataPageProps> = ({ onBackToApp }) => {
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
          (t: any) => t.scenario.speechAct.toLowerCase() === speechActFilter.toLowerCase()
        );
      }

      return matchesSearch && matchesStatus && matchesSpeechAct;
    });
  }, [data, searchQuery, statusFilter, speechActFilter]);

  return (
    <div className="admin-clean-page">
      {/* ── Top Bar ── */}
      <header className="admin-clean-topbar">
        <div className="admin-clean-brand">
          <button className="admin-clean-back" onClick={onBackToApp} title="Return to student app">
            <ArrowLeft size={16} />
            <span>Exit Admin</span>
          </button>
          <div className="admin-clean-title-group">
            <div className="admin-clean-title-badge">
              <Database size={13} />
              <span>D1 Cloud Research</span>
            </div>
            <h1 className="admin-clean-title">Research & Evaluation Portal</h1>
          </div>
        </div>

        <div className="admin-clean-actions">
          <button
            type="button"
            className={`admin-clean-btn ${showIdentifiableInfo ? 'admin-clean-btn--active' : ''}`}
            onClick={() => setShowIdentifiableInfo(!showIdentifiableInfo)}
            title="Toggle between de-identified Participant Hashes and student names/emails"
          >
            {showIdentifiableInfo ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>{showIdentifiableInfo ? 'Mask Identities' : 'Reveal Identities'}</span>
          </button>

          <button
            type="button"
            className="admin-clean-btn"
            onClick={loadData}
            disabled={loading}
            title="Refresh database records"
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      <main className="admin-clean-content">
        {/* ── Metric Summary Strip ── */}
        <section className="admin-clean-metrics-strip">
          <div className="admin-metric-strip-item">
            <span className="metric-strip-label">Participants</span>
            <span className="metric-strip-num">{data?.metrics.totalParticipants ?? 0}</span>
          </div>
          <div className="admin-metric-strip-item">
            <span className="metric-strip-label">Sessions</span>
            <span className="metric-strip-num">{data?.metrics.totalSessions ?? 0}</span>
          </div>
          <div className="admin-metric-strip-item">
            <span className="metric-strip-label">Evaluated Turns</span>
            <span className="metric-strip-num">{data?.metrics.totalEvaluatedTurns ?? 0}</span>
          </div>
          <div className="admin-metric-strip-item">
            <span className="metric-strip-label">Mean Pragmatic Score</span>
            <span className="metric-strip-num">
              {data?.metrics.averageScoreOverall ? `${data.metrics.averageScoreOverall}/10` : '—'}
            </span>
          </div>
        </section>

        {/* ── Compact Export Toolbar ── */}
        <section className="admin-clean-export-section">
          <div className="export-section-label">
            <Download size={15} />
            <span>Export Datasets:</span>
          </div>
          <div className="export-btn-group">
            <button
              type="button"
              className="export-pill-btn export-pill-btn--primary"
              onClick={() => downloadAdminExport('transcripts', 'md')}
              title="Download human-readable Markdown transcripts"
            >
              <FileText size={13} />
              <span>Transcripts (.md)</span>
            </button>

            <button
              type="button"
              className="export-pill-btn"
              onClick={() => downloadAdminExport('slots', 'csv')}
              title="Download turn-by-turn spreadsheet for SPSS and R"
            >
              <FileSpreadsheet size={13} />
              <span>SPSS / R Turns (CSV)</span>
            </button>

            <button
              type="button"
              className="export-pill-btn"
              onClick={() => downloadAdminExport('sessions', 'csv')}
              title="Download longitudinal session summary spreadsheet"
            >
              <FileSpreadsheet size={13} />
              <span>Sessions Summary (CSV)</span>
            </button>

            <button
              type="button"
              className="export-pill-btn"
              onClick={() => downloadAdminExport('corpus', 'json')}
              title="Download complete raw hierarchical database corpus"
            >
              <Database size={13} />
              <span>Corpus (JSON)</span>
            </button>

            <button
              type="button"
              className="export-pill-btn"
              onClick={() => downloadAdminExport('hashmap', 'csv')}
              title="Download participant de-identification crosswalk"
            >
              <ShieldCheck size={13} />
              <span>De-ID Key (CSV)</span>
            </button>
          </div>
        </section>

        {/* ── Sessions & Turns Table ── */}
        <section className="admin-clean-table-section">
          {/* Filters Bar */}
          <div className="admin-table-filters-row">
            <div className="table-search-box">
              <Search size={14} />
              <input
                type="text"
                placeholder="Search by participant hash, email, or session..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button type="button" className="search-clear-btn" onClick={() => setSearchQuery('')}>
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="table-filter-group">
              <select
                value={speechActFilter}
                onChange={(e) => setSpeechActFilter(e.target.value)}
                className="filter-select"
              >
                <option value="all">All Speech Acts</option>
                <option value="request">Request</option>
                <option value="refusal">Refusal</option>
                <option value="apology">Apology</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="filter-select"
              >
                <option value="all">All Statuses</option>
                <option value="completed">Completed (15/15)</option>
                <option value="in_progress">In Progress</option>
              </select>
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
                  <th>Turns</th>
                  <th>Scores (Req / Ref / Apo)</th>
                  <th>Overall</th>
                  <th>Date</th>
                  <th>Dialogue</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="table-loading-cell">
                      <RefreshCw size={18} className="spin" />
                      <span>Loading research records from Cloudflare D1…</span>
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

                    return (
                      <tr
                        key={session.id}
                        className="admin-table-row"
                        onClick={() => setSelectedSession(session)}
                      >
                        {/* Participant info */}
                        <td className="participant-cell">
                          <div className="participant-badge-row">
                            <code className="participant-hash-code" title="Participant Hash">
                              {session.participantHash}
                            </code>
                            <button
                              type="button"
                              className="copy-hash-btn"
                              onClick={(e) => handleCopyHash(session.participantHash, e)}
                              title="Copy Participant Hash"
                            >
                              {copiedHash === session.participantHash ? (
                                <Check size={11} className="text-success" />
                              ) : (
                                <Copy size={11} />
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
                          <span className="session-number-badge">
                            Session #{session.sessionNumber}
                          </span>
                        </td>

                        {/* Difficulty Level */}
                        <td>
                          <span className="level-badge">{session.difficultyLevel}</span>
                        </td>

                        {/* Turns Progress */}
                        <td>
                          <div className="turns-progress-cell">
                            <span className="turns-text">{completedTurns} / 15</span>
                            <div className="mini-progress-bar">
                              <div
                                className="mini-progress-fill"
                                style={{ width: `${(completedTurns / 15) * 100}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Act scores */}
                        <td>
                          <div className="scores-chip-row">
                            <span className="score-act req">
                              {session.requestAvgScore ? `${session.requestAvgScore}` : '—'}
                            </span>
                            <span className="score-sep">/</span>
                            <span className="score-act ref">
                              {session.refusalAvgScore ? `${session.refusalAvgScore}` : '—'}
                            </span>
                            <span className="score-sep">/</span>
                            <span className="score-act apo">
                              {session.apologyAvgScore ? `${session.apologyAvgScore}` : '—'}
                            </span>
                          </div>
                        </td>

                        {/* Overall score */}
                        <td>
                          <span className="score-overall">
                            {session.averageScore ? `${session.averageScore}/10` : '—'}
                          </span>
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
                        <td>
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

      {/* ── Turn Dialogue Inspector Modal ── */}
      {selectedSession && (
        <div className="admin-modal-overlay" onClick={() => setSelectedSession(null)}>
          <div className="admin-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div className="modal-header-info">
                <h2>Session #{selectedSession.sessionNumber} Dialogue Inspection</h2>
                <div className="modal-header-meta">
                  <span>Participant: <code>{selectedSession.participantHash}</code></span>
                  {showIdentifiableInfo && (
                    <span>· {selectedSession.studentName} ({selectedSession.userEmail})</span>
                  )}
                  <span>· {selectedSession.difficultyLevel}</span>
                  <span>· Score: {selectedSession.averageScore ? `${selectedSession.averageScore}/10` : 'In Progress'}</span>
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

                return (
                  <div key={i} className={`turn-dialogue-card ${isAnswered ? 'answered' : 'pending'}`}>
                    <div className="turn-card-head">
                      <span className={`turn-act-pill ${turn.scenario.speechAct}`}>
                        Turn {turn.slotIndex + 1}/15 · {turn.scenario.speechAct.toUpperCase()}
                      </span>
                      {feedback?.score !== undefined && (
                        <span className="turn-score-badge">Score: {feedback.score}/10 ({feedback.rating})</span>
                      )}
                    </div>

                    <h4 className="turn-scenario-title">{turn.scenario.title}</h4>
                    <p className="turn-scenario-desc">{turn.scenario.description}</p>
                    <p className="turn-scenario-prompt"><strong>Prompt:</strong> {turn.scenario.promptQuestion}</p>

                    <div className="turn-exchange-box">
                      <div className="student-response-block">
                        <span className="exchange-label">Student Response:</span>
                        <p className="exchange-text">
                          {turn.response ? `“${turn.response}”` : <em>[No response submitted yet]</em>}
                        </p>
                      </div>

                      {feedback && (
                        <div className="ai-feedback-block">
                          <span className="exchange-label">AI Evaluator Feedback:</span>
                          <p className="feedback-summary">{feedback.summary}</p>
                          {feedback.modelResponse && (
                            <p className="feedback-model"><strong>Model Response:</strong> “{feedback.modelResponse}”</p>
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
