import React, { useState, useMemo } from 'react';
import {
  Search,
  ChevronRight,
  Calendar,
  Filter,
  X,
  Bookmark,
  Sparkles,
  Bot,
  User as UserIcon,
  Download,
  FileSpreadsheet,
  FileCode,
} from 'lucide-react';
import type { HistorySession, SpeechAct } from '../types/api';
import {
  exportResearchDataToCsv,
  exportResearchDataToJson,
  exportAssessmentSessionsToCsv,
} from '../lib/research-data';
import { ScenarioCard, TeachingBlock, EvaluationCard } from './DynamicCards';

type ChatHistoryPageProps = {
  sessions: HistorySession[];
};

export const ChatHistoryPage: React.FC<ChatHistoryPageProps> = ({ sessions }) => {
  const [selectedActFilter, setSelectedActFilter] = useState<'all' | SpeechAct>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSessionDetail, setActiveSessionDetail] = useState<HistorySession | null>(null);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      const matchAct = selectedActFilter === 'all' || s.speechAct === selectedActFilter;
      const matchQuery =
        !searchQuery.trim() ||
        s.scenarioTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.messages.some((m) => m.text.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchAct && matchQuery;
    });
  }, [sessions, selectedActFilter, searchQuery]);

  const getActBadgeClass = (act: SpeechAct) => {
    switch (act) {
      case 'request':
        return 'history-badge history-badge--request';
      case 'refusal':
        return 'history-badge history-badge--refusal';
      case 'apology':
        return 'history-badge history-badge--apology';
    }
  };

  const getActLabel = (act: SpeechAct) => {
    switch (act) {
      case 'request':
        return 'Request';
      case 'refusal':
        return 'Refusal';
      case 'apology':
        return 'Apology';
    }
  };

  return (
    <div className="history-page-container">
      {/* Top Filter and Research Export Bar */}
      <div className="history-toolbar">
        {/* Speech Act Filter Dropdown */}
        <div className="history-filter-wrap">
          <select
            className="history-select-dropdown"
            value={selectedActFilter}
            onChange={(e) => setSelectedActFilter(e.target.value as 'all' | SpeechAct)}
            aria-label="Filter by Speech Act"
          >
            <option value="all">All Speech Acts</option>
            <option value="request">Request</option>
            <option value="refusal">Refusal</option>
            <option value="apology">Apology</option>
          </select>
        </div>

        {/* Date Range Badge */}
        <div className="history-date-range-badge">
          <Calendar size={15} />
          <span>Apr 20, 2025 - May 20, 2025</span>
        </div>

        {/* Search Conversations Input */}
        <div className="history-search-wrap">
          <Search size={16} className="history-search-icon" />
          <input
            type="text"
            className="history-search-input"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search conversations"
          />
          {searchQuery && (
            <button
              type="button"
              className="history-search-clear"
              onClick={() => setSearchQuery('')}
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Researcher Data Export Action Buttons */}
        <div className="history-export-actions">
          <button
            type="button"
            className="research-export-btn"
            onClick={exportResearchDataToCsv}
            title="Download CSV dataset of student responses and scores for statistical analysis"
          >
            <FileSpreadsheet size={15} />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            className="research-export-btn research-export-btn--secondary"
            onClick={exportAssessmentSessionsToCsv}
            title="Download CSV summary of all 15-scenario assessment sessions"
          >
            <FileSpreadsheet size={15} />
            <span>Sessions CSV</span>
          </button>

          <button
            type="button"
            className="research-export-btn research-export-btn--secondary"
            onClick={exportResearchDataToJson}
            title="Download JSON research dataset"
          >
            <FileCode size={15} />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {/* Conversations List */}
      <div className="history-list-container">
        {filteredSessions.length === 0 ? (
          <div className="history-empty-state">
            <Filter size={32} className="history-empty-icon" />
            <p className="history-empty-title">No conversations found</p>
            <p className="history-empty-desc">
              Try adjusting your speech act filter or search query.
            </p>
          </div>
        ) : (
          filteredSessions.map((session) => (
            <div
              key={session.id}
              className="history-card-row"
              onClick={() => setActiveSessionDetail(session)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setActiveSessionDetail(session)}
            >
              {/* Left Badge */}
              <div className="history-card-badge-col">
                <span className={getActBadgeClass(session.speechAct)}>
                  {getActLabel(session.speechAct)}
                </span>
              </div>

              {/* Middle Title & Date */}
              <div className="history-card-meta-col">
                <h3 className="history-card-title">{session.scenarioTitle}</h3>
                <span className="history-card-timestamp">
                  {session.date} • {session.timestamp}
                </span>
              </div>

              {/* Right Score & Arrow */}
              <div className="history-card-right-col">
                {session.score !== undefined && (
                  <div className="history-score-pill">
                    <span>{session.score}/{session.maxScore ?? 10}</span>
                  </div>
                )}
                <ChevronRight size={18} className="history-card-chevron" />
              </div>
            </div>
          ))
        )}
      </div>

      {/* Session Review Detail Modal */}
      {activeSessionDetail && (
        <div className="history-modal-backdrop" onClick={() => setActiveSessionDetail(null)}>
          <div
            className="history-modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Conversation Review"
          >
            <div className="history-modal-header">
              <div className="history-modal-header-meta">
                <span className={getActBadgeClass(activeSessionDetail.speechAct)}>
                  {getActLabel(activeSessionDetail.speechAct)}
                </span>
                <h2 className="history-modal-title">{activeSessionDetail.scenarioTitle}</h2>
                <span className="history-modal-time">
                  {activeSessionDetail.date} at {activeSessionDetail.timestamp}
                </span>
              </div>

              <button
                type="button"
                className="history-modal-close-btn"
                onClick={() => setActiveSessionDetail(null)}
                title="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="history-modal-body">
              {activeSessionDetail.messages.map((m) => (
                <div
                  key={m.id}
                  className={`history-detail-row ${
                    m.role === 'user' ? 'history-detail-row--user' : 'history-detail-row--assistant'
                  }`}
                >
                  <div className="history-detail-avatar">
                    {m.role === 'user' ? <UserIcon size={16} /> : <Bot size={16} />}
                  </div>
                  <div className="history-detail-content">
                    <span className="history-detail-sender">
                      {m.role === 'user' ? 'You' : 'AI Pragmatics Tutor'}
                    </span>
                    <p className="history-detail-text">{m.text}</p>

                    {m.scenario?.scenario && (
                      <ScenarioCard payload={m.scenario} />
                    )}

                    {!m.scenario?.scenario &&
                    (m.scenario?.keyConsiderations?.length ||
                      m.scenario?.usefulPhrases?.length) ? (
                      <TeachingBlock
                        intro={m.scenario.teachingIntro}
                        considerations={m.scenario.keyConsiderations}
                        usefulPhrases={m.scenario.usefulPhrases}
                        speechAct={m.scenario.speechAct}
                      />
                    ) : null}

                    {m.evaluation && (
                      <EvaluationCard
                        payload={m.evaluation}
                        studentResponse={m.evaluatedResponse}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
