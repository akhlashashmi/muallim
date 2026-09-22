import React, { useState, useEffect, useMemo } from 'react';
import {
  Database,
  Download,
  Search,
  Filter,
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
  Sparkles,
  ChevronRight,
  X,
  ExternalLink,
  Award,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import type { AdminResearchData, AssessmentTurn } from '../types/api';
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
          (t) => t.scenario.speechAct.toLowerCase() === speechActFilter.toLowerCase()
        );
      }

      return matchesSearch && matchesStatus && matchesSpeechAct;
    });
  }, [data, searchQuery, statusFilter, speechActFilter]);

  return (
    <div className="admin-portal-container">
      {/* ── Top Navigation Header ── */}
      <header className="admin-portal-header">
        <div className="admin-portal-header-left">
          <button className="admin-back-btn" onClick={onBackToApp}>
            <ArrowLeft size={16} />
            <span>Return to Learning App</span>
          </button>
          <div className="admin-title-group">
            <div className="admin-title-badge">
              <Database size={18} />
              <span>D1 Cloud Research Database</span>
            </div>
            <h1 className="admin-portal-title">Pragmatics Research & Evaluation Portal</h1>
            <p className="admin-portal-subtitle">
              De-identified participant interaction logs, 15-scenario structured sessions, and statistical export suite
            </p>
          </div>
        </div>

        <div className="admin-portal-header-actions">
          <button
            className={`admin-toggle-deid-btn ${showIdentifiableInfo ? 'active' : ''}`}
            onClick={() => setShowIdentifiableInfo(!showIdentifiableInfo)}
            title="Toggle between de-identified Participant Hashes and student names/emails"
          >
            {showIdentifiableInfo ? <EyeOff size={16} /> : <Eye size={16} />}
            <span>{showIdentifiableInfo ? 'Mask Student Identity' : 'Reveal Student Identity'}</span>
          </button>

          <button className="admin-refresh-btn" onClick={loadData} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* ── Key Metrics Bar ── */}
      <div className="admin-metrics-grid">
        <div className="admin-metric-card">
          <div className="admin-metric-icon-wrap admin-metric-icon--purple">
            <UserCheck size={20} />
          </div>
          <div className="admin-metric-body">
            <span className="admin-metric-label">Registered Participants</span>
            <span className="admin-metric-value">{data?.metrics.totalParticipants ?? 0}</span>
            <span className="admin-metric-sub">Hashed with deterministic FNV-1a</span>
          </div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-icon-wrap admin-metric-icon--indigo">
            <Layers size={20} />
          </div>
          <div className="admin-metric-body">
            <span className="admin-metric-label">Assessment Sessions</span>
            <span className="admin-metric-value">{data?.metrics.totalSessions ?? 0}</span>
            <span className="admin-metric-sub">
              {data?.metrics.completedSessions ?? 0} completed (15/15 turns)
            </span>
          </div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-icon-wrap admin-metric-icon--green">
            <FileText size={20} />
          </div>
          <div className="admin-metric-body">
            <span className="admin-metric-label">Evaluated Turns</span>
            <span className="admin-metric-value">{data?.metrics.totalEvaluatedTurns ?? 0}</span>
            <span className="admin-metric-sub">Across Request, Refusal & Apology</span>
          </div>
        </div>

        <div className="admin-metric-card">
          <div className="admin-metric-icon-wrap admin-metric-icon--amber">
            <Award size={20} />
          </div>
          <div className="admin-metric-body">
            <span className="admin-metric-label">Mean Pragmatic Score</span>
            <span className="admin-metric-value">
              {data?.metrics.averageScoreOverall ? `${data.metrics.averageScoreOverall} / 10` : '—'}
            </span>
            <span className="admin-metric-sub">Across all completed sessions</span>
          </div>
        </div>
      </div>

      {/* ── Instant Researcher Download Suite ── */}
      <section className="admin-downloads-section">
        <div className="admin-section-header">
          <div>
            <h2 className="admin-section-title">Researcher Export Suite</h2>
            <p className="admin-section-desc">
              Download complete empirical study datasets in formats ready for SPSS, R, Excel, or qualitative analysis.
            </p>
          </div>
        </div>

        <div className="admin-downloads-grid">
          <div className="admin-download-card">
            <div className="admin-download-icon">
              <FileText size={24} />
            </div>
            <div className="admin-download-info">
              <h3>Formatted Dialogue Transcripts</h3>
              <p>Human-readable Markdown/Text transcripts of every session, scenario prompt, student answer, and rubric.</p>
              <button
                className="admin-download-btn primary"
                onClick={() => downloadAdminExport('transcripts', 'md')}
              >
                <Download size={14} /> Download Transcripts (.md)
              </button>
            </div>
          </div>

          <div className="admin-download-card">
            <div className="admin-download-icon">
              <FileSpreadsheet size={24} />
            </div>
            <div className="admin-download-info">
              <h3>SPSS / R Utterance Dataset</h3>
              <p>Granular turn-by-turn spreadsheet (1 row per scenario response) with scores, response latencies, and rubric notes.</p>
              <button
                className="admin-download-btn"
                onClick={() => downloadAdminExport('slots', 'csv')}
              >
                <Download size={14} /> Download Utterances (CSV)
              </button>
            </div>
          </div>

          <div className="admin-download-card">
            <div className="admin-download-icon">
              <FileSpreadsheet size={24} />
            </div>
            <div className="admin-download-info">
              <h3>Longitudinal Sessions Summary</h3>
              <p>Summary dataset (1 row per 15-scenario session) tracking speech-act sub-scores across Request, Refusal, and Apology.</p>
              <button
                className="admin-download-btn"
                onClick={() => downloadAdminExport('sessions', 'csv')}
              >
                <Download size={14} /> Download Sessions (CSV)
              </button>
            </div>
          </div>

          <div className="admin-download-card">
            <div className="admin-download-icon">
              <Database size={24} />
            </div>
            <div className="admin-download-info">
              <h3>Full Hierarchical JSON Corpus</h3>
              <p>Raw structured JSON dump including all participants, full session objects, and conversation histories.</p>
              <button
                className="admin-download-btn"
                onClick={() => downloadAdminExport('corpus', 'json')}
              >
                <Download size={14} /> Download Corpus (JSON)
              </button>
            </div>
          </div>

          <div className="admin-download-card">
            <div className="admin-download-icon">
              <ShieldCheck size={24} />
            </div>
            <div className="admin-download-info">
              <h3>De-Identification Hash Mapping</h3>
              <p>Crosswalk key linking Participant Hashes (`pid_...`) with student emails and names for the principal investigator.</p>
              <button
                className="admin-download-btn"
                onClick={() => downloadAdminExport('hashmap', 'csv')}
              >
                <Download size={14} /> Download Hash Key (CSV)
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Sessions & Conversations Explorer ── */}
      <section className="admin-explorer-section">
        <div className="admin-section-header">
          <div>
            <h2 className="admin-section-title">Assessment Sessions & Dialogues</h2>
            <p className="admin-section-desc">
              Browse sessions recorded in Cloudflare D1. Click on any session to inspect all turns, utterances, and feedback.
            </p>
          </div>

          <div className="admin-filters-row">
            <div className="admin-search-wrap">
              <Search size={14} className="search-icon" />
              <input
                type="text"
                placeholder="Search by Hash, Name, or Email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="admin-search-input"
              />
              {searchQuery && (
                <button className="clear-search" onClick={() => setSearchQuery('')}>
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="admin-filter-group">
              <Filter size={14} />
              <select
                value={speechActFilter}
                onChange={(e) => setSpeechActFilter(e.target.value)}
                className="admin-select"
              >
                <option value="all">All Speech Acts</option>
                <option value="request">Request</option>
                <option value="refusal">Refusal</option>
                <option value="apology">Apology</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="admin-select"
              >
                <option value="all">All Statuses</option>
                <option value="completed">Completed (15/15)</option>
                <option value="in_progress">In-Progress</option>
              </select>
            </div>
          </div>
        </div>

        {/* Sessions Table */}
        <div className="admin-table-card">
          {loading ? (
            <div className="admin-loading-state">
              <RefreshCw size={24} className="spin" />
              <span>Loading Cloudflare D1 research data...</span>
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="admin-empty-state">
              <Database size={32} />
              <p>No assessment sessions found matching current filters.</p>
              {searchQuery && (
                <button className="admin-btn-link" onClick={() => setSearchQuery('')}>
                  Clear Search
                </button>
              )}
            </div>
          ) : (
            <div className="admin-table-responsive">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    <th>Participant ID (Hash)</th>
                    {showIdentifiableInfo && <th>Student Identity</th>}
                    <th>Session #</th>
                    <th>Status</th>
                    <th>Completed Turns</th>
                    <th>Average Score</th>
                    <th>Request / Refusal / Apology</th>
                    <th>Date & Time</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSessions.map((session) => {
                    const turns = session.turns || [];
                    const evaluatedCount = turns.filter((t: any) => t.feedback && t.response).length;
                    const isCompleted = session.status === 'completed';

                    return (
                      <tr
                        key={session.id}
                        className="admin-table-row"
                        onClick={() => setSelectedSession(session)}
                      >
                        <td>
                          <div className="admin-hash-cell">
                            <span className="admin-hash-code">{session.participantHash}</span>
                            <button
                              className="admin-copy-hash-btn"
                              onClick={(e) => handleCopyHash(session.participantHash, e)}
                              title="Copy Participant Hash"
                            >
                              {copiedHash === session.participantHash ? (
                                <Check size={12} className="text-green-500" />
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                          </div>
                        </td>

                        {showIdentifiableInfo && (
                          <td>
                            <div className="admin-ident-cell">
                              <span className="admin-ident-name">{session.studentName}</span>
                              <span className="admin-ident-email">{session.userEmail}</span>
                            </div>
                          </td>
                        )}

                        <td>
                          <span className="admin-badge-session">#{session.sessionNumber}</span>
                        </td>

                        <td>
                          <span
                            className={`admin-status-pill ${
                              isCompleted ? 'status-completed' : 'status-progress'
                            }`}
                          >
                            {isCompleted ? 'Completed' : 'In-Progress'}
                          </span>
                        </td>

                        <td>
                          <div className="admin-progress-cell">
                            <span className="admin-progress-text">
                              {evaluatedCount} / {turns.length || 15}
                            </span>
                            <div className="admin-mini-bar">
                              <div
                                className="admin-mini-fill"
                                style={{
                                  width: `${Math.round((evaluatedCount / (turns.length || 15)) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        </td>

                        <td>
                          <span className="admin-score-val">
                            {session.averageScore ? `${session.averageScore} / 10` : '—'}
                          </span>
                        </td>

                        <td>
                          <div className="admin-subscores-pill">
                            <span title="Request Average">Req: {session.requestAvgScore ?? '—'}</span>
                            <span className="divider">|</span>
                            <span title="Refusal Average">Ref: {session.refusalAvgScore ?? '—'}</span>
                            <span className="divider">|</span>
                            <span title="Apology Average">Apo: {session.apologyAvgScore ?? '—'}</span>
                          </div>
                        </td>

                        <td>
                          <div className="admin-time-cell">
                            <span>
                              {new Date(session.startedAt).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                            <span className="time-sub">
                              {new Date(session.startedAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </td>

                        <td>
                          <button
                            className="admin-inspect-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSession(session);
                            }}
                          >
                            <span>Inspect</span>
                            <ChevronRight size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* ── Interactive Session Inspection Modal ── */}
      {selectedSession && (
        <div className="admin-modal-overlay" onClick={() => setSelectedSession(null)}>
          <div className="admin-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div className="admin-modal-header-left">
                <span className="admin-modal-tag">Assessment Dialogue Inspector</span>
                <h3 className="admin-modal-title">
                  Session #{selectedSession.sessionNumber} — {selectedSession.participantHash}
                </h3>
                {showIdentifiableInfo && (
                  <p className="admin-modal-ident">
                    Student: {selectedSession.studentName} ({selectedSession.userEmail})
                  </p>
                )}
              </div>
              <button className="admin-modal-close-btn" onClick={() => setSelectedSession(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="admin-modal-body">
              {/* Summary Stats */}
              <div className="admin-modal-stats-bar">
                <div>
                  <span className="lbl">Status</span>
                  <span className="val">{selectedSession.status}</span>
                </div>
                <div>
                  <span className="lbl">Difficulty</span>
                  <span className="val">{selectedSession.difficultyLevel}</span>
                </div>
                <div>
                  <span className="lbl">Overall Average</span>
                  <span className="val highlight">{selectedSession.averageScore ?? 0} / 10</span>
                </div>
                <div>
                  <span className="lbl">Request Avg</span>
                  <span className="val">{selectedSession.requestAvgScore ?? 0}</span>
                </div>
                <div>
                  <span className="lbl">Refusal Avg</span>
                  <span className="val">{selectedSession.refusalAvgScore ?? 0}</span>
                </div>
                <div>
                  <span className="lbl">Apology Avg</span>
                  <span className="val">{selectedSession.apologyAvgScore ?? 0}</span>
                </div>
              </div>

              {/* Turn-by-Turn Dialogues */}
              <div className="admin-turns-container">
                <h4 className="admin-turns-heading">
                  15-Scenario Evaluated Interaction Turns ({(selectedSession.turns || []).length} Recorded)
                </h4>

                {(selectedSession.turns || []).length === 0 ? (
                  <p className="admin-empty-turns">No interaction turns saved for this session yet.</p>
                ) : (
                  (selectedSession.turns as AssessmentTurn[]).map((turn) => {
                    const speechAct = turn.scenario.speechAct;
                    return (
                      <div key={turn.slotIndex} className="admin-turn-card">
                        <div className="admin-turn-header">
                          <div className="admin-turn-badges">
                            <span className="admin-turn-num">Turn #{turn.slotIndex + 1}</span>
                            <span className={`admin-act-badge act-${speechAct}`}>
                              {speechAct.toUpperCase()}
                            </span>
                            <span className="admin-level-badge">{turn.scenario.level}</span>
                          </div>
                          {turn.responseTimeMs && (
                            <span className="admin-time-badge">
                              <Clock size={12} /> {Math.round(turn.responseTimeMs / 1000)}s response time
                            </span>
                          )}
                        </div>

                        <div className="admin-turn-scenario-box">
                          <h5 className="scenario-title">{turn.scenario.title}</h5>
                          <p className="scenario-context">
                            <strong>Pragmatic Context:</strong> {turn.scenario.context}
                          </p>
                          <p className="scenario-desc">{turn.scenario.description}</p>
                          <div className="scenario-prompt">
                            <strong>Question Prompt:</strong> {turn.scenario.promptQuestion}
                          </div>
                        </div>

                        {/* Student Utterance */}
                        <div className="admin-turn-response-box">
                          <span className="box-label">Student Utterance:</span>
                          <blockquote className="student-response-quote">
                            "{turn.response || '[No Response Recorded]'}"
                          </blockquote>
                        </div>

                        {/* AI Evaluation */}
                        {turn.feedback ? (
                          <div className="admin-turn-feedback-box">
                            <div className="feedback-top-bar">
                              <span className="score-badge">
                                Score: {turn.feedback.score} / 10
                              </span>
                              <span className={`rating-badge rating-${turn.feedback.rating.toLowerCase().replace(/\s+/g, '-')}`}>
                                {turn.feedback.rating}
                              </span>
                            </div>
                            <p className="feedback-summary">
                              <strong>Summary:</strong> {turn.feedback.summary}
                            </p>

                            {turn.feedback.strengths && turn.feedback.strengths.length > 0 && (
                              <div className="feedback-strengths">
                                <strong>Identified Strengths:</strong>
                                <ul>
                                  {turn.feedback.strengths.map((s, i) => (
                                    <li key={i}>{s}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {turn.feedback.improvements && turn.feedback.improvements.length > 0 && (
                              <div className="feedback-improvements">
                                <strong>Suggested Refinements:</strong>
                                <ul>
                                  {turn.feedback.improvements.map((imp, i) => (
                                    <li key={i}>{imp}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {turn.feedback.modelResponse && (
                              <div className="feedback-model">
                                <strong>Model Pragmatic Answer:</strong>
                                <blockquote>"{turn.feedback.modelResponse}"</blockquote>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="admin-turn-feedback-pending">
                            <span>AI Evaluation Pending or Unevaluated</span>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="admin-modal-footer">
              <button className="admin-modal-close-btn-bottom" onClick={() => setSelectedSession(null)}>
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
