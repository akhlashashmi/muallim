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
  ChevronDown,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
  Sparkles,
  BarChart2,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Clock,
  BookOpen,
} from 'lucide-react';
import type { AdminResearchData } from '../types/api';
import { fetchAllAdminResearchData, downloadAdminExport } from '../lib/cloud-client';
import { buildParticipantProgressList, type ParticipantProgressRecord } from '../lib/student-progress';
import { ParticipantProgressChart } from './ParticipantProgressChart';
import { AdminPagination } from './AdminPagination';

interface AdminResearchDataPageProps {
  onBackToApp?: () => void;
}

export const AdminResearchDataPage: React.FC<AdminResearchDataPageProps> = () => {
  const [data, setData] = useState<AdminResearchData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Tab navigation: 'participants' | 'sessions'
  const [activeTab, setActiveTab] = useState<'participants' | 'sessions'>('participants');

  // De-identification mask toggle
  const [showIdentifiableInfo, setShowIdentifiableInfo] = useState<boolean>(false);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  // Modal inspection
  const [selectedSession, setSelectedSession] = useState<any | null>(null);

  // ── Participants View State ──
  const [participantSearch, setParticipantSearch] = useState<string>('');
  const [participantSort, setParticipantSort] = useState<'recent' | 'gain' | 'score' | 'sessions'>('recent');
  const [expandedParticipants, setExpandedParticipants] = useState<Set<string>>(new Set());
  const [participantPage, setParticipantPage] = useState<number>(1);
  const [participantPageSize, setParticipantPageSize] = useState<number>(10);

  // ── All Sessions View State ──
  const [sessionsSearch, setSessionsSearch] = useState<string>('');
  const [sessionsStatusFilter, setSessionsStatusFilter] = useState<string>('all');
  const [sessionsPage, setSessionsPage] = useState<number>(1);
  const [sessionsPageSize, setSessionsPageSize] = useState<number>(10);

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

  const toggleParticipantExpand = (hash: string) => {
    setExpandedParticipants((prev) => {
      const next = new Set(prev);
      if (next.has(hash)) {
        next.delete(hash);
      } else {
        next.add(hash);
      }
      return next;
    });
  };

  // ── Process Participant Progress Records ──
  const allParticipantRecords = useMemo(() => {
    return buildParticipantProgressList(data);
  }, [data]);

  // Filter & Sort Participants
  const filteredParticipants = useMemo(() => {
    return allParticipantRecords
      .filter((p) => {
        const q = participantSearch.trim().toLowerCase();
        if (!q) return true;
        return (
          p.participantHash.toLowerCase().includes(q) ||
          p.userEmail.toLowerCase().includes(q) ||
          p.studentName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (participantSort === 'gain') {
          return (b.scoreDelta || -999) - (a.scoreDelta || -999);
        }
        if (participantSort === 'score') {
          return (b.averageScore || 0) - (a.averageScore || 0);
        }
        if (participantSort === 'sessions') {
          return b.totalSessions - a.totalSessions;
        }
        // default 'recent': by lastActiveDate / session count
        return b.totalSessions - a.totalSessions;
      });
  }, [allParticipantRecords, participantSearch, participantSort]);

  // Paginated Participants
  const paginatedParticipants = useMemo(() => {
    const start = (participantPage - 1) * participantPageSize;
    return filteredParticipants.slice(start, start + participantPageSize);
  }, [filteredParticipants, participantPage, participantPageSize]);

  // ── Process All Sessions ──
  const filteredSessions = useMemo(() => {
    if (!data?.sessions) return [];
    return data.sessions.filter((s) => {
      const q = sessionsSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        s.participantHash.toLowerCase().includes(q) ||
        s.userEmail.toLowerCase().includes(q) ||
        s.studentName.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q);

      const matchesStatus = sessionsStatusFilter === 'all' || s.status === sessionsStatusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [data, sessionsSearch, sessionsStatusFilter]);

  // Paginated Sessions
  const paginatedSessions = useMemo(() => {
    const start = (sessionsPage - 1) * sessionsPageSize;
    return filteredSessions.slice(start, start + sessionsPageSize);
  }, [filteredSessions, sessionsPage, sessionsPageSize]);

  // Reset page when search or filter changes
  useEffect(() => {
    setParticipantPage(1);
  }, [participantSearch, participantSort]);

  useEffect(() => {
    setSessionsPage(1);
  }, [sessionsSearch, sessionsStatusFilter]);

  // Overall Cohort Learning Gain Metric
  const cohortGain = useMemo(() => {
    const multiSessionParticipants = allParticipantRecords.filter(
      (p) => p.scoreDelta !== null && p.totalSessions > 1
    );
    if (multiSessionParticipants.length === 0) return null;
    const avgGain =
      multiSessionParticipants.reduce((acc, p) => acc + (p.scoreDelta || 0), 0) /
      multiSessionParticipants.length;
    return Number(avgGain.toFixed(1));
  }, [allParticipantRecords]);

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
              Longitudinal student progress tracking, empirical speech-act assessment dataset & SPSS / R export pipeline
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
        {/* ── Metric Analytics Cards ── */}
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

          {/* Card 4: Mean Pragmatic Score / Learning Gain */}
          <div className="admin-metric-card card--amber">
            <div className="metric-card-top">
              <span className="metric-strip-label">
                {cohortGain !== null ? 'Cohort Learning Gain' : 'Mean Pragmatic Score'}
              </span>
              <div className="metric-icon-wrap icon-amber">
                {cohortGain !== null ? <TrendingUp size={18} /> : <Award size={18} />}
              </div>
            </div>
            <div className="metric-card-value">
              {cohortGain !== null ? (
                <>
                  <span className="metric-strip-num text-emerald">
                    +{cohortGain}
                    <small style={{ fontSize: '15px', fontWeight: 600 }}> pts</small>
                  </span>
                  <span className="metric-badge-pill" style={{ background: '#ecfdf5', color: '#059669' }}>
                    Δ Baseline $\rightarrow$ Latest
                  </span>
                </>
              ) : (
                <>
                  <span className="metric-strip-num">
                    {data?.metrics.averageScoreOverall ? `${data.metrics.averageScoreOverall}` : '—'}
                    <span className="metric-denom">/10</span>
                  </span>
                  <span className="metric-badge-pill">Rubric Avg</span>
                </>
              )}
            </div>
            <span className="metric-subtext">
              {cohortGain !== null
                ? 'Average score improvement across cohorts'
                : 'Mean pragmatic appropriateness score'}
            </span>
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

        {/* ── Primary Dual-View Navigation Tabs ── */}
        <section className="admin-view-tabs-section">
          <div className="admin-tab-nav" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'participants'}
              className={`admin-tab-btn ${activeTab === 'participants' ? 'admin-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('participants')}
            >
              <Users size={16} />
              <span>Participants & Progress Over Time</span>
              <span className="admin-tab-badge">{allParticipantRecords.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sessions'}
              className={`admin-tab-btn ${activeTab === 'sessions' ? 'admin-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('sessions')}
            >
              <Layers size={16} />
              <span>All Recorded Sessions</span>
              <span className="admin-tab-badge">{data?.sessions?.length ?? 0}</span>
            </button>
          </div>
        </section>

        {/* ── TAB 1: PARTICIPANTS & PROGRESS OVER TIME ── */}
        {activeTab === 'participants' && (
          <section className="admin-participants-section">
            {/* Filter and Search Bar */}
            <div className="admin-table-filters-row">
              <div className="table-search-box">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Search participant hash, email, or name…"
                  value={participantSearch}
                  onChange={(e) => setParticipantSearch(e.target.value)}
                />
                {participantSearch && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    onClick={() => setParticipantSearch('')}
                    title="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="table-filter-group">
                <div className="filter-pill-selector">
                  <span className="filter-selector-label">Sort By:</span>
                  <select
                    value={participantSort}
                    onChange={(e) => setParticipantSort(e.target.value as any)}
                    className="filter-select-modern"
                  >
                    <option value="recent">Most Sessions / Recent</option>
                    <option value="gain">Highest Learning Gain (Δ)</option>
                    <option value="score">Highest Average Score</option>
                    <option value="sessions">Most Sessions Attempted</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Participants Expansion Cards List */}
            <div className="participants-cards-container">
              {loading ? (
                <div className="admin-loading-card">
                  <RefreshCw size={24} className="spin text-brand" />
                  <p>Loading longitudinal student progress data from Cloudflare D1…</p>
                </div>
              ) : paginatedParticipants.length === 0 ? (
                <div className="admin-empty-card">
                  <p>No participant records found matching your search.</p>
                </div>
              ) : (
                paginatedParticipants.map((p) => {
                  const isExpanded = expandedParticipants.has(p.participantHash);

                  return (
                    <div
                      key={p.participantHash}
                      className={`participant-expansion-card ${isExpanded ? 'participant-expansion-card--open' : ''}`}
                    >
                      {/* Expansion Header */}
                      <div
                        className="participant-card-header"
                        onClick={() => toggleParticipantExpand(p.participantHash)}
                        role="button"
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleParticipantExpand(p.participantHash);
                          }
                        }}
                      >
                        <div className="participant-header-left">
                          <button
                            type="button"
                            className="participant-expand-toggle-btn"
                            aria-label={isExpanded ? 'Collapse participant details' : 'Expand participant details'}
                          >
                            {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                          </button>

                          <div className="participant-id-col">
                            <div className="participant-badge-row">
                              <code className="participant-hash-code" title="De-identified Participant Hash">
                                {p.participantHash}
                              </code>
                              <button
                                type="button"
                                className="copy-hash-btn"
                                onClick={(e) => handleCopyHash(p.participantHash, e)}
                                title="Copy Participant Hash"
                              >
                                {copiedHash === p.participantHash ? (
                                  <Check size={12} className="text-success" />
                                ) : (
                                  <Copy size={12} />
                                )}
                              </button>
                            </div>

                            {showIdentifiableInfo && (
                              <span className="real-identity-hint">
                                {p.studentName} ({p.userEmail})
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Middle Stats Chips */}
                        <div className="participant-header-stats">
                          {/* Sessions count */}
                          <div className="participant-stat-pill sessions-pill">
                            <span className="stat-pill-label">Sessions</span>
                            <span className="stat-pill-val">
                              {p.totalSessions} <small>({p.completedSessions} complete)</small>
                            </span>
                          </div>

                          {/* Longitudinal Score Trajectory */}
                          {p.baselineScore !== null && p.latestScore !== null ? (
                            <div className="participant-stat-pill trajectory-pill">
                              <span className="stat-pill-label">Progress Trajectory</span>
                              <div className="trajectory-values">
                                <span className="baseline-val">{p.baselineScore.toFixed(1)}</span>
                                <ArrowRight size={12} className="trajectory-arrow" />
                                <span className="latest-val">{p.latestScore.toFixed(1)}</span>
                                {p.scoreDelta !== null && (
                                  <span
                                    className={`delta-badge ${p.scoreDelta >= 0 ? 'delta-positive' : 'delta-negative'}`}
                                  >
                                    {p.scoreDelta >= 0 ? (
                                      <ArrowUpRight size={12} />
                                    ) : (
                                      <ArrowDownRight size={12} />
                                    )}
                                    {p.scoreDelta >= 0 ? `+${p.scoreDelta}` : p.scoreDelta}
                                    {p.percentImprovement !== null && ` (${p.scoreDelta >= 0 ? '+' : ''}${p.percentImprovement}%)`}
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="participant-stat-pill">
                              <span className="stat-pill-label">Status</span>
                              <span className="stat-pill-val text-muted">Awaiting Evaluation</span>
                            </div>
                          )}

                          {/* Mean Score */}
                          <div className="participant-stat-pill score-pill">
                            <span className="stat-pill-label">Mean Score</span>
                            <span className="stat-pill-val">
                              {p.averageScore !== null ? (
                                <>
                                  <strong>{p.averageScore.toFixed(1)}</strong>
                                  <small>/10</small>
                                </>
                              ) : (
                                '—'
                              )}
                            </span>
                          </div>

                          {/* Activity date range */}
                          <div className="participant-stat-pill date-pill">
                            <span className="stat-pill-label">Activity Range</span>
                            <span className="stat-pill-val" title={`First active: ${p.firstActiveDate}`}>
                              {p.lastActiveDate}
                            </span>
                          </div>
                        </div>

                        {/* View Action Indicator */}
                        <div className="participant-header-action">
                          <span className="view-details-text">
                            {isExpanded ? 'Hide Details' : 'View Progress'}
                          </span>
                        </div>
                      </div>

                      {/* Expanded Content: Graph & Session History */}
                      {isExpanded && (
                        <div className="participant-card-body">
                          {/* 1. Visual Progress Over Time Chart */}
                          <ParticipantProgressChart
                            sessions={p.sessions}
                            participantHash={p.participantHash}
                          />

                          {/* 2. Longitudinal Milestones Summary */}
                          <div className="longitudinal-milestones-row">
                            <div className="milestone-box">
                              <span className="milestone-label">Baseline Score (Session 1)</span>
                              <span className="milestone-val">
                                {p.baselineScore !== null ? `${p.baselineScore.toFixed(1)} / 10` : '—'}
                              </span>
                            </div>
                            <div className="milestone-box">
                              <span className="milestone-label">Latest Score</span>
                              <span className="milestone-val">
                                {p.latestScore !== null ? `${p.latestScore.toFixed(1)} / 10` : '—'}
                              </span>
                            </div>
                            <div className="milestone-box">
                              <span className="milestone-label">Peak Performance</span>
                              <span className="milestone-val">
                                {p.peakScore !== null ? `${p.peakScore.toFixed(1)} / 10` : '—'}
                              </span>
                            </div>
                            <div className="milestone-box">
                              <span className="milestone-label">Net Learning Gain (Δ)</span>
                              <span
                                className={`milestone-val ${p.scoreDelta !== null && p.scoreDelta >= 0 ? 'text-emerald' : ''}`}
                              >
                                {p.scoreDelta !== null ? `${p.scoreDelta >= 0 ? '+' : ''}${p.scoreDelta} points` : '—'}
                              </span>
                            </div>
                          </div>

                          {/* 3. Chronological Sessions Timeline */}
                          <div className="participant-sessions-timeline">
                            <h5 className="timeline-heading">
                              <Calendar size={14} />
                              <span>Session History & Protocol Runs</span>
                            </h5>

                            <div className="timeline-sessions-table-wrap">
                              <table className="timeline-table">
                                <thead>
                                  <tr>
                                    <th>Session #</th>
                                    <th>Date</th>
                                    <th>Level</th>
                                    <th>Turns Progress</th>
                                    <th>Request Score</th>
                                    <th>Refusal Score</th>
                                    <th>Apology Score</th>
                                    <th>Overall Score</th>
                                    <th style={{ textAlign: 'right' }}>Dialogue</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {p.sessions.map((sess) => {
                                    const isDone = sess.status === 'completed' || sess.turnsCompleted === 15;
                                    return (
                                      <tr key={sess.id}>
                                        <td>
                                          <div className="session-number-pill">
                                            <span className={`status-dot ${isDone ? 'status-dot--done' : 'status-dot--active'}`} />
                                            <span>Session #{sess.sessionNumber}</span>
                                          </div>
                                        </td>
                                        <td className="date-cell">{sess.formattedDate}</td>
                                        <td>
                                          <span className="level-badge">{sess.difficultyLevel}</span>
                                        </td>
                                        <td>
                                          <span className="turns-text">
                                            <strong>{sess.turnsCompleted}</strong> / 15
                                          </span>
                                        </td>
                                        <td>
                                          <span className="score-act-chip req">
                                            {sess.requestScore !== null ? sess.requestScore.toFixed(1) : '—'}
                                          </span>
                                        </td>
                                        <td>
                                          <span className="score-act-chip ref">
                                            {sess.refusalScore !== null ? sess.refusalScore.toFixed(1) : '—'}
                                          </span>
                                        </td>
                                        <td>
                                          <span className="score-act-chip apo">
                                            {sess.apologyScore !== null ? sess.apologyScore.toFixed(1) : '—'}
                                          </span>
                                        </td>
                                        <td>
                                          <div className="overall-score-pill">
                                            <strong>{sess.overallScore !== null ? sess.overallScore.toFixed(1) : '—'}</strong>
                                            <span>/10</span>
                                          </div>
                                        </td>
                                        <td style={{ textAlign: 'right' }}>
                                          <button
                                            type="button"
                                            className="inspect-dialogue-btn"
                                            onClick={() => setSelectedSession(sess)}
                                          >
                                            <span>Inspect</span>
                                            <ChevronRight size={13} />
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Participants Universal Pagination */}
            <AdminPagination
              currentPage={participantPage}
              totalItems={filteredParticipants.length}
              pageSize={participantPageSize}
              onPageChange={setParticipantPage}
              onPageSizeChange={(newSize) => {
                setParticipantPageSize(newSize);
                setParticipantPage(1);
              }}
              itemLabel="participants"
            />
          </section>
        )}

        {/* ── TAB 2: ALL RECORDED SESSIONS ── */}
        {activeTab === 'sessions' && (
          <section className="admin-clean-table-section">
            {/* Streamlined Search and Status Filters */}
            <div className="admin-table-filters-row">
              <div className="table-search-box">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Search participant hash, email, or session ID…"
                  value={sessionsSearch}
                  onChange={(e) => setSessionsSearch(e.target.value)}
                />
                {sessionsSearch && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    onClick={() => setSessionsSearch('')}
                    title="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="table-filter-group">
                <div className="filter-pill-selector">
                  <span className="filter-selector-label">Status:</span>
                  <select
                    value={sessionsStatusFilter}
                    onChange={(e) => setSessionsStatusFilter(e.target.value)}
                    className="filter-select-modern"
                  >
                    <option value="all">All Statuses</option>
                    <option value="completed">Completed (15/15)</option>
                    <option value="in_progress">In Progress</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Sessions Table */}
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
                        <RefreshCw size={22} className="spin text-brand" />
                        <span>Loading empirical research records from Cloudflare D1…</span>
                      </td>
                    </tr>
                  ) : paginatedSessions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="table-empty-cell">
                        <span>No assessment records found matching your filters.</span>
                      </td>
                    </tr>
                  ) : (
                    paginatedSessions.map((session) => {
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

            {/* Sessions Universal Pagination */}
            <AdminPagination
              currentPage={sessionsPage}
              totalItems={filteredSessions.length}
              pageSize={sessionsPageSize}
              onPageChange={setSessionsPage}
              onPageSizeChange={(newSize) => {
                setSessionsPageSize(newSize);
                setSessionsPage(1);
              }}
              itemLabel="sessions"
            />
          </section>
        )}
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
