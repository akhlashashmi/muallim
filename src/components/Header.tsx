import React from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import type { ActiveView, SpeechAct, StudentProfile } from '../types/api';

type HeaderProps = {
  activeView: ActiveView;
  onNavigateHome: () => void;
  selectedSpeechAct?: SpeechAct;
  onSelectSpeechAct?: (act: SpeechAct) => void;
  studentProfile: StudentProfile;
  isOnline?: boolean;
  isCallActive?: boolean;
  isAudioMuted?: boolean;
  onToggleAudioMute?: () => void;
};

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigateHome,
  selectedSpeechAct = 'request',
  onSelectSpeechAct,
  studentProfile,
  isOnline = true,
  isCallActive = false,
  isAudioMuted = false,
  onToggleAudioMute,
}) => {
  const getSpeechActBadgeClass = (act: SpeechAct) => {
    switch (act) {
      case 'request':
        return 'speech-badge speech-badge--request';
      case 'refusal':
        return 'speech-badge speech-badge--refusal';
      case 'apology':
        return 'speech-badge speech-badge--apology';
    }
  };

  return (
    <header className="top-header-bar" aria-label="Classroom Header">
      {activeView === 'home' ? (
        <div className="header-home-content">
          <div className="header-status-group">
            <div className="online-status-pill">
              <span className={`status-dot ${isOnline ? 'status-dot--online' : 'status-dot--offline'}`} />
              <span className="status-label">{isOnline ? 'Online' : 'Offline'}</span>
            </div>

            {onToggleAudioMute && (
              <button
                type="button"
                className="header-icon-btn"
                onClick={onToggleAudioMute}
                title={isAudioMuted ? 'Unmute Audio' : 'Mute Audio'}
                aria-label="Toggle Audio"
              >
                {isAudioMuted ? <VolumeX size={19} /> : <Volume2 size={19} />}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="header-page-content">
          <div className="header-left-cluster">
            <button
              type="button"
              className="header-back-btn"
              onClick={onNavigateHome}
              title="Return to Home"
              aria-label="Return to Home"
            >
              <ArrowLeft size={20} />
            </button>

            <h2 className="header-page-title">
              {activeView === 'learning' && 'Learning Mode'}
              {activeView === 'assessment' && 'Assessment Mode'}
              {activeView === 'history' && 'Chat History'}
              {activeView === 'settings' && 'Settings'}
            </h2>
          </div>

          {/* Right Speech Act Badge Selector */}
          {(activeView === 'learning' || activeView === 'assessment') && (
            <div className="header-right-cluster">
              {isCallActive && (
                <div className="header-call-live-tag">
                  <span className="live-call-pulse-dot" />
                  <span>Call Active</span>
                </div>
              )}

              {onSelectSpeechAct && (
                <div className="speech-act-selector-wrap">
                  <select
                    className={`speech-act-select ${getSpeechActBadgeClass(selectedSpeechAct)}`}
                    value={selectedSpeechAct}
                    onChange={(e) => onSelectSpeechAct(e.target.value as SpeechAct)}
                    aria-label="Select Speech Act"
                  >
                    <option value="request">Request</option>
                    <option value="refusal">Refusal</option>
                    <option value="apology">Apology</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
};
