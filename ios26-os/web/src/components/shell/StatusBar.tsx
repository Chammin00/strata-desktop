import React, { useEffect, useState } from 'react';
import { Pause, Play, Radio, Sparkles, Timer, X } from 'lucide-react';
import { useOS } from '../../os/store';

export const StatusBar: React.FC = () => {
  const {
    activeApp,
    controls,
    telemetry,
    liveActivity,
    islandExpanded,
    setIslandExpanded,
    setControlCenterOpen,
    musicPlaying,
    setMusicPlaying,
    currentTrack,
    stopTimer,
    openApp,
    setIntelligenceOpen,
  } = useOS();

  const [timeStr, setTimeStr] = useState('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
          hour12: false,
        }),
      );
    };
    update();
    const id = window.setInterval(update, 10000);
    return () => window.clearInterval(id);
  }, []);

  const hasActivity = Boolean(liveActivity || musicPlaying);
  const cameraActive = activeApp === 'camera';
  const batPct = Math.max(0, Math.min(100, telemetry.batteryLevel));
  const batFill = controls.lowPowerMode ? '#facc15' : telemetry.charging ? '#30d158' : '#ffffff';

  return (
    <div
      style={{
        position: 'relative',
        zIndex: 85,
        paddingTop: 'max(10px, var(--safe-top))',
        paddingLeft: 22,
        paddingRight: 20,
        paddingBottom: 6,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: 14,
        fontWeight: 600,
        color: '#ffffff',
      }}
    >
      {/* Left Time */}
      <button
        type="button"
        onClick={() => setIntelligenceOpen(true)}
        title="Tap for Apple Intelligence"
        style={{
          background: 'none',
          border: 'none',
          color: '#ffffff',
          fontWeight: 650,
          fontSize: 14.5,
          letterSpacing: '-0.35px',
          cursor: 'pointer',
          padding: '2px 2px',
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          minWidth: 54,
        }}
      >
        <span>{timeStr || '9:41'}</span>
        {controls.focusMode !== 'Off' && (
          <span style={{ width: 6, height: 6, borderRadius: 99, background: '#bf5af2' }} />
        )}
      </button>

      {/* Center Dynamic Island (Authentic pure matte-black pill) */}
      <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={() => setIslandExpanded(!islandExpanded)}
          aria-label="Dynamic Island"
          style={{
            height: 32,
            minWidth: hasActivity ? 172 : 114,
            padding: hasActivity ? '0 12px' : '0 10px',
            borderRadius: 999,
            background: '#000000',
            border: '0.5px solid rgba(255,255,255,0.1)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: hasActivity ? 'space-between' : 'flex-end',
            gap: 8,
            cursor: 'pointer',
            transition: 'all 0.28s var(--spring)',
          }}
        >
          {liveActivity?.type === 'timer' ? (
            <>
              <Timer size={14} color="#ff9f0a" />
              <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: '#ffd180' }}>
                {liveActivity.subtitle}
              </span>
            </>
          ) : musicPlaying ? (
            <>
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 4,
                  background: currentTrack.color,
                  display: 'inline-block',
                }}
              />
              <span
                style={{
                  fontSize: 11.5,
                  maxWidth: 96,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {currentTrack.title}
              </span>
              <Radio size={12} color="#ff375f" />
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {cameraActive && (
                <span style={{ width: 6, height: 6, borderRadius: 99, background: '#30d158' }} />
              )}
              {/* Subtle TrueDepth front camera lens reflection */}
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 99,
                  background: 'radial-gradient(circle at 35% 35%, #1e3a5f 0%, #05070d 68%)',
                  border: '0.5px solid rgba(255,255,255,0.08)',
                }}
              />
            </div>
          )}
        </button>

        {islandExpanded && (
          <div
            className="liquid-glass-dark"
            style={{
              position: 'absolute',
              top: 40,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 320,
              borderRadius: 30,
              padding: 16,
              zIndex: 110,
              animation: 'appOpen 0.22s var(--spring)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Sparkles size={15} color="#38bdf8" />
                <span style={{ fontSize: 13, fontWeight: 600 }}>Live Activities</span>
              </div>
              <button
                type="button"
                onClick={() => setIslandExpanded(false)}
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  border: 'none',
                  borderRadius: 99,
                  width: 24,
                  height: 24,
                  display: 'grid',
                  placeItems: 'center',
                  color: '#fff',
                  cursor: 'pointer',
                }}
              >
                <X size={13} />
              </button>
            </div>

            {liveActivity?.type === 'timer' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 18,
                  background: 'rgba(255,159,10,0.16)',
                  marginBottom: 10,
                }}
              >
                <div>
                  <div style={{ fontSize: 11, color: '#ffd180' }}>Timer</div>
                  <div style={{ fontSize: 22, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                    {liveActivity.subtitle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={stopTimer}
                  style={{
                    background: '#ff3b30',
                    border: 'none',
                    color: '#fff',
                    borderRadius: 99,
                    padding: '6px 12px',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Stop
                </button>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 18,
                background: 'rgba(255,255,255,0.08)',
              }}
            >
              <div
                onClick={() => {
                  setIslandExpanded(false);
                  openApp('music');
                }}
                style={{ cursor: 'pointer', flex: 1, minWidth: 0 }}
              >
                <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {currentTrack.title}
                </div>
                <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.65)' }}>{currentTrack.artist}</div>
              </div>
              <button
                type="button"
                onClick={() => setMusicPlaying(!musicPlaying)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 99,
                  border: 'none',
                  background: '#ffffff',
                  color: '#0f172a',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                {musicPlaying ? <Pause size={16} /> : <Play size={16} />}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right Status Cluster: 4-Bar Cellular + Wi-Fi Fan + Authentic Battery with Terminal Nub */}
      <button
        type="button"
        onClick={() => setControlCenterOpen(true)}
        title="Open Control Center"
        style={{
          background: 'none',
          border: 'none',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          cursor: 'pointer',
          padding: '2px 2px',
        }}
      >
        {/* 4-Bar Cellular Signal */}
        <svg width="16" height="11" viewBox="0 0 18 12" aria-hidden="true">
          <rect x="0" y="8" width="3" height="4" rx="1" fill="#fff" opacity={controls.cellular && !controls.airplaneMode ? 1 : 0.3} />
          <rect x="4.5" y="5.5" width="3" height="6.5" rx="1" fill="#fff" opacity={controls.cellular && !controls.airplaneMode ? 1 : 0.3} />
          <rect x="9" y="3" width="3" height="9" rx="1" fill="#fff" opacity={controls.cellular && !controls.airplaneMode ? 1 : 0.3} />
          <rect x="13.5" y="0.5" width="3" height="11.5" rx="1" fill="#fff" opacity={controls.cellular && !controls.airplaneMode ? 1 : 0.3} />
        </svg>

        {/* Wi-Fi Fan */}
        <svg width="15" height="11" viewBox="0 0 16 12" aria-hidden="true" opacity={controls.wifi ? 1 : 0.32}>
          <path d="M8 9.2 C8.9 9.2 9.6 9.9 9.6 10.8 C9.6 11.7 8.9 12 8 12 C7.1 12 6.4 11.7 6.4 10.8 C6.4 9.9 7.1 9.2 8 9.2 Z" fill="#fff" />
          <path d="M4.5 7.2 C6.4 5.5 9.6 5.5 11.5 7.2" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M1.8 4.4 C5.2 1.4 10.8 1.4 14.2 4.4" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
        </svg>

        {/* Authentic iOS Battery Capsule with Terminal Nub */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <div
            style={{
              position: 'relative',
              width: 25,
              height: 12.5,
              borderRadius: 4,
              border: '1px solid rgba(255,255,255,0.48)',
              padding: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 1.5,
                top: 1.5,
                bottom: 1.5,
                width: `calc(${batPct}% - 3px)`,
                borderRadius: 2.2,
                background: batFill,
              }}
            />
            <span
              style={{
                position: 'relative',
                zIndex: 2,
                fontSize: 8.5,
                fontWeight: 800,
                letterSpacing: '-0.4px',
                color: batPct > 45 ? '#000000' : '#ffffff',
              }}
            >
              {batPct}
            </span>
          </div>
          <div
            style={{
              width: 1.8,
              height: 4.5,
              borderRadius: '0 2px 2px 0',
              background: 'rgba(255,255,255,0.55)',
            }}
          />
        </div>
      </button>
    </div>
  );
};
