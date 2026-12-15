import React, { useMemo, useState } from 'react';
import { ArrowUp, Cpu, FileText, Search, Shield, Sparkles, Trash2, X } from 'lucide-react';
import { APP_MANIFESTS, getAppManifest } from '../../os/kernel';
import { useOS } from '../../os/store';
import { vfs } from '../../os/vfs';
import { AppIcon } from './AppIcon';

export const AppSwitcherOverlay: React.FC = () => {
  const { switcherOpen, setSwitcherOpen, openApps, openApp, killApp, iconStyle, wallpaper } = useOS();
  if (!switcherOpen) return null;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 92,
        background: 'rgba(3, 7, 18, 0.72)',
        backdropFilter: 'blur(34px)',
        WebkitBackdropFilter: 'blur(34px)',
        padding: '54px 18px 36px',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>App Switcher ({openApps.length})</span>
        <button
          type="button"
          onClick={() => setSwitcherOpen(false)}
          className="liquid-glass-pill"
          style={{ padding: '6px 14px', borderRadius: 99, color: '#fff', fontSize: 12, cursor: 'pointer' }}
        >
          Done
        </button>
      </div>

      {openApps.length === 0 ? (
        <div style={{ flex: 1, display: 'grid', placeItems: 'center', opacity: 0.7, fontSize: 14 }}>
          No active apps in memory.
        </div>
      ) : (
        <div
          className="ios-scroll"
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 14,
            alignContent: 'start',
          }}
        >
          {openApps.map((id) => {
            const m = getAppManifest(id);
            return (
              <div
                key={id}
                className="liquid-glass"
                style={{
                  borderRadius: 26,
                  padding: 14,
                  minHeight: 190,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>{m.name}</span>
                  <button
                    type="button"
                    onClick={() => killApp(id)}
                    style={{
                      background: 'rgba(239,68,68,0.28)',
                      border: '1px solid rgba(239,68,68,0.45)',
                      borderRadius: 99,
                      width: 28,
                      height: 28,
                      color: '#fecaca',
                      display: 'grid',
                      placeItems: 'center',
                      cursor: 'pointer',
                    }}
                    title="Force Quit (SIGKILL)"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div
                  onClick={() => openApp(id)}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    cursor: 'pointer',
                  }}
                >
                  <AppIcon
                    appId={id}
                    size={54}
                    showLabel={false}
                    styleMode={iconStyle}
                    tintColor={wallpaper.accentColor}
                  />
                  <span style={{ fontSize: 10.5, opacity: 0.72, fontFamily: 'var(--font-mono)' }}>
                    {m.bundleId}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const SpotlightOverlay: React.FC = () => {
  const { spotlightOpen, setSpotlightOpen, openApp, iconStyle, wallpaper } = useOS();
  const [query, setQuery] = useState('');

  const matchedApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return APP_MANIFESTS.slice(0, 8);
    return APP_MANIFESTS.filter(
      (a) => a.name.toLowerCase().includes(q) || a.bundleId.toLowerCase().includes(q),
    );
  }, [query]);

  const matchedFiles = useMemo(() => (query.trim() ? vfs.search(query).slice(0, 5) : []), [query]);

  const quickCalc = useMemo(() => {
    const q = query.trim();
    if (!/^[0-9+\-*/().\s]+$/.test(q) || !/[+\-*/]/.test(q)) return null;
    try {
      const val = Function(`"use strict"; return (${q});`)();
      if (typeof val === 'number' && Number.isFinite(val)) return val;
    } catch {
      return null;
    }
    return null;
  }, [query]);

  if (!spotlightOpen) return null;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 94,
        background: 'rgba(4, 8, 22, 0.72)',
        backdropFilter: 'blur(34px)',
        WebkitBackdropFilter: 'blur(34px)',
        padding: '54px 18px 28px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <div
          className="liquid-glass-pill"
          style={{
            flex: 1,
            borderRadius: 99,
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Search size={16} opacity={0.8} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps, APFS files, or math..."
            style={{
              background: 'none',
              border: 'none',
              outline: 'none',
              color: '#fff',
              fontSize: 14,
              width: '100%',
            }}
          />
        </div>
        <button
          type="button"
          onClick={() => setSpotlightOpen(false)}
          style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
        >
          Cancel
        </button>
      </div>

      <div className="ios-scroll" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {quickCalc !== null && (
          <div className="liquid-glass" style={{ borderRadius: 22, padding: 14 }}>
            <div style={{ fontSize: 11, opacity: 0.7 }}>Instant Calculation</div>
            <div style={{ fontSize: 26, fontWeight: 700 }}>= {quickCalc}</div>
          </div>
        )}

        <div className="liquid-glass" style={{ borderRadius: 24, padding: 14 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.72, marginBottom: 10 }}>
            Applications
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, justifyItems: 'center' }}>
            {matchedApps.map((a) => (
              <AppIcon
                key={a.id}
                appId={a.id}
                size={50}
                styleMode={iconStyle}
                tintColor={wallpaper.accentColor}
                onClick={() => openApp(a.id)}
              />
            ))}
          </div>
        </div>

        {matchedFiles.length > 0 && (
          <div className="liquid-glass" style={{ borderRadius: 24, padding: 14 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.72, marginBottom: 8 }}>
              APFS Files & Whitepapers
            </div>
            {matchedFiles.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => openApp('files')}
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.08)',
                  border: 'none',
                  borderRadius: 12,
                  padding: '9px 11px',
                  marginBottom: 6,
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <FileText size={15} color="#38bdf8" />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{f.name}</div>
                  <div style={{ fontSize: 10.5, opacity: 0.65, fontFamily: 'var(--font-mono)' }}>{f.path}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const AppleIntelligenceOverlay: React.FC = () => {
  const {
    intelligenceOpen,
    setIntelligenceOpen,
    openApp,
    updateControl,
    controls,
    setIconStyle,
    startTimer,
    processes,
  } = useOS();

  const [prompt, setPrompt] = useState('');
  const [history, setHistory] = useState<
    Array<{ role: 'user' | 'ai'; text: string; route?: string }>
  >([
    {
      role: 'ai',
      text: 'Apple Intelligence (On-Device AFM 3B + Private Cloud Compute) is ready. Ask me to open any app, switch to Clear Liquid Glass icons, start a timer, toggle Wi-Fi, or inspect Darwin XNU.',
      route: 'On-Device AFM (~3B · Neural Engine)',
    },
  ]);

  if (!intelligenceOpen) return null;

  const runPrompt = (inputText?: string) => {
    const q = (inputText ?? prompt).trim();
    if (!q) return;
    setPrompt('');
    const lower = q.toLowerCase();

    let reply = '';
    let route = 'On-Device AFM (~3B · 2-bit QAT)';

    if (lower.includes('clear') && lower.includes('icon')) {
      setIconStyle('clear');
      reply = 'Switched Home Screen icons to iOS 26 Clear Liquid Glass mode.';
    } else if (lower.includes('dark') && lower.includes('icon')) {
      setIconStyle('dark');
      reply = 'Switched Home Screen icons to Dark Glass mode.';
    } else if (lower.includes('timer')) {
      const m = lower.match(/(\d+)/);
      const secs = m ? Math.min(3600, Math.max(5, Number(m[1]))) : 60;
      startTimer(secs);
      reply = `Started a ${secs}-second countdown timer in Dynamic Island.`;
    } else if (lower.includes('wifi') || lower.includes('wi-fi')) {
      updateControl('wifi', !controls.wifi);
      reply = `Wi-Fi is now ${!controls.wifi ? 'enabled' : 'disabled'}.`;
    } else if (lower.includes('flashlight') || lower.includes('torch')) {
      updateControl('flashlight', !controls.flashlight);
      reply = `Hardware flashlight ${!controls.flashlight ? 'turned on' : 'turned off'}.`;
    } else if (lower.includes('open ')) {
      const match = APP_MANIFESTS.find((a) => lower.includes(a.name.toLowerCase()) || lower.includes(a.id));
      if (match) {
        reply = `Launching ${match.name} (${match.bundleId}) inside Seatbelt sandbox…`;
        window.setTimeout(() => openApp(match.id), 450);
      } else {
        reply = 'I could not match that app name. Try "Open Safari", "Open Darwin", or "Open Settings".';
      }
    } else if (lower.includes('kernel') || lower.includes('xnu') || lower.includes('security') || lower.includes('pcc')) {
      route = 'Private Cloud Compute (PT-MoE · Stateless Attested)';
      reply = `Darwin 26.2 XNU is running ${processes.length} active processes under launchd PID 1. Secure Enclave APFS Data Protection is verified, and Private Cloud Compute nodes are attested with zero persistent logging.`;
    } else {
      route = 'Private Cloud Compute (PT-MoE · Stateless Attested)';
      reply = `Processed "${q}" via Apple Intelligence. You can also ask me to "Switch to clear icons", "Start a 30 second timer", "Open Darwin", or "Toggle Wi-Fi".`;
    }

    setHistory((prev) => [...prev, { role: 'user', text: q }, { role: 'ai', text: reply, route }]);
  };

  return (
    <>
      <div className="ai-edge-glow" />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 96,
          background: 'rgba(6, 9, 24, 0.56)',
          backdropFilter: 'blur(26px)',
          WebkitBackdropFilter: 'blur(26px)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          padding: '54px 16px 32px',
        }}
      >
        <div
          className="liquid-glass-dark"
          style={{
            borderRadius: 32,
            padding: 18,
            maxHeight: '78%',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="#e879f9" />
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 700 }}>Apple Intelligence</div>
                <div style={{ fontSize: 10.5, color: '#93c5fd', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Shield size={10} />
                  <span>AFM 3B On-Device · PCC Stateless</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIntelligenceOpen(false)}
              style={{
                background: 'rgba(255,255,255,0.12)',
                border: 'none',
                borderRadius: 99,
                width: 30,
                height: 30,
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={15} />
            </button>
          </div>

          <div className="ios-scroll" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280 }}>
            {history.map((item, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  padding: '10px 13px',
                  borderRadius: 18,
                  background:
                    item.role === 'user'
                      ? 'linear-gradient(135deg, #3b82f6, #8b5cf6)'
                      : 'rgba(255,255,255,0.1)',
                  fontSize: 13,
                  lineHeight: 1.4,
                }}
              >
                {item.route && (
                  <div
                    style={{
                      fontSize: 10,
                      color: '#a5f3fc',
                      marginBottom: 4,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Cpu size={10} />
                    <span>{item.route}</span>
                  </div>
                )}
                {item.text}
              </div>
            ))}
          </div>

          {/* Quick Action Chips */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {['Switch to clear icons', 'Start 30s timer', 'Check XNU security', 'Open Darwin'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => runPrompt(chip)}
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: 99,
                  padding: '5px 10px',
                  color: '#e2e8f0',
                  fontSize: 11,
                  cursor: 'pointer',
                }}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runPrompt();
            }}
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'center',
              background: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.22)',
              borderRadius: 99,
              padding: '6px 6px 6px 14px',
            }}
          >
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask Siri & Apple Intelligence..."
              style={{
                flex: 1,
                background: 'none',
                border: 'none',
                outline: 'none',
                color: '#fff',
                fontSize: 13.5,
              }}
            />
            <button
              type="submit"
              style={{
                width: 32,
                height: 32,
                borderRadius: 99,
                border: 'none',
                background: 'linear-gradient(135deg, #38bdf8, #c084fc)',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              <ArrowUp size={16} />
            </button>
          </form>
        </div>
      </div>
    </>
  );
};
