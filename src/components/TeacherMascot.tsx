import React from 'react';

type MascotProps = {
  size?: number;
  mood?: 'happy' | 'talking' | 'listening' | 'waving';
  className?: string;
};

export const TeacherMascot: React.FC<MascotProps> = ({
  size = 120,
  mood = 'happy',
  className = '',
}) => {
  return (
    <div
      className={`mascot-container ${className}`}
      style={{ width: size, height: size, display: 'inline-block' }}
      aria-label="Teacher Mascot"
    >
      <svg
        viewBox="0 0 160 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: '100%', height: '100%', overflow: 'visible' }}
      >
        <defs>
          <radialGradient id="starGrad" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FFF275" />
            <stop offset="55%" stopColor="#FFD13B" />
            <stop offset="100%" stopColor="#FFA600" />
          </radialGradient>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
          <linearGradient id="blushGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF6B8B" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#FF4081" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="capGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5E35B1" />
            <stop offset="100%" stopColor="#311B92" />
          </linearGradient>
          <linearGradient id="bookGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#00BCD4" />
            <stop offset="100%" stopColor="#00838F" />
          </linearGradient>
        </defs>

        {/* Outer Glow Halo */}
        <circle cx="80" cy="84" r="56" fill="#FFEBA0" opacity="0.35" filter="url(#glow)" />

        {/* Star Body */}
        <path
          d="M 80,18
             C 84,28 94,48 106,56
             C 120,62 142,66 145,74
             C 147,82 131,98 124,110
             C 118,120 120,140 113,144
             C 105,148 90,135 79,134
             C 68,135 53,148 45,144
             C 38,140 40,120 34,110
             C 27,98 11,82 13,74
             C 16,66 38,62 52,56
             C 64,48 74,28 80,18 Z"
          fill="url(#starGrad)"
          stroke="#E69100"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Cute Sparkles around */}
        <circle cx="24" cy="38" r="4" fill="#FFD54F" />
        <circle cx="136" cy="34" r="3.5" fill="#FFD54F" />
        <circle cx="140" cy="120" r="3" fill="#FFCA28" />

        {/* Blush Cheeks */}
        <circle cx="56" cy="92" r="7" fill="url(#blushGrad)" />
        <circle cx="104" cy="92" r="7" fill="url(#blushGrad)" />

        {/* Big Bright Cartoon Eyes */}
        {mood === 'listening' ? (
          <g stroke="#3E2723" strokeWidth="4" strokeLinecap="round" fill="none">
            <path d="M 52,80 Q 60,72 68,80" />
            <path d="M 92,80 Q 100,72 108,80" />
          </g>
        ) : (
          <g>
            <circle cx="60" cy="80" r="7.5" fill="#2E190E" />
            <circle cx="58" cy="77" r="2.8" fill="white" />
            <circle cx="63" cy="82" r="1.2" fill="white" />

            <circle cx="100" cy="80" r="7.5" fill="#2E190E" />
            <circle cx="98" cy="77" r="2.8" fill="white" />
            <circle cx="103" cy="82" r="1.2" fill="white" />
          </g>
        )}

        {/* Cheerful Smile / Mouth */}
        {mood === 'talking' ? (
          <path
            d="M 72,92 Q 80,106 88,92 Z"
            fill="#D81B60"
            stroke="#2E190E"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ) : mood === 'waving' ? (
          <path
            d="M 70,90 Q 80,105 90,90"
            fill="#E91E63"
            stroke="#2E190E"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M 72,89 Q 80,104 88,89"
            fill="#E53935"
            stroke="#2E190E"
            strokeWidth="3"
            strokeLinecap="round"
          />
        )}

        {/* Graduation / Teacher Cap */}
        <g transform="translate(48, 12)">
          <polygon
            points="32,0 64,12 32,24 0,12"
            fill="url(#capGrad)"
            stroke="#210F55"
            strokeWidth="2.5"
          />
          <path
            d="M 18,17 Q 32,28 46,17 L 46,23 Q 32,32 18,23 Z"
            fill="#4527A0"
            stroke="#210F55"
            strokeWidth="2"
          />
          <circle cx="32" cy="12" r="3" fill="#FFD54F" stroke="#FFA000" strokeWidth="1" />
          <path
            d="M 32,12 Q 46,18 52,28"
            stroke="#FFB300"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <polygon points="51,26 55,27 54,34 50,33" fill="#FFA000" />
        </g>

        {/* Small book held in hand */}
        <g transform="translate(102, 100) rotate(15)">
          <rect x="0" y="0" width="22" height="16" rx="3" fill="url(#bookGrad)" stroke="#006064" strokeWidth="1.5" />
          <line x1="11" y1="0" x2="11" y2="16" stroke="#E0F7FA" strokeWidth="1.5" />
          <line x1="3" y1="4" x2="9" y2="4" stroke="white" strokeWidth="1" strokeLinecap="round" />
          <line x1="3" y1="8" x2="8" y2="8" stroke="white" strokeWidth="1" strokeLinecap="round" />
          <line x1="13" y1="4" x2="19" y2="4" stroke="white" strokeWidth="1" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
};
