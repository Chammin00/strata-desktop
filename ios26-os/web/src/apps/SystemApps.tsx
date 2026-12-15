import React, { useState } from 'react';
import {
  BookOpen,
  Cpu,
  ExternalLink,
  Layers,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal as TerminalIcon,
  Trash2,
} from 'lucide-react';
import {
  isAndroidApkRuntime,
  openDefaultLauncherPicker,
  openHostAndroidSettings,
  openNotificationAccessSettings,
  requestPhoneSyncPermissions,
} from '../os/bridge';
import {
  DARWIN_UNAME,
  IOS_BUILD,
  IOS_VERSION,
  WALLPAPER_PRESETS,
  WHITE_PAPER_CARDS,
} from '../os/kernel';
import { useOS } from '../os/store';
import type { IconStyleMode } from '../os/types';
import { vfs } from '../os/vfs';

/* -------------------- SETTINGS APP -------------------- */
export const SettingsApp: React.FC = () => {
  const {
    wallpaper,
    setWallpaperById,
    iconStyle,
    setIconStyle,
    glassIntensity,
    setGlassIntensity,
    controls,
    updateControl,
    nativeAppMode,
    setNativeAppMode,
    telemetry,
    processes,
    openApp,
  } = useOS();

  const onAndroid = isAndroidApkRuntime();

  return (
    <div className="ios-scroll" style={{ flex: 1, background: '#070b14', padding: '14px 16px 40px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h2 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>Settings</h2>

      {/* Apple Account / OS Header */}
      <div className="liquid-glass" style={{ borderRadius: 24, padding: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 50,
            height: 50,
            borderRadius: 99,
            background: 'linear-gradient(135deg, #38bdf8, #a855f7, #f472b6)',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 700,
            fontSize: 18,
          }}
        >
          iOS
        </div>
        <div>
          <div style={{ fontSize: 15.5, fontWeight: 700 }}>iOS {IOS_VERSION} Standalone</div>
          <div style={{ fontSize: 11.5, opacity: 0.72 }}>
            Build {IOS_BUILD} · Liquid Glass · {telemetry.model}
          </div>
        </div>
      </div>

      {/* Liquid Glass Appearance */}
      <div className="liquid-glass" style={{ borderRadius: 24, padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>
          <Layers size={15} color="#38bdf8" />
          <span>Liquid Glass Appearance</span>
        </div>

        <div>
          <div style={{ fontSize: 11.5, opacity: 0.75, marginBottom: 6 }}>Icon Material Mode</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {(['default', 'dark', 'clear', 'tinted'] as IconStyleMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setIconStyle(mode)}
                style={{
                  border: iconStyle === mode ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.18)',
                  background: iconStyle === mode ? 'rgba(56,189,248,0.25)' : 'rgba(255,255,255,0.08)',
                  borderRadius: 12,
                  padding: '7px 0',
                  color: '#fff',
                  fontSize: 11.5,
                  fontWeight: 600,
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                }}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11.5, opacity: 0.75, marginBottom: 6 }}>Liquid Glass Wallpaper</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {WALLPAPER_PRESETS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setWallpaperById(w.id)}
                style={{
                  height: 58,
                  borderRadius: 16,
                  background: w.cssBackground,
                  border: wallpaper.id === w.id ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.2)',
                  color: '#fff',
                  padding: '8px 10px',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700 }}>{w.name}</div>
                <div style={{ fontSize: 10, opacity: 0.8 }}>{w.subtitle}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, opacity: 0.8 }}>
            <span>Glass Refraction Blur</span>
            <span>{glassIntensity}%</span>
          </div>
          <input
            type="range"
            min={50}
            max={140}
            value={glassIntensity}
            onChange={(e) => setGlassIntensity(Number(e.target.value))}
            style={{ width: '100%', accentColor: '#38bdf8' }}
          />
        </div>
      </div>

      {/* Connectivity & Security (Authentic iOS Grouped Inset List) */}
      <div style={{ background: 'rgba(28, 28, 30, 0.85)', borderRadius: 20, border: '0.75px solid rgba(255,255,255,0.12)', overflow: 'hidden' }}>
        {[
          { label: 'Wi-Fi', color: '#0a84ff', badge: 'W', val: controls.wifi, toggle: () => updateControl('wifi', !controls.wifi) },
          { label: 'Bluetooth', color: '#0a84ff', badge: 'B', val: controls.bluetooth, toggle: () => updateControl('bluetooth', !controls.bluetooth) },
          { label: 'Low Power Mode', color: '#ffd60a', badge: '⚡', val: controls.lowPowerMode, toggle: () => updateControl('lowPowerMode', !controls.lowPowerMode) },
        ].map((row, idx) => (
          <div
            key={row.label}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '11px 14px',
              borderBottom: idx < 2 ? '0.5px solid rgba(255,255,255,0.1)' : 'none',
              fontSize: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 7,
                  background: row.color,
                  color: row.color === '#ffd60a' ? '#000' : '#fff',
                  fontWeight: 800,
                  fontSize: 13,
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {row.badge}
              </span>
              <span>{row.label}</span>
            </div>
            <button
              type="button"
              onClick={row.toggle}
              style={{
                width: 48,
                height: 28,
                borderRadius: 99,
                border: 'none',
                background: row.val ? '#30d158' : 'rgba(255,255,255,0.2)',
                position: 'relative',
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: 3,
                  left: row.val ? 23 : 3,
                  width: 22,
                  height: 22,
                  borderRadius: 99,
                  background: '#fff',
                  transition: 'left 0.2s var(--spring)',
                }}
              />
            </button>
          </div>
        ))}
      </div>

      {/* Standalone Android Launcher & Live Phone Sync */}
      <div className="liquid-glass" style={{ borderRadius: 24, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>
          <Smartphone size={15} color="#c084fc" />
          <span>Live Phone Sync ({onAndroid ? 'Android APK Active' : 'Web Preview'})</span>
        </div>
        <div style={{ fontSize: 11.5, opacity: 0.78, lineHeight: 1.4 }}>
          {onAndroid
            ? `Real hardware bridge active: Volume, Brightness, Flashlight, Battery, Dialer, and ${telemetry.notificationListenerActive ? 'Live Notifications + Dynamic Island Now Playing' : 'grant Notification Access below for live alerts & Now Playing'}.`
            : 'Install iOS26-OS.apk on Android for live hardware sync (Volume, Brightness, Flashlight, Notifications, Call Log, SMS, and Native App launching).'}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
          <span>Launch Real Phone Apps (Gmail, Maps, YT Music)</span>
          <button
            type="button"
            onClick={() => setNativeAppMode(!nativeAppMode)}
            style={{
              width: 46,
              height: 26,
              borderRadius: 99,
              border: 'none',
              background: nativeAppMode ? '#30d158' : 'rgba(255,255,255,0.2)',
              position: 'relative',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: 3,
                left: nativeAppMode ? 23 : 3,
                width: 20,
                height: 20,
                borderRadius: 99,
                background: '#fff',
                transition: 'left 0.2s var(--spring)',
              }}
            />
          </button>
        </div>

        {onAndroid && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
            <button
              type="button"
              onClick={requestPhoneSyncPermissions}
              className="liquid-glass-pill"
              style={{ padding: '7px 12px', borderRadius: 99, color: '#86efac', fontSize: 11.5, fontWeight: 600, cursor: 'pointer' }}
            >
              Sync Contacts, Calls & SMS
            </button>
            <button
              type="button"
              onClick={openNotificationAccessSettings}
              className="liquid-glass-pill"
              style={{ padding: '7px 12px', borderRadius: 99, color: '#93c5fd', fontSize: 11.5, fontWeight: 600, cursor: 'pointer' }}
            >
              Enable Live Notifications
            </button>
            <button
              type="button"
              onClick={openDefaultLauncherPicker}
              className="liquid-glass-pill"
              style={{ padding: '7px 12px', borderRadius: 99, color: '#fff', fontSize: 11.5, fontWeight: 600, cursor: 'pointer' }}
            >
              Set as Default Launcher
            </button>
            <button
              type="button"
              onClick={openHostAndroidSettings}
              className="liquid-glass-pill"
              style={{ padding: '7px 12px', borderRadius: 99, color: '#cbd5e1', fontSize: 11.5, cursor: 'pointer' }}
            >
              Android Settings
            </button>
          </div>
        )}
      </div>

      {/* About & White Papers Shortcut */}
      <div className="liquid-glass" style={{ borderRadius: 24, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>
          <Sparkles size={15} color="#f472b6" />
          <span>About & White Paper Specs</span>
        </div>
        <div style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', opacity: 0.8, lineHeight: 1.45 }}>
          iOS {IOS_VERSION} ({IOS_BUILD}) · {processes.length} active XNU PIDs
          <br />
          On-Device AFM ~3B + Private Cloud Compute
        </div>
        <button
          type="button"
          onClick={() => openApp('terminal')}
          style={{
            alignSelf: 'flex-start',
            background: 'rgba(56,189,248,0.22)',
            border: '1px solid rgba(56,189,248,0.45)',
            borderRadius: 99,
            padding: '7px 14px',
            color: '#e0f2fe',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <ExternalLink size={13} />
          <span>Open Darwin XNU & White Paper Inspector</span>
        </button>
      </div>
    </div>
  );
};

/* -------------------- DARWIN TERMINAL & WHITEPAPER INSPECTOR -------------------- */
export const TerminalApp: React.FC = () => {
  const { processes, killPid } = useOS();
  const [tab, setTab] = useState<'shell' | 'procs' | 'papers'>('shell');
  const [cmd, setCmd] = useState('');
  const [lines, setLines] = useState<string[]>([
    'Darwin 26.2.0 (XNU-11417.60.12) — iOS 26 Standalone Shell',
    'Type "help" for commands (uname, ps, launchctl, ls, cat, dmesg, secenclave, pcc-status, kill).',
  ]);

  const execute = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const [op, ...args] = trimmed.split(/\s+/);
    let out = '';

    switch (op) {
      case 'help':
        out =
          'Commands:\n  uname -a        Show Darwin/XNU kernel version\n  ps aux          List active Mach/BSD processes\n  launchctl list  Inspect launchd PID 1 daemons\n  ls [path]       List APFS directory\n  cat <path>      Read APFS file\n  dmesg           Print Secure Boot & XNU boot log\n  secenclave      Inspect Secure Enclave & APFS keys\n  pcc-status      Private Cloud Compute attestation\n  kill <pid>      Send SIGKILL to user process\n  clear           Clear terminal';
        break;
      case 'clear':
        setLines([]);
        return;
      case 'uname':
        out = DARWIN_UNAME;
        break;
      case 'ps':
        out = [
          'PID   USER        STATE     CPU%  MEM    NAME',
          ...processes.map(
            (p) =>
              `${String(p.pid).padEnd(5)} ${p.user.padEnd(11)} ${p.state.padEnd(9)} ${String(p.cpuPercent).padEnd(5)} ${String(p.memMb + 'M').padEnd(6)} ${p.name}`,
          ),
        ].join('\n');
        break;
      case 'launchctl':
        out = processes
          .filter((p) => !p.appId)
          .map((p) => `${p.pid}\t0\t${p.bundleId} (${p.sandboxProfile})`)
          .join('\n');
        break;
      case 'ls': {
        const target = args[0] || '/var/mobile/Documents';
        const list = vfs.listDir(target);
        out = list.length
          ? list.map((n) => `${n.permissions} ${n.owner.padEnd(6)} ${String(n.size).padStart(5)} ${n.name}`).join('\n')
          : `(empty or not found: ${target})`;
        break;
      }
      case 'cat': {
        const target = args[0] || '/System/Library/CoreServices/SystemVersion.plist';
        out = vfs.readFile(target) ?? `cat: ${target}: No such file`;
        break;
      }
      case 'dmesg':
        out = vfs.readFile('/private/var/log/system.log') ?? 'No boot log found.';
        break;
      case 'secenclave':
        out =
          'Secure Enclave Processor (SEP): ACTIVE\nBoot Chain: Boot ROM -> LLB -> iBoot-11881 -> XNU (Verified)\nAPFS Encryption: AES-256-GCM Hardware Wrapped\nSeatbelt MAC Sandbox: ENFORCING';
        break;
      case 'pcc-status':
        out =
          'Private Cloud Compute (PCC): ATTESTED\nOn-Device Model: AFM ~3B (2-bit QAT, KV-Cache Sharing)\nServer Model: PT-MoE on Apple Silicon Nodes\nPersistence: ZERO (Stateless Cryptographic Attestation)';
        break;
      case 'kill': {
        const pid = Number(args[0]);
        if (!Number.isFinite(pid)) {
          out = 'Usage: kill <pid>';
        } else {
          out = killPid(pid)
            ? `Sent SIGKILL to PID ${pid}.`
            : `Cannot kill PID ${pid} (protected system daemon or not found).`;
        }
        break;
      }
      default:
        out = `zsh: command not found: ${op}. Type "help".`;
    }

    setLines((prev) => [...prev, `mobile@iPhone-26 ~ % ${trimmed}`, out]);
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#030712', padding: '12px 14px 34px' }}>
      <div className="liquid-glass-pill" style={{ borderRadius: 99, padding: 4, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 12 }}>
        {[
          { id: 'shell', label: 'Darwin CLI', icon: TerminalIcon },
          { id: 'procs', label: `XNU (${processes.length})`, icon: Cpu },
          { id: 'papers', label: 'Whitepapers', icon: BookOpen },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'shell' | 'procs' | 'papers')}
              style={{
                border: 'none',
                borderRadius: 99,
                padding: '7px 0',
                background: tab === t.id ? 'rgba(56,189,248,0.28)' : 'transparent',
                color: '#fff',
                fontSize: 11.5,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                cursor: 'pointer',
              }}
            >
              <Icon size={13} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'shell' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0 }}>
          <div
            className="ios-scroll"
            style={{
              flex: 1,
              background: '#02040a',
              border: '1px solid rgba(56,189,248,0.25)',
              borderRadius: 18,
              padding: 12,
              fontFamily: 'var(--font-mono)',
              fontSize: 11.5,
              lineHeight: 1.48,
              color: '#a5f3fc',
              whiteSpace: 'pre-wrap',
            }}
          >
            {lines.map((l, i) => (
              <div key={i} style={{ marginBottom: 6 }}>
                {l}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['uname -a', 'ps aux', 'secenclave', 'pcc-status', 'dmesg'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => execute(c)}
                style={{
                  background: 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(255,255,255,0.18)',
                  borderRadius: 99,
                  padding: '4px 9px',
                  color: '#e2e8f0',
                  fontSize: 10.5,
                  fontFamily: 'var(--font-mono)',
                  cursor: 'pointer',
                }}
              >
                {c}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              execute(cmd);
              setCmd('');
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              placeholder="Enter Darwin command..."
              style={{
                flex: 1,
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: 14,
                padding: '9px 12px',
                color: '#fff',
                fontFamily: 'var(--font-mono)',
                fontSize: 12.5,
                outline: 'none',
              }}
            />
            <button
              type="submit"
              style={{
                background: '#0284c7',
                border: 'none',
                borderRadius: 14,
                padding: '0 14px',
                color: '#fff',
                fontWeight: 700,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Run
            </button>
          </form>
        </div>
      )}

      {tab === 'procs' && (
        <div className="ios-scroll" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {processes.map((p) => (
            <div
              key={p.pid}
              className="liquid-glass"
              style={{ borderRadius: 18, padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                  {p.name}{' '}
                  <span style={{ fontSize: 11, opacity: 0.65, fontFamily: 'var(--font-mono)' }}>PID {p.pid}</span>
                </div>
                <div style={{ fontSize: 10.5, opacity: 0.72, fontFamily: 'var(--font-mono)' }}>
                  {p.bundleId} · {p.memMb}MB · {p.state}
                </div>
                <div style={{ fontSize: 10, color: '#93c5fd', marginTop: 2 }}>Sandbox: {p.sandboxProfile}</div>
              </div>
              {p.pid > 18 && (
                <button
                  type="button"
                  onClick={() => killPid(p.pid)}
                  style={{
                    background: 'rgba(239,68,68,0.24)',
                    border: 'none',
                    borderRadius: 10,
                    padding: '6px 8px',
                    color: '#fca5a5',
                    cursor: 'pointer',
                  }}
                  title="Send SIGKILL"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'papers' && (
        <div className="ios-scroll" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {WHITE_PAPER_CARDS.map((card) => (
            <div key={card.id} className="liquid-glass" style={{ borderRadius: 20, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 10.5, color: '#38bdf8', fontWeight: 700, textTransform: 'uppercase' }}>
                  {card.tag}
                </span>
                <span style={{ fontSize: 10.5, opacity: 0.65, fontFamily: 'var(--font-mono)' }}>{card.source}</span>
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>{card.title}</div>
              <div style={{ fontSize: 12, opacity: 0.82, lineHeight: 1.42, marginBottom: 8 }}>{card.summary}</div>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, opacity: 0.85, lineHeight: 1.45 }}>
                {card.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
