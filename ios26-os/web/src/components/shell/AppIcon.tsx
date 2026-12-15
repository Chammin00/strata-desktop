import React, { useEffect, useState } from 'react';
import { getAppManifest } from '../../os/kernel';
import type { AppId, IconStyleMode } from '../../os/types';

interface AppIconProps {
  appId: AppId;
  styleMode: IconStyleMode;
  tintColor?: string;
  size?: number;
  showLabel?: boolean;
  jiggle?: boolean;
  onClick?: () => void;
  onLongPress?: () => void;
}

const LiveClockSvg: React.FC<{ monochrome?: boolean; tint?: string }> = ({ monochrome, tint }) => {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const sec = now.getSeconds();
  const min = now.getMinutes() + sec / 60;
  const hr = (now.getHours() % 12) + min / 60;

  return (
    <svg viewBox="0 0 60 60" width="100%" height="100%">
      <circle
        cx="30"
        cy="30"
        r="24"
        fill={monochrome ? 'rgba(255,255,255,0.16)' : '#ffffff'}
        stroke={monochrome ? tint || 'rgba(255,255,255,0.5)' : 'none'}
        strokeWidth="1.2"
      />
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
        <line
          key={deg}
          x1="30"
          y1="9"
          x2="30"
          y2={deg % 90 === 0 ? '13' : '11.5'}
          stroke={monochrome ? tint || '#ffffff' : '#1c1c1e'}
          strokeWidth={deg % 90 === 0 ? '1.8' : '1.1'}
          strokeLinecap="round"
          transform={`rotate(${deg} 30 30)`}
        />
      ))}
      <line
        x1="30"
        y1="30"
        x2="30"
        y2="17"
        stroke={monochrome ? tint || '#ffffff' : '#1c1c1e'}
        strokeWidth="2.6"
        strokeLinecap="round"
        transform={`rotate(${hr * 30} 30 30)`}
      />
      <line
        x1="30"
        y1="30"
        x2="30"
        y2="11"
        stroke={monochrome ? tint || '#ffffff' : '#1c1c1e'}
        strokeWidth="1.9"
        strokeLinecap="round"
        transform={`rotate(${min * 6} 30 30)`}
      />
      <line
        x1="30"
        y1="34"
        x2="30"
        y2="10"
        stroke={monochrome ? tint || '#ffffff' : '#ff9500'}
        strokeWidth="1.1"
        strokeLinecap="round"
        transform={`rotate(${sec * 6} 30 30)`}
      />
      <circle cx="30" cy="30" r="2" fill={monochrome ? tint || '#ffffff' : '#ff9500'} />
    </svg>
  );
};

