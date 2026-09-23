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
  Activity,
  AlertTriangle,
  Server,
  Zap,
  Terminal,
} from 'lucide-react';
import type { AdminResearchData, SystemLogEntry, SystemAnalyticsSummary } from '../types/api';
import { fetchAllAdminResearchData, downloadAdminExport } from '../lib/cloud-client';
import { fetchAdminLogs, fetchAdminAnalytics } from '../lib/telemetry';
import { buildParticipantProgressList, type ParticipantProgressRecord } from '../lib/student-progress';
import { ParticipantProgressChart } from './ParticipantProgressChart';
import { AdminPagination } from './AdminPagination';

interface AdminResearchDataPageProps {
  onBackToApp?: () => void;
}

export const AdminResearchDataPage: React.FC<AdminResearchDataPageProps> = () => {
  const [data, setData] = useState<AdminResearchData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Tab navigation: 'participants' | 'sessions' | 'telemetry'
  const [activeTab, setActiveTab] = useState<'participants' | 'sessions' | 'telemetry'>('participants');

  // Telemetry & Cloudflare Analytics State (0 D1 Writes)
  const [telemetryLogs, setTelemetryLogs] = useState<SystemLogEntry[]>([]);
  const [telemetryAnalytics, setTelemetryAnalytics] = useState<SystemAnalyticsSummary | null>(null);
  const [telemetryLoading, setTelemetryLoading] = useState<boolean>(false);
  const [telemetryLevelFilter, setTelemetryLevelFilter] = useState<string>('ALL');
  const [telemetryCategoryFilter, setTelemetryCategoryFilter] = useState<string>('ALL');
  const [telemetrySearch, setTelemetrySearch] = useState<string>('');
  const [selectedLogEntry, setSelectedLogEntry] = useState<SystemLogEntry | null>(null);
  const [copiedLogJson, setCopiedLogJson] = useState<boolean>(false);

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

  const loadTelemetry = async () => {
    setTelemetryLoading(true);
    const [logsRes, analyticsRes] = await Promise.all([
      fetchAdminLogs({
        level: telemetryLevelFilter,
        category: telemetryCategoryFilter,
        search: telemetrySearch,
        limit: 100,
      }),
      fetchAdminAnalytics(),
    ]);
    setTelemetryLogs(logsRes.logs);
    setTelemetryAnalytics(analyticsRes);
    setTelemetryLoading(false);
  };

  useEffect(() => {
    loadData();
    loadTelemetry();
  }, []);

  useEffect(() => {
    if (activeTab === 'telemetry') {
      loadTelemetry();
    }
  }, [activeTab, telemetryLevelFilter, telemetryCategoryFilter, telemetrySearch]);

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
                <button
                  type="button"
                  className="export-menu-item"
                  onClick={() => {
                    downloadAdminExport('logs', 'csv');
                    setExportMenuOpen(false);
                  }}
                >
                  <Activity size={15} style={{ color: '#f97316' }} />
                  <div className="export-menu-item-text">
                    <span className="export-menu-item-title">Diagnostic Logs (CSV)</span>
                    <span className="export-menu-item-sub">Cloudflare telemetry logs & events (0 D1 writes)</span>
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

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'telemetry'}
              className={`admin-tab-btn ${activeTab === 'telemetry' ? 'admin-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('telemetry')}
            >
              <Activity size={15} />
              <span>System Health & Cloudflare Analytics</span>
              {telemetryAnalytics?.summary?.errors24h ? (
                <span className="admin-tab-badge admin-tab-badge--error">
                  {telemetryAnalytics.summary.errors24h}
                </span>
              ) : (
                <span className="admin-tab-badge" style={{ background: '#ecfdf5', color: '#059669' }}>
                  ✓ 0 D1
                </span>
              )}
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
                                  className={`gain-badge ${p.scoreDelta > 0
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
                                        className={`tray-milestone-val ${p.scoreDelta !== null && p.scoreDelta > 0 ? 'text-emerald' : ''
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
                                                    className={`status-dot ${isDone ? 'status-dot--done' : 'status-dot--active'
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

        {/* ── TAB 3: SYSTEM HEALTH & CLOUDFLARE ANALYTICS (0 D1 Writes) ── */}
        {activeTab === 'telemetry' && (
          <section className="telemetry-dashboard-container">
            {/* Cloudflare Analytics Engine Banner */}
            <div className="telemetry-engine-strip">
              <div className="telemetry-engine-left">
                <div className="telemetry-engine-icon">⚡</div>
                <div>
                  <div className="telemetry-engine-title">Cloudflare Workers Analytics Engine</div>
                  <div className="telemetry-engine-subtitle">
                    Production error tracking, AI pipeline health & runtime observability (Dataset: <code>speech_acts_telemetry</code>)
                  </div>
                </div>
              </div>
              <div className="telemetry-engine-pills">
                <span className="engine-pill engine-pill--quota">
                  <Zap size={13} />
                  <span>10,000,000 Free Events/mo</span>
                </span>
                <span className="engine-pill engine-pill--d1safe">
                  <CheckCircle2 size={13} />
                  <span>0 D1 Writes Consumed</span>
                </span>
              </div>
            </div>

            {/* Telemetry KPIs Grid */}
            <div className="telemetry-kpis-grid">
              {/* KPI 1: System Health */}
              <div className="telemetry-kpi-card">
                <div className="telemetry-kpi-header">
                  <span className="telemetry-kpi-title">System Status</span>
                  <span className={`telemetry-health-pill telemetry-health-pill--${telemetryAnalytics?.health || 'healthy'}`}>
                    <span className="telemetry-health-dot" />
                    <span>{telemetryAnalytics?.health || 'Healthy'}</span>
                  </span>
                </div>
                <div className="telemetry-kpi-main-val">
                  <span style={{ color: (telemetryAnalytics?.summary?.errors24h ?? 0) > 0 ? '#dc2626' : '#16a34a' }}>
                    {telemetryAnalytics?.summary?.errors24h ?? 0}
                  </span>
                  <small style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}> errors (24h)</small>
                </div>
                <span className="telemetry-kpi-subtext">
                  {telemetryAnalytics?.summary?.warnings24h ?? 0} warnings recorded
                </span>
              </div>

              {/* KPI 2: AI Scenario Generation */}
              <div className="telemetry-kpi-card">
                <div className="telemetry-kpi-header">
                  <span className="telemetry-kpi-title">AI Scenario Gen</span>
                  <Sparkles size={14} style={{ color: '#6366f1' }} />
                </div>
                <div className="telemetry-kpi-main-val">
                  <span>{telemetryAnalytics?.aiMetrics?.scenario?.successRate ?? 100}%</span>
                  <small style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}> success</small>
                </div>
                <span className="telemetry-kpi-subtext">
                  {telemetryAnalytics?.aiMetrics?.scenario?.success ?? 0} ok • {telemetryAnalytics?.aiMetrics?.scenario?.fallbackUsed ?? 0} fallbacks
                </span>
              </div>

              {/* KPI 3: AI Evaluation Pipeline */}
              <div className="telemetry-kpi-card">
                <div className="telemetry-kpi-header">
                  <span className="telemetry-kpi-title">AI Evaluations</span>
                  <Award size={14} style={{ color: '#059669' }} />
                </div>
                <div className="telemetry-kpi-main-val">
                  <span>{telemetryAnalytics?.aiMetrics?.evaluation?.successRate ?? 100}%</span>
                  <small style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}> success</small>
                </div>
                <span className="telemetry-kpi-subtext">
                  {telemetryAnalytics?.aiMetrics?.evaluation?.success ?? 0} evaluations • {telemetryAnalytics?.aiMetrics?.evaluation?.failed ?? 0} failed
                </span>
              </div>

              {/* KPI 4: Audio Calling Health */}
              <div className="telemetry-kpi-card">
                <div className="telemetry-kpi-header">
                  <span className="telemetry-kpi-title">Live Voice Calls</span>
                  <Activity size={14} style={{ color: '#f59e0b' }} />
                </div>
                <div className="telemetry-kpi-main-val">
                  <span>{telemetryAnalytics?.audioMetrics?.connected ?? 0}</span>
                  <small style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}> connected</small>
                </div>
                <span className="telemetry-kpi-subtext">
                  {telemetryAnalytics?.audioMetrics?.started ?? 0} started • {telemetryAnalytics?.audioMetrics?.failed ?? 0} issues
                </span>
              </div>
            </div>

            {/* Top Production Errors (if any exist) */}
            {telemetryAnalytics?.topErrors && telemetryAnalytics.topErrors.length > 0 && (
              <div className="telemetry-top-errors-box">
                <div className="top-errors-header">
                  <div className="top-errors-title">
                    <AlertTriangle size={15} />
                    <span>Top Production Exceptions (Zero White-Screen Impact)</span>
                  </div>
                  <span style={{ fontSize: '12px', color: '#991b1b', fontWeight: 600 }}>
                    Auto-intercepted & handled
                  </span>
                </div>
                <div className="top-errors-list">
                  {telemetryAnalytics.topErrors.map((err, idx) => (
                    <div key={idx} className="top-error-row">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="top-error-name">{err.event_name}</div>
                        <div className="top-error-sample">{err.sample_msg}</div>
                      </div>
                      <span className="top-error-count-pill">{err.count}×</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Filter and Control Bar */}
            <div className="telemetry-controls-strip">
              <div className="telemetry-controls-left">
                <div className="telemetry-search-box">
                  <Search size={14} />
                  <input
                    type="text"
                    className="telemetry-search-input"
                    placeholder="Search errors, events, participant hashes…"
                    value={telemetrySearch}
                    onChange={(e) => setTelemetrySearch(e.target.value)}
                  />
                  {telemetrySearch && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      onClick={() => setTelemetrySearch('')}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                <select
                  className="telemetry-select"
                  value={telemetryLevelFilter}
                  onChange={(e) => setTelemetryLevelFilter(e.target.value)}
                  aria-label="Filter by level"
                >
                  <option value="ALL">All Levels</option>
                  <option value="ERROR">Errors Only</option>
                  <option value="WARN">Warnings Only</option>
                  <option value="INFO">Info Logs</option>
                </select>

                <select
                  className="telemetry-select"
                  value={telemetryCategoryFilter}
                  onChange={(e) => setTelemetryCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                >
                  <option value="ALL">All Categories</option>
                  <option value="ai_scenario">AI Scenario</option>
                  <option value="ai_evaluation">AI Evaluation</option>
                  <option value="audio_call">Live Voice Calls</option>
                  <option value="client_runtime">Client Runtime</option>
                  <option value="network">Network</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="admin-clean-btn admin-clean-btn--refresh"
                  onClick={loadTelemetry}
                  disabled={telemetryLoading}
                  title="Refresh telemetry"
                >
                  <RefreshCw size={14} className={telemetryLoading ? 'spin' : ''} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  className="admin-clean-btn admin-clean-btn--export"
                  onClick={() => downloadAdminExport('logs', 'csv')}
                  title="Export telemetry CSV"
                >
                  <Download size={14} />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {/* Logs Table */}
            <div className="telemetry-table-card">
              <div className="telemetry-table-wrapper">
                <table className="telemetry-table">
                  <thead>
                    <tr>
                      <th style={{ width: '130px' }}>Timestamp</th>
                      <th style={{ width: '90px' }}>Level</th>
                      <th style={{ width: '120px' }}>Category</th>
                      <th style={{ width: '160px' }}>Event Name</th>
                      <th>Message</th>
                      <th style={{ width: '130px' }}>Participant</th>
                      <th style={{ width: '80px', textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {telemetryLoading ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '36px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                            <RefreshCw size={16} className="spin text-indigo" />
                            <span>Loading live telemetry stream from Cloudflare…</span>
                          </div>
                        </td>
                      </tr>
                    ) : telemetryLogs.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                          <CheckCircle2 size={24} style={{ color: '#10b981', margin: '0 auto 8px' }} />
                          <div style={{ fontWeight: 600 }}>No telemetry events matching filters</div>
                          <div style={{ fontSize: '12px', marginTop: '4px' }}>
                            All systems operating normally without unhandled errors.
                          </div>
                        </td>
                      </tr>
                    ) : (
                      telemetryLogs.map((log) => {
                        const lvlClass =
                          log.level === 'ERROR'
                            ? 'telemetry-level-badge--error'
                            : log.level === 'WARN'
                            ? 'telemetry-level-badge--warn'
                            : 'telemetry-level-badge--info';

                        const formattedTime = log.createdAt
                          ? new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                          : '—';

                        return (
                          <tr key={log.id}>
                            <td style={{ color: '#64748b', fontSize: '11.5px', fontFamily: 'monospace' }}>
                              {formattedTime}
                            </td>
                            <td>
                              <span className={`telemetry-level-badge ${lvlClass}`}>
                                {log.level}
                              </span>
                            </td>
                            <td>
                              <span className="telemetry-category-pill">{log.category}</span>
                            </td>
                            <td>
                              <span className="telemetry-event-name">{log.eventName}</span>
                            </td>
                            <td>
                              <div className="telemetry-msg-cell" title={log.message}>
                                {log.message}
                              </div>
                            </td>
                            <td>
                              <span style={{ fontFamily: 'monospace', fontSize: '11.5px', color: '#475569' }}>
                                {log.participantHash ? log.participantHash.slice(0, 10) : '—'}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="telemetry-inspect-btn"
                                onClick={() => setSelectedLogEntry(log)}
                                title="Inspect error stack & payload"
                              >
                                <span>Inspect</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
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

      {/* ── Diagnostic Log Entry Inspector Modal ── */}
      {selectedLogEntry && (
        <div className="admin-modal-overlay" onClick={() => setSelectedLogEntry(null)}>
          <div className="admin-modal-container" style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div className="modal-header-info">
                <div className="modal-top-badges">
                  <span
                    className={`telemetry-level-badge ${
                      selectedLogEntry.level === 'ERROR'
                        ? 'telemetry-level-badge--error'
                        : selectedLogEntry.level === 'WARN'
                        ? 'telemetry-level-badge--warn'
                        : 'telemetry-level-badge--info'
                    }`}
                  >
                    {selectedLogEntry.level}
                  </span>
                  <span className="telemetry-category-pill">{selectedLogEntry.category}</span>
                  <span style={{ fontFamily: 'monospace', fontSize: '12px', color: '#64748b' }}>
                    {selectedLogEntry.createdAt ? new Date(selectedLogEntry.createdAt).toLocaleString() : ''}
                  </span>
                </div>
                <h3 className="modal-student-title" style={{ fontFamily: 'monospace', fontSize: '15px' }}>
                  {selectedLogEntry.eventName}
                </h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedLogEntry(null)}
                aria-label="Close details"
              >
                <X size={18} />
              </button>
            </div>

            <div className="admin-modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
              <div className="telemetry-modal-meta-grid">
                <div className="telemetry-meta-item">
                  <span className="telemetry-meta-label">Participant Hash</span>
                  <span className="telemetry-meta-val">{selectedLogEntry.participantHash || 'Anonymous'}</span>
                </div>
                <div className="telemetry-meta-item">
                  <span className="telemetry-meta-label">Speech Act</span>
                  <span className="telemetry-meta-val">{selectedLogEntry.speechAct || 'N/A'}</span>
                </div>
                <div className="telemetry-meta-item">
                  <span className="telemetry-meta-label">Mode</span>
                  <span className="telemetry-meta-val">{selectedLogEntry.mode || 'N/A'}</span>
                </div>
                <div className="telemetry-meta-item">
                  <span className="telemetry-meta-label">Session ID</span>
                  <span className="telemetry-meta-val">{selectedLogEntry.sessionId || 'N/A'}</span>
                </div>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <span className="telemetry-meta-label" style={{ display: 'block', marginBottom: '4px' }}>
                  Event Message
                </span>
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: selectedLogEntry.level === 'ERROR' ? '#fef2f2' : '#f8fafc',
                    border: `1px solid ${selectedLogEntry.level === 'ERROR' ? '#fee2e2' : '#e2e8f0'}`,
                    color: selectedLogEntry.level === 'ERROR' ? '#991b1b' : '#0f172a',
                    fontWeight: 600,
                    fontSize: '13px',
                  }}
                >
                  {selectedLogEntry.message}
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span className="telemetry-meta-label">JSON Details & Diagnostic Stack</span>
                  <button
                    type="button"
                    className="telemetry-inspect-btn"
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(selectedLogEntry, null, 2));
                      setCopiedLogJson(true);
                      setTimeout(() => setCopiedLogJson(false), 2000);
                    }}
                  >
                    {copiedLogJson ? <Check size={12} className="text-emerald" /> : <Copy size={12} />}
                    <span>{copiedLogJson ? 'Copied!' : 'Copy JSON'}</span>
                  </button>
                </div>
                <pre className="telemetry-modal-raw-json">
                  {selectedLogEntry.details
                    ? JSON.stringify(selectedLogEntry.details, null, 2)
                    : JSON.stringify(selectedLogEntry, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
