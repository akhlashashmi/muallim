import React, { useState, useEffect, useMemo, useRef } from 'react';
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

  // Export menu dropdown
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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
          {/* Identity mask toggle */}
          <button
            type="button"
            className={`admin-clean-btn ${showIdentifiableInfo ? 'admin-clean-btn--active' : ''}`}
            onClick={() => setShowIdentifiableInfo(!showIdentifiableInfo)}
            title="Toggle between de-identified Participant Hashes and student names/emails"
          >
            {showIdentifiableInfo ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>{showIdentifiableInfo ? 'Mask Identities' : 'Reveal Identities'}</span>
          </button>

          {/* Export Dataset Dropdown */}
          <div className="export-dropdown-wrapper" ref={exportMenuRef}>
            <button
              type="button"
              className="admin-clean-btn admin-clean-btn--export"
              onClick={() => setExportMenuOpen((prev) => !prev)}
              aria-expanded={exportMenuOpen}
              title="Download research datasets (SPSS, R, CSV, Transcripts)"
            >
              <Download size={15} />
              <span>Export Datasets</span>
              <ChevronDown size={13} />
            </button>

            {exportMenuOpen && (
              <div className="export-dropdown-card" role="menu">
                <div className="export-menu-header">Research Data Export Formats</div>
                <button
                  type="button"
                  className="export-menu-item"
                  onClick={() => {
                    downloadAdminExport('slots', 'csv');
                    setExportMenuOpen(false);
                  }}
                >
                  <FileSpreadsheet size={15} className="text-emerald" />
                  <div className="export-menu-item-text">
                    <span className="export-menu-item-title">SPSS / R Turns Matrix</span>
                    <span className="export-menu-item-sub">Turn-by-turn CSV with speech-act rubric scores</span>
                  </div>
                </button>
                <button
                  type="button"
                  className="export-menu-item"
                  onClick={() => {
                    downloadAdminExport('sessions', 'csv');
                    setExportMenuOpen(false);
                  }}
                >
                  <BarChart2 size={15} className="text-amber" />
                  <div className="export-menu-item-text">
                    <span className="export-menu-item-title">Session Summaries</span>
                    <span className="export-menu-item-sub">Session-level CSV with longitudinal learning deltas</span>
                  </div>
                </button>
                <button
                  type="button"
                  className="export-menu-item"
                  onClick={() => {
                    downloadAdminExport('transcripts', 'md');
                    setExportMenuOpen(false);
                  }}
                >
                  <FileText size={15} className="text-indigo" />
                  <div className="export-menu-item-text">
                    <span className="export-menu-item-title">Human Transcripts</span>
                    <span className="export-menu-item-sub">Markdown readable dialogues with evaluation</span>
                  </div>
                </button>
                <button
                  type="button"
                  className="export-menu-item"
                  onClick={() => {
                    downloadAdminExport('corpus', 'json');
                    setExportMenuOpen(false);
                  }}
                >
                  <Database size={15} className="text-cyan" />
                  <div className="export-menu-item-text">
                    <span className="export-menu-item-title">Full Database Corpus</span>
                    <span className="export-menu-item-sub">Hierarchical raw JSON of all sessions & turns</span>
                  </div>
                </button>
                <button
                  type="button"
                  className="export-menu-item"
                  onClick={() => {
                    downloadAdminExport('hashmap', 'csv');
                    setExportMenuOpen(false);
                  }}
                >
                  <ShieldCheck size={15} className="text-rose" />
                  <div className="export-menu-item-text">
                    <span className="export-menu-item-title">De-ID Key Crosswalk</span>
                    <span className="export-menu-item-sub">CSV crosswalk linking hashes to real identities</span>
                  </div>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="admin-clean-btn admin-clean-btn--refresh"
            onClick={loadData}
            disabled={loading}
            title="Refresh database records"
          >
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      <main className="admin-clean-content">
        {/* ── Metric Analytics Strip ── */}
        <section className="admin-clean-metrics-strip" aria-label="Research Metrics Overview">
          {/* Metric 1: Students */}
          <div className="admin-metric-card">
            <span className="metric-strip-label">Active Students</span>
            <div className="metric-card-value">
              <span className="metric-strip-num">{data?.metrics.totalParticipants ?? 0}</span>
              <span className="metric-badge-pill">Cohorts</span>
            </div>
            <span className="metric-subtext">De-identified participants</span>
          </div>

          {/* Metric 2: Sessions */}
          <div className="admin-metric-card">
            <span className="metric-strip-label">Total Sessions</span>
            <div className="metric-card-value">
              <span className="metric-strip-num">{data?.metrics.totalSessions ?? 0}</span>
              <span className="metric-badge-pill">15-Turn Runs</span>
            </div>
            <span className="metric-subtext">Assessment attempts recorded</span>
          </div>

          {/* Metric 3: Evaluated Turns */}
          <div className="admin-metric-card">
            <span className="metric-strip-label">Evaluated Turns</span>
            <div className="metric-card-value">
              <span className="metric-strip-num">{data?.metrics.totalEvaluatedTurns ?? 0}</span>
              <span className="metric-badge-pill">SPSS & R Ready</span>
            </div>
            <span className="metric-subtext">Pragmatic speech act turns</span>
          </div>

          {/* Metric 4: Mean Score / Cohort Gain */}
          <div className="admin-metric-card">
            <span className="metric-strip-label">
              {cohortGain !== null ? 'Cohort Learning Delta (Δ)' : 'Mean Rubric Score'}
            </span>
            <div className="metric-card-value">
              {cohortGain !== null ? (
                <>
                  <span className="metric-strip-num text-emerald">
                    +{cohortGain}
                    <small style={{ fontSize: '15px', fontWeight: 600 }}> pts</small>
                  </span>
                  <span className="metric-badge-pill badge-gain">
                    Baseline → Latest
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
                ? 'Mean score improvement across attempts'
                : 'Mean pragmatic appropriateness score'}
            </span>
          </div>
        </section>

        {/* ── View Navigation Tabs ── */}
        <section className="admin-view-tabs-section">
          <div className="admin-tab-nav" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'participants'}
              className={`admin-tab-btn ${activeTab === 'participants' ? 'admin-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('participants')}
            >
              <Users size={15} />
              <span>Student Progress & Trajectories</span>
              <span className="admin-tab-badge">{allParticipantRecords.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sessions'}
              className={`admin-tab-btn ${activeTab === 'sessions' ? 'admin-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('sessions')}
            >
              <Layers size={15} />
              <span>All Assessment Sessions</span>
              <span className="admin-tab-badge">{data?.sessions?.length ?? 0}</span>
            </button>
          </div>
        </section>

        {/* ── TAB 1: PARTICIPANTS & PROGRESS OVER TIME (Longitudinal Data Table) ── */}
        {activeTab === 'participants' && (
          <section className="admin-clean-table-section">
            {/* Filter and Search Bar */}
            <div className="admin-table-filters-row">
              <div className="table-search-box">
                <Search size={14} />
                <input
                  type="text"
                  placeholder="Search student hash, email, or name…"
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
                  <span className="filter-selector-label">Sort:</span>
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

            {/* Table Wrap */}
            <div className="admin-table-wrap">
              <table className="admin-data-table participant-longitudinal-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px', paddingLeft: '16px' }}></th>
                    <th>Student / Participant</th>
                    <th>Sessions</th>
                    <th>Baseline → Latest</th>
                    <th>Learning Gain (Δ)</th>
                    <th>Mean Score</th>
                    <th>Last Active</th>
                    <th style={{ textAlign: 'right', paddingRight: '20px' }}>Trajectory</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="table-loading-cell">
                        <RefreshCw size={20} className="spin text-brand" />
                        <span>Loading longitudinal student progress data from Cloudflare D1…</span>
                      </td>
                    </tr>
                  ) : paginatedParticipants.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="table-empty-cell">
                        No student records found matching "{participantSearch}".
                      </td>
                    </tr>
                  ) : (
                    paginatedParticipants.map((p) => {
                      const isExpanded = expandedParticipants.has(p.participantHash);

                      return (
                        <React.Fragment key={p.participantHash}>
                          <tr
                            className={`admin-table-row ${isExpanded ? 'admin-table-row--expanded' : ''}`}
                            onClick={() => toggleParticipantExpand(p.participantHash)}
                            style={{ cursor: 'pointer' }}
                          >
                            {/* Toggle Arrow */}
                            <td style={{ paddingLeft: '16px', width: '40px' }}>
                              <button
                                type="button"
                                className={`participant-expand-icon-btn ${isExpanded ? 'icon-rotated' : ''}`}
                                aria-label={isExpanded ? 'Collapse' : 'Expand'}
                              >
                                <ChevronRight size={15} />
                              </button>
                            </td>

                            {/* Participant Identity */}
                            <td>
                              <div className="participant-id-cell">
                                <div className="participant-hash-wrap">
                                  <code className="participant-hash-code">{p.participantHash}</code>
                                  <button
                                    type="button"
                                    className="copy-hash-btn"
                                    onClick={(e) => handleCopyHash(p.participantHash, e)}
                                    title="Copy hash"
                                  >
                                    {copiedHash === p.participantHash ? (
                                      <Check size={12} className="text-success" />
                                    ) : (
                                      <Copy size={12} />
                                    )}
                                  </button>
                                </div>
                                {showIdentifiableInfo && (
                                  <span className="participant-real-name">
                                    {p.studentName} ({p.userEmail})
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Sessions */}
                            <td>
                              <span className="sessions-count-text">
                                <strong>{p.totalSessions}</strong> <small>({p.completedSessions} done)</small>
                              </span>
                            </td>

                            {/* Baseline -> Latest */}
                            <td>
                              {p.baselineScore !== null && p.latestScore !== null ? (
                                <div className="baseline-latest-cell">
                                  <span>{p.baselineScore.toFixed(1)}</span>
                                  <ArrowRight size={12} className="text-muted" />
                                  <strong>{p.latestScore.toFixed(1)}</strong>
                                </div>
                              ) : (
                                <span className="text-muted">Awaiting Eval</span>
                              )}
                            </td>

                            {/* Learning Gain Delta */}
                            <td>
                              {p.scoreDelta !== null ? (
                                <span
                                  className={`gain-badge ${
                                    p.scoreDelta > 0
                                      ? 'gain-positive'
                                      : p.scoreDelta < 0
                                      ? 'gain-negative'
                                      : 'gain-neutral'
                                  }`}
                                >
                                  {p.scoreDelta > 0 ? (
                                    <ArrowUpRight size={11} />
                                  ) : p.scoreDelta < 0 ? (
                                    <ArrowDownRight size={11} />
                                  ) : null}
                                  {p.scoreDelta >= 0 ? `+${p.scoreDelta}` : p.scoreDelta} pts
                                  {p.percentImprovement !== null && ` (${p.scoreDelta >= 0 ? '+' : ''}${p.percentImprovement}%)`}
                                </span>
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>

                            {/* Mean Score */}
                            <td>
                              {p.averageScore !== null ? (
                                <div className="mean-score-cell">
                                  <strong>{p.averageScore.toFixed(1)}</strong>
                                  <small>/10</small>
                                </div>
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>

                            {/* Last Active */}
                            <td className="date-cell">{p.lastActiveDate}</td>

                            {/* Action Button */}
                            <td style={{ textAlign: 'right', paddingRight: '20px' }}>
                              <span className="table-row-action-link">
                                {isExpanded ? 'Hide' : 'View Trajectory'}
                              </span>
                            </td>
                          </tr>

                          {/* Expanded Trajectory Tray */}
                          {isExpanded && (
                            <tr className="participant-tray-row">
                              <td colSpan={8} className="participant-tray-cell">
                                <div className="participant-tray-content">
                                  {/* Milestones Strip */}
                                  <div className="tray-milestones-bar">
                                    <div className="tray-milestone">
                                      <span className="tray-milestone-label">Baseline (Session 1)</span>
                                      <span className="tray-milestone-val">
                                        {p.baselineScore !== null ? `${p.baselineScore.toFixed(1)} / 10` : '—'}
                                      </span>
                                    </div>
                                    <div className="tray-milestone">
                                      <span className="tray-milestone-label">Latest Evaluated</span>
                                      <span className="tray-milestone-val">
                                        {p.latestScore !== null ? `${p.latestScore.toFixed(1)} / 10` : '—'}
                                      </span>
                                    </div>
                                    <div className="tray-milestone">
                                      <span className="tray-milestone-label">Peak Performance</span>
                                      <span className="tray-milestone-val">
                                        {p.peakScore !== null ? `${p.peakScore.toFixed(1)} / 10` : '—'}
                                      </span>
                                    </div>
                                    <div className="tray-milestone">
                                      <span className="tray-milestone-label">Net Learning Gain (Δ)</span>
                                      <span
                                        className={`tray-milestone-val ${
                                          p.scoreDelta !== null && p.scoreDelta > 0 ? 'text-emerald' : ''
                                        }`}
                                      >
                                        {p.scoreDelta !== null ? `${p.scoreDelta >= 0 ? '+' : ''}${p.scoreDelta} pts` : '—'}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Visual Progress Over Time SVG Chart */}
                                  <ParticipantProgressChart
                                    sessions={p.sessions}
                                    participantHash={p.participantHash}
                                  />

                                  {/* Session Runs Sub-table */}
                                  <div className="tray-sessions-section">
                                    <div className="tray-sessions-head">
                                      <Calendar size={13} />
                                      <span>Assessment History & Dialogue Runs</span>
                                    </div>

                                    <table className="tray-sessions-subtable">
                                      <thead>
                                        <tr>
                                          <th>Run #</th>
                                          <th>Date</th>
                                          <th>Level</th>
                                          <th>Turns</th>
                                          <th>Request</th>
                                          <th>Refusal</th>
                                          <th>Apology</th>
                                          <th>Overall</th>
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
                                                  <span
                                                    className={`status-dot ${
                                                      isDone ? 'status-dot--done' : 'status-dot--active'
                                                    }`}
                                                  />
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
                                                  <strong>
                                                    {sess.overallScore !== null ? sess.overallScore.toFixed(1) : '—'}
                                                  </strong>
                                                  <span>/10</span>
                                                </div>
                                              </td>
                                              <td style={{ textAlign: 'right' }}>
                                                <button
                                                  type="button"
                                                  className="inspect-dialogue-btn"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedSession(sess);
                                                  }}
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
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Universal Pagination */}
            <AdminPagination
              currentPage={participantPage}
              totalItems={filteredParticipants.length}
              pageSize={participantPageSize}
              onPageChange={setParticipantPage}
              onPageSizeChange={(newSize) => {
                setParticipantPageSize(newSize);
                setParticipantPage(1);
              }}
              itemLabel="students"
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