const AppleArtwork: React.FC<{ appId: AppId; monochrome: boolean; tint: string }> = ({
  appId,
  monochrome,
  tint,
}) => {
  const fg = monochrome ? tint : '#ffffff';

  switch (appId) {
    case 'calendar': {
      const now = new Date();
      const day = now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
      const num = now.getDate();
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            lineHeight: 1,
          }}
        >
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: '0.4px',
              color: monochrome ? tint : '#ff3b30',
              marginBottom: 1,
            }}
          >
            {day}
          </span>
          <span
            style={{
              fontSize: 29,
              fontWeight: 300,
              letterSpacing: '-1px',
              color: monochrome ? tint : '#1c1c1e',
            }}
          >
            {num}
          </span>
        </div>
      );
    }

    case 'clock':
      return <LiveClockSvg monochrome={monochrome} tint={tint} />;

    case 'photos': {
      const petals = [
        { deg: 0, color: '#ff9500' },
        { deg: 45, color: '#ffcc00' },
        { deg: 90, color: '#34c759' },
        { deg: 135, color: '#30b0c7' },
        { deg: 180, color: '#007aff' },
        { deg: 225, color: '#af52de' },
        { deg: 270, color: '#ff2d55' },
        { deg: 315, color: '#ff3b30' },
      ];
      return (
        <svg viewBox="0 0 60 60" width="84%" height="84%">
          {petals.map((p) => (
            <ellipse
              key={p.deg}
              cx="30"
              cy="17"
              rx="6.2"
              ry="11"
              fill={monochrome ? tint : p.color}
              fillOpacity={monochrome ? 0.42 : 0.82}
              transform={`rotate(${p.deg} 30 30)`}
            />
          ))}
        </svg>
      );
    }

    case 'safari':
      return (
        <svg viewBox="0 0 60 60" width="86%" height="86%">
          <circle
            cx="30"
            cy="30"
            r="24"
            fill={monochrome ? 'rgba(255,255,255,0.12)' : 'url(#safariGrad)'}
            stroke={monochrome ? tint : 'none'}
            strokeWidth="1.5"
          />
          <defs>
            <linearGradient id="safariGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#32b4ff" />
              <stop offset="100%" stopColor="#0066ff" />
            </linearGradient>
          </defs>
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((d) => (
            <line
              key={d}
              x1="30"
              y1="9"
              x2="30"
              y2={d % 90 === 0 ? '13.5' : '11.5'}
              stroke={monochrome ? tint : '#ffffff'}
              strokeWidth="1.3"
              strokeOpacity="0.85"
              transform={`rotate(${d} 30 30)`}
            />
          ))}
          <polygon points="30,13 35,30 30,30" fill={monochrome ? tint : '#ff3b30'} transform="rotate(42 30 30)" />
          <polygon points="30,13 25,30 30,30" fill={monochrome ? tint : '#ff6961'} transform="rotate(42 30 30)" />
          <polygon points="30,47 35,30 30,30" fill="#e5e5ea" transform="rotate(42 30 30)" />
          <polygon points="30,47 25,30 30,30" fill="#ffffff" transform="rotate(42 30 30)" />
        </svg>
      );

    case 'camera':
      return (
        <svg viewBox="0 0 60 60" width="82%" height="82%">
          <path
            d="M12 22 C12 19 14 17 17 17 L21 17 L24 13 L36 13 L39 17 L43 17 C46 17 48 19 48 22 L48 42 C48 45 46 47 43 47 L17 47 C14 47 12 45 12 42 Z"
            fill={monochrome ? 'rgba(255,255,255,0.22)' : '#1c1c1e'}
            stroke={monochrome ? tint : 'none'}
            strokeWidth="1.6"
          />
          <circle cx="30" cy="32" r="10.5" fill={monochrome ? 'transparent' : '#3a3a3c'} stroke={monochrome ? tint : '#8e8e93'} strokeWidth="2" />
          <circle cx="30" cy="32" r="6" fill={monochrome ? tint : '#0a0a0f'} fillOpacity={monochrome ? 0.5 : 1} />
          <circle cx="42" cy="22" r="2" fill={monochrome ? tint : '#ffcc00'} />
        </svg>
      );

    case 'weather':
      return (
        <svg viewBox="0 0 60 60" width="82%" height="82%">
          <circle cx="38" cy="22" r="10" fill={monochrome ? tint : '#ffd60a'} fillOpacity={monochrome ? 0.65 : 1} />
          <path
            d="M18 42 H40 C44.5 42 48 38.5 48 34 C48 29.8 44.8 26.4 40.7 26.1 C39.3 20.8 34.5 17 28.8 17 C22.1 17 16.6 22.4 16.6 29.1 C13.5 29.9 11.2 32.7 11.2 36 C11.2 39.4 14.2 42 18 42 Z"
            fill={monochrome ? tint : '#ffffff'}
            fillOpacity={monochrome ? 0.9 : 0.96}
          />
        </svg>
      );

    case 'notes':
      return (
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
          <div style={{ height: '27%', background: monochrome ? `${tint}66` : 'linear-gradient(180deg, #ffd426, #f5b800)' }} />
          <div style={{ flex: 1, padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 5 }}>
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                style={{
                  height: 1.5,
                  background: monochrome ? `${tint}55` : 'rgba(60,60,67,0.22)',
                  width: i === 3 ? '62%' : '100%',
                }}
              />
            ))}
          </div>
        </div>
      );

    case 'calculator':
      return (
        <svg viewBox="0 0 60 60" width="84%" height="84%">
          <rect x="10" y="9" width="40" height="10" rx="3" fill={monochrome ? `${tint}44` : '#3a3a3c'} />
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3].map((col) => (
              <circle
                key={`${row}-${col}`}
                cx={15 + col * 10}
                cy={26 + row * 10}
                r="3.8"
                fill={
                  col === 3
                    ? monochrome
                      ? tint
                      : '#ff9f0a'
                    : row === 0
                      ? monochrome
                        ? `${tint}88`
                        : '#a5a5a5'
                      : monochrome
                        ? `${tint}44`
                        : '#505050'
                }
              />
            )),
          )}
        </svg>
      );

    case 'settings':
      return (
        <svg viewBox="0 0 60 60" width="84%" height="84%">
          <circle cx="30" cy="30" r="20" fill="none" stroke={monochrome ? tint : '#3a3a3c'} strokeWidth="5" strokeDasharray="4.5 3.4" />
          <circle cx="30" cy="30" r="14" fill="none" stroke={monochrome ? tint : '#1c1c1e'} strokeWidth="3.5" />
          <circle cx="30" cy="30" r="6" fill={monochrome ? tint : '#3a3a3c'} />
          {[0, 60, 120, 180, 240, 300].map((d) => (
            <line
              key={d}
              x1="30"
              y1="16"
              x2="30"
              y2="24"
              stroke={monochrome ? tint : '#3a3a3c'}
              strokeWidth="2.8"
              transform={`rotate(${d} 30 30)`}
            />
          ))}
        </svg>
      );

    case 'phone':
      return (
        <svg viewBox="0 0 60 60" width="66%" height="66%">
          <path
            d="M18 14 C15 17 14 25 22 35 C30 45 39 46 43 43 L46 39 C47 37.5 46.5 35.5 45 34.5 L39 31 C37.5 30 35.8 30.5 34.8 31.8 L32.8 34.2 C29.5 32.5 26.8 29.8 25.2 26.5 L27.6 24.5 C28.9 23.5 29.4 21.8 28.4 20.3 L24.9 14.3 C23.9 12.8 21.8 12.4 20.2 13.4 Z"
            fill={fg}
          />
        </svg>
      );

    case 'messages':
      return (
        <svg viewBox="0 0 60 60" width="68%" height="68%">
          <path
            d="M30 13 C18.5 13 10 20.4 10 29.5 C10 34.3 12.5 38.6 16.5 41.6 L14.5 48.5 L22.5 44.8 C24.8 45.5 27.3 46 30 46 C41.5 46 50 38.6 50 29.5 C50 20.4 41.5 13 30 13 Z"
            fill={fg}
          />
        </svg>
      );

    case 'music':
      return (
        <svg viewBox="0 0 60 60" width="68%" height="68%">
          <path
            d="M23 41 V19 L43 15 V37"
            fill="none"
            stroke={fg}
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse cx="19" cy="42" rx="5.5" ry="4.2" fill={fg} />
          <ellipse cx="39" cy="38" rx="5.5" ry="4.2" fill={fg} />
        </svg>
      );

    case 'mail':
      return (
        <svg viewBox="0 0 60 60" width="72%" height="72%">
          <rect x="9" y="16" width="42" height="28" rx="5" fill={fg} fillOpacity={monochrome ? 0.25 : 1} stroke={fg} strokeWidth="2" />
          <path d="M11 18 L30 32 L49 18" fill="none" stroke={monochrome ? tint : '#0066ff'} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'maps':
      return (
        <svg viewBox="0 0 60 60" width="84%" height="84%">
          <rect x="6" y="6" width="48" height="48" rx="10" fill={monochrome ? 'transparent' : '#d1fae5'} />
          <path d="M10 38 L50 18" stroke={monochrome ? tint : '#fbbf24'} strokeWidth="6" />
          <path d="M24 10 L34 50" stroke={monochrome ? tint : '#ffffff'} strokeWidth="5" />
          <circle cx="38" cy="24" r="9" fill={monochrome ? tint : '#007aff'} />
          <polygon points="38,18 42,29 38,26 34,29" fill="#ffffff" />
        </svg>
      );

    case 'reminders':
      return (
        <svg viewBox="0 0 60 60" width="78%" height="78%">
          {[
            { y: 18, c: '#007aff' },
            { y: 30, c: '#ff3b30' },
            { y: 42, c: '#ff9500' },
          ].map((r) => (
            <g key={r.y}>
              <circle cx="15" cy={r.y} r="4" fill={monochrome ? tint : r.c} />
              <line x1="24" y1={r.y} x2="48" y2={r.y} stroke={monochrome ? tint : '#8e8e93'} strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
        </svg>
      );

    case 'appstore':
      return (
        <svg viewBox="0 0 60 60" width="74%" height="74%">
          <line x1="30" y1="13" x2="15" y2="43" stroke={fg} strokeWidth="4.6" strokeLinecap="round" />
          <line x1="30" y1="13" x2="45" y2="43" stroke={fg} strokeWidth="4.6" strokeLinecap="round" />
          <line x1="12" y1="36" x2="48" y2="36" stroke={fg} strokeWidth="4.6" strokeLinecap="round" />
        </svg>
      );

    case 'files':
      return (
        <svg viewBox="0 0 60 60" width="78%" height="78%">
          <path
            d="M10 20 C10 17 12.5 15 15.5 15 L25 15 L29 19 L44.5 19 C47.5 19 50 21 50 24 L50 42 C50 45 47.5 47 44.5 47 L15.5 47 C12.5 47 10 45 10 42 Z"
            fill={monochrome ? tint : '#0a84ff'}
            fillOpacity={monochrome ? 0.72 : 1}
          />
          <rect x="10" y="23" width="40" height="24" rx="5" fill={monochrome ? tint : '#38bdf8'} fillOpacity={monochrome ? 0.45 : 0.95} />
        </svg>
      );

    case 'wallet':
      return (
        <svg viewBox="0 0 60 60" width="78%" height="78%">
          <rect x="11" y="15" width="38" height="10" rx="3" fill={monochrome ? `${tint}55` : '#0a84ff'} />
          <rect x="11" y="21" width="38" height="10" rx="3" fill={monochrome ? `${tint}77` : '#34c759'} />
          <rect x="11" y="27" width="38" height="10" rx="3" fill={monochrome ? `${tint}99` : '#ff9500'} />
          <rect x="11" y="33" width="38" height="13" rx="4" fill={monochrome ? tint : '#ff3b30'} />
        </svg>
      );

    case 'health':
      return (
        <svg viewBox="0 0 60 60" width="72%" height="72%">
          <path
            d="M36 45 C36 45 20 35 20 24 C20 19.5 23.5 16 28 16 C31 16 33.8 17.8 36 20.5 C38.2 17.8 41 16 44 16 C48.5 16 52 19.5 52 24 C52 35 36 45 36 45 Z"
            fill={monochrome ? tint : '#ff2d55'}
            transform="translate(-6 0)"
          />
        </svg>
      );

    case 'terminal':
      return (
        <svg viewBox="0 0 60 60" width="72%" height="72%">
          <polyline points="15,21 26,30 15,39" fill="none" stroke={monochrome ? tint : '#32d7ff'} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="30" y1="39" x2="45" y2="39" stroke={fg} strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
  }
};

export const AppIcon: React.FC<AppIconProps> = ({
  appId,
  styleMode,
  tintColor = '#38bdf8',
  size = 58,
  showLabel = true,
  jiggle = false,
  onClick,
  onLongPress,
}) => {
  const manifest = getAppManifest(appId);
  let pressTimer: number | null = null;

  const startPress = () => {
    if (!onLongPress) return;
    pressTimer = window.setTimeout(() => {
      onLongPress();
    }, 520);
  };
  const cancelPress = () => {
    if (pressTimer) {
      window.clearTimeout(pressTimer);
      pressTimer = null;
    }
  };

  let background = manifest.gradient;
  let border = '0.75px solid rgba(255,255,255,0.42)';
  let extraBlur = '';
  let monochrome = false;
  let effectiveTint = '#ffffff';

  if (styleMode === 'dark') {
    background = 'linear-gradient(160deg, rgba(36,36,42,0.94), rgba(14,14,18,0.98))';
    border = '0.75px solid rgba(255,255,255,0.18)';
    monochrome = true;
    effectiveTint = manifest.accent;
  } else if (styleMode === 'clear') {
    background =
      'linear-gradient(150deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0.08) 52%, rgba(255,255,255,0.2) 100%)';
    border = '0.75px solid rgba(255,255,255,0.52)';
    extraBlur = 'blur(22px) saturate(215%)';
    monochrome = true;
    effectiveTint = 'rgba(255,255,255,0.95)';
  } else if (styleMode === 'tinted') {
    background = `linear-gradient(150deg, ${tintColor}52, rgba(10,14,26,0.74))`;
    border = `0.75px solid ${tintColor}88`;
    extraBlur = 'blur(20px) saturate(190%)';
    monochrome = true;
    effectiveTint = tintColor;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      onPointerDown={startPress}
      onPointerUp={cancelPress}
      onPointerLeave={cancelPress}
      className={jiggle ? 'ios-jiggle' : undefined}
      style={{
        background: 'none',
        border: 'none',
        padding: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 5,
        cursor: 'pointer',
        color: '#f8fafc',
      }}
    >
      <div
        className="ios-app-icon"
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.24),
          background,
          border,
          backdropFilter: extraBlur || undefined,
          WebkitBackdropFilter: extraBlur || undefined,
        }}
      >
        <AppleArtwork appId={appId} monochrome={monochrome} tint={effectiveTint} />
      </div>
      {showLabel && (
        <span
          style={{
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: '-0.15px',
            textShadow: '0 1px 4px rgba(0,0,0,0.72)',
            maxWidth: 68,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {manifest.name}
        </span>
      )}
    </button>
  );
};
