import React, { useEffect, useRef, useState } from 'react';
import { Camera, Flashlight, Lock, ScanFace, Sparkles, Unlock } from 'lucide-react';
import { useOS } from '../../os/store';

export const LockScreen: React.FC = () => {
  const {
    unlock,
    notifications,
    dismissNotification,
    openApp,
    controls,
    updateControl,
    wallpaper,
    liveActivity,
  } = useOS();

  const [now, setNow] = useState(new Date());
  const [faceIdState, setFaceIdState] = useState<'idle' | 'scanning' | 'verified'>('idle');
  const [passcodeOpen, setPasscodeOpen] = useState(false);
  const [code, setCode] = useState('');
  const dragStartY = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleFaceIdUnlock = () => {
    if (faceIdState !== 'idle') return;
    setFaceIdState('scanning');
    window.setTimeout(() => {
      setFaceIdState('verified');
      window.setTimeout(() => unlock(), 240);
    }, 360);
  };

  const handleDigit = (d: string) => {
    const next = (code + d).slice(0, 4);
    setCode(next);
    if (next.length === 4) {
      if (next === '0000' || next === '2626') {
        unlock();
      } else {
        window.setTimeout(() => setCode(''), 240);
      }
    }
  };

  const timeFormatted = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  });
  const dateFormatted = now.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      onPointerDown={(e) => {
        dragStartY.current = e.clientY;
      }}
      onPointerUp={(e) => {
        if (dragStartY.current !== null && dragStartY.current - e.clientY > 55) {
          handleFaceIdUnlock();
        }
        dragStartY.current = null;
      }}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 70,
        background: wallpaper.cssBackground,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '54px 20px 14px',
      }}
    >
      {/* Minimal Lock Glyph + Date + Tall Frosted Liquid Glass Clock */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 4 }}>
        <button
          type="button"
          onClick={handleFaceIdUnlock}
          aria-label="Face ID Unlock"
          style={{
            background: 'none',
            border: 'none',
            color: faceIdState === 'verified' ? '#30d158' : 'rgba(255,255,255,0.88)',
            cursor: 'pointer',
            padding: 4,
            marginBottom: 4,
          }}
        >
          {faceIdState === 'verified' ? (
            <Unlock size={18} />
          ) : faceIdState === 'scanning' ? (
            <ScanFace size={18} color="#38bdf8" />
          ) : (
            <Lock size={16} />
          )}
        </button>

        <div style={{ fontSize: 17, fontWeight: 600, color: 'rgba(255,255,255,0.9)', marginBottom: 2 }}>
          {dateFormatted}
        </div>
        <div className="lock-clock-text">{timeFormatted}</div>
      </div>

      {/* Middle Notifications or Passcode Sheet */}
      {!passcodeOpen ? (
        <div
          className="ios-scroll"
          style={{
            flex: 1,
            margin: '16px 0 12px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            gap: 9,
          }}
        >
          {liveActivity && (
            <div
              className="liquid-glass"
              style={{
                borderRadius: 24,
                padding: '11px 15px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontSize: 10.5, color: liveActivity.accent, fontWeight: 700, textTransform: 'uppercase' }}>
                  {liveActivity.title}
                </div>
                <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                  {liveActivity.subtitle}
                </div>
              </div>
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 99,
                  background: liveActivity.accent,
                  boxShadow: `0 0 12px ${liveActivity.accent}`,
                }}
              />
            </div>
          )}

          {notifications.map((n) => (
            <div
              key={n.id}
              className="liquid-glass liquid-press"
              onClick={() => openApp(n.appId)}
              style={{ borderRadius: 22, padding: '11px 14px', cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{n.appName}</span>
                  {n.summaryTag && (
                    <span
                      style={{
                        fontSize: 9.5,
                        padding: '1.5px 6px',
                        borderRadius: 99,
                        background: 'rgba(192,132,252,0.28)',
                        color: '#f3e8ff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                      }}
                    >
                      <Sparkles size={9} />
                      {n.summaryTag}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissNotification(n.id);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'rgba(255,255,255,0.62)',
                    fontSize: 11,
                    cursor: 'pointer',
                  }}
                >
                  {n.timestamp}
                </button>
              </div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{n.title}</div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.82)', lineHeight: 1.32 }}>{n.body}</div>
            </div>
          ))}
        </div>
      ) : (
        <div
          className="liquid-glass-dark"
          style={{
            borderRadius: 30,
            padding: 18,
            margin: '10px 6px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 13.5, fontWeight: 600 }}>Enter Passcode (0000)</div>
          <div style={{ display: 'flex', gap: 14 }}>
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 99,
                  border: '1.5px solid rgba(255,255,255,0.8)',
                  background: i < code.length ? '#ffffff' : 'transparent',
                }}
              />
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 60px)', gap: 12 }}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, idx) =>
              k === '' ? (
                <div key={idx} />
              ) : (
                <button
                  key={k}
                  type="button"
                  onClick={() => (k === '⌫' ? setCode((c) => c.slice(0, -1)) : handleDigit(k))}
                  className="liquid-glass liquid-press"
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 99,
                    color: '#fff',
                    fontSize: 22,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {k}
                </button>
              ),
            )}
          </div>
          <button
            type="button"
            onClick={() => setPasscodeOpen(false)}
            style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: 13, cursor: 'pointer' }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Authentic Bottom Corners (Flashlight + Camera) + Swipe Up to Open */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 22px' }}>
          <button
            type="button"
            onClick={() => updateControl('flashlight', !controls.flashlight)}
            className="liquid-glass liquid-press"
            style={{
              width: 50,
              height: 50,
              borderRadius: 99,
              display: 'grid',
              placeItems: 'center',
              color: controls.flashlight ? '#0f172a' : '#ffffff',
              background: controls.flashlight ? 'rgba(255,255,255,0.92)' : undefined,
              cursor: 'pointer',
            }}
            aria-label="Toggle Flashlight"
          >
            <Flashlight size={21} />
          </button>

          <button
            type="button"
            onClick={() => setPasscodeOpen((v) => !v)}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,0.72)',
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Passcode
          </button>

          <button
            type="button"
            onClick={() => openApp('camera')}
            className="liquid-glass liquid-press"
            style={{
              width: 50,
              height: 50,
              borderRadius: 99,
              display: 'grid',
              placeItems: 'center',
              color: '#ffffff',
              cursor: 'pointer',
            }}
            aria-label="Open Camera"
          >
            <Camera size={21} />
          </button>
        </div>

        <button
          type="button"
          onClick={handleFaceIdUnlock}
          style={{
            background: 'none',
            border: 'none',
            color: 'rgba(255,255,255,0.78)',
            fontSize: 12,
            fontWeight: 500,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            cursor: 'pointer',
            padding: '2px 0 4px',
          }}
        >
          <span>Swipe up to open</span>
          <div className="home-indicator-pill" />
        </button>
      </div>
    </div>
  );
};
