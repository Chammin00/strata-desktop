import { useEffect, useRef, useState } from 'react';
import {
  AppWindow,
  ArrowDownToLine,
  ArrowUpFromLine,
  Bluetooth,
  CloudUpload,
  Cpu,
  Gamepad2,
  Keyboard,
  Laptop,
  Lock,
  Monitor,
  MousePointer2,
  Play,
  RefreshCw,
  Send,
  Star,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';

interface RemoteTelemetry {
  cpuPercent: number;
  memoryPercent: number;
  memoryUsedGb: number;
  memoryTotalGb: number;
  machineName: string;
  openWindows: Array<{ hwnd: number; title: string; processName: string }>;
}

interface PcBridgeModalProps {
  pcUrl: string;
  notes: string;
  latestClip: string;
  onChangePcUrl: (url: string) => void;
  onReceiveNotes: (notes: string) => void;
  onReceiveClip: (clip: string) => void;
  onOpenBtMouse?: () => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

export function PcBridgeModal({
  pcUrl,
  notes,
  latestClip,
  onChangePcUrl,
  onReceiveNotes,
  onReceiveClip,
  onOpenBtMouse,
  onToast,
  onClose,
}: PcBridgeModalProps) {
  const [status, setStatus] = useState<'idle' | 'online' | 'offline'>('idle');
  const [pcName, setPcName] = useState('');
  const [urlToSend, setUrlToSend] = useState('');
  const [remoteTel, setRemoteTel] = useState<RemoteTelemetry | null>(null);
  const [screenTick, setScreenTick] = useState<number>(0);
  const [liveScreen, setLiveScreen] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [kbText, setKbText] = useState<string>('');
  const padLastRef = useRef<{ x: number; y: number } | null>(null);

  const sendInput = (payload: Record<string, unknown>) => {
    fetch(`${base}/api/input`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  };

  const handleDropFileToPc = async (file: File) => {
    setUploading(true);
    try {
      const res = await fetch(`${base}/api/upload`, {
        method: 'POST',
        headers: { 'X-Filename': file.name },
        body: file,
      });
      if (!res.ok) throw new Error();
      onToast(`Dropped "${file.name}" → PC ChamDrops folder`);
    } catch {
      onToast('PC Link offline — ensure ChamGUI.exe is running on same Wi-Fi');
    } finally {
      setUploading(false);
    }
  };

  const base = pcUrl.replace(/\/+$/, '');

  useEffect(() => {
    if (!liveScreen) return;
    setScreenTick(Date.now());
    const id = window.setInterval(() => setScreenTick(Date.now()), 3000);
    return () => window.clearInterval(id);
  }, [liveScreen]);

  const fetchTelemetry = async () => {
    try {
      const res = await fetch(`${base}/api/telemetry`);
      if (!res.ok) return;
      const data = (await res.json()) as RemoteTelemetry;
      setRemoteTel(data);
      setPcName(data.machineName || 'Windows 11 PC');
      setStatus('online');
    } catch {
      // ignore poll failure
    }
  };

  useEffect(() => {
    fetchTelemetry();
    const id = window.setInterval(fetchTelemetry, 2500);
    return () => window.clearInterval(id);
  }, [base]);

  const focusPcWindow = async (hwnd: number, title: string) => {
    try {
      await fetch(`${base}/api/focus-window`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hwnd }),
      });
      onToast(`Focused "${title.slice(0, 28)}" on PC`);
    } catch {
      onToast('PC Link unreachable');
    }
  };

  const testPing = async () => {
    try {
      const res = await fetch(`${base}/api/ping`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { machineName?: string };
      setPcName(data.machineName ?? 'Windows 11 PC');
      setStatus('online');
      onToast(`Connected to ${data.machineName ?? 'Windows 11 PC'}`);
    } catch {
      setStatus('offline');
      onToast('Could not reach PC — ensure ChamGUI.exe is running on same Wi-Fi');
    }
  };

  const pushClip = async () => {
    const text = latestClip || notes.slice(0, 200);
    if (!text) {
      onToast('Nothing in clipboard or Desk Pad to send');
      return;
    }
    try {
      await fetch(`${base}/api/clipboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      onToast('Pushed clipboard to Windows 11 PC');
    } catch {
      onToast('PC Link unreachable');
    }
  };

  const pullClip = async () => {
    try {
      const res = await fetch(`${base}/api/clipboard`);
      const data = (await res.json()) as { text?: string };
      if (data.text) {
        onReceiveClip(data.text);
        onToast('Pulled Windows 11 clipboard');
      } else {
        onToast('Windows 11 clipboard is empty');
      }
    } catch {
      onToast('PC Link unreachable');
    }
  };

  const syncNotes = async (dir: 'push' | 'pull') => {
    try {
      if (dir === 'push') {
        await fetch(`${base}/api/notes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notes }),
        });
        onToast('Desk Pad synced to Windows 11');
      } else {
        const res = await fetch(`${base}/api/notes`);
        const data = (await res.json()) as { notes?: string };
        if (typeof data.notes === 'string') {
          onReceiveNotes(data.notes);
          onToast('Pulled Desk Pad from Windows 11');
        }
      }
    } catch {
      onToast('PC Link unreachable');
    }
  };

  const sendPcAction = async (action: string, extra?: string) => {
    try {
      await fetch(`${base}/api/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, extra }),
      });
      onToast(`Sent "${action}" to Windows 11 PC`);
    } catch {
      onToast('PC Link unreachable');
    }
  };

  return (
    <div className="auto-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <Laptop size={14} strokeWidth={2.4} />
          <span>Z FOLD 6 ↔ WINDOWS 11 LAN LINK</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close PC Link">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      <div className="auto-scroll">
        {onOpenBtMouse && (
          <section className="auto-card">
            <span className="auto-card-title">
              <Bluetooth size={12} strokeWidth={2.2} />
              <span>BLUETOOTH MOUSE &amp; KEYBOARD (NO PC APP NEEDED)</span>
            </span>
            <p style={{ margin: '0 0 8px', fontSize: '0.78rem', opacity: 0.85, lineHeight: 1.4 }}>
              Pair this phone directly to any Windows, Mac, or Linux PC over Bluetooth to use it as a real trackpad, air mouse, and keyboard.
            </p>
            <button
              type="button"
              className="metal-btn primary"
              onClick={() => {
                onOpenBtMouse();
                onClose();
              }}
            >
              <MousePointer2 size={13} strokeWidth={2.2} />
              <span>Open Bluetooth Mouse &amp; Keyboard</span>
            </button>
          </section>
        )}

        <section className="auto-card">
          <span className="auto-card-title">
            <Wifi size={12} strokeWidth={2.2} />
            <span>PC BRIDGE ADDRESS (PORT 8787)</span>
          </span>
          <div className="auto-url-row">
            <input
              type="text"
              className="auto-url-input"
              value={pcUrl}
              onChange={(e) => onChangePcUrl(e.target.value)}
              placeholder="http://192.168.1.x:8787"
            />
            <button type="button" className="metal-btn primary" onClick={testPing}>
              Connect
            </button>
          </div>
          {status !== 'idle' && (
            <span className={`pc-status-line ${status}`}>
              {status === 'online' ? `● Online · ${pcName}` : '● Offline · Start ChamGUI.exe on same Wi-Fi'}
            </span>
          )}
        </section>

        {/* #10 Live Windows 11 Hardware Monitor & Open Window Stream-Deck */}
        {remoteTel && (
          <section className="auto-card">
            <span className="auto-card-title">
              <Cpu size={12} strokeWidth={2.2} />
              <span>LIVE PC TELEMETRY · {remoteTel.machineName}</span>
            </span>
            <div className="pc-gauges-row">
              <div className="hyper-meter-box">
                <span className="hyper-meter-label">PC CPU</span>
                <span className="hyper-meter-val tabular">{remoteTel.cpuPercent}%</span>
                <div className="hyper-meter-track">
                  <div className="hyper-meter-fill" style={{ width: `${remoteTel.cpuPercent}%` }} />
                </div>
              </div>
              <div className="hyper-meter-box">
                <span className="hyper-meter-label">
                  PC RAM ({remoteTel.memoryUsedGb}/{remoteTel.memoryTotalGb} GB)
                </span>
                <span className="hyper-meter-val tabular">{remoteTel.memoryPercent}%</span>
                <div className="hyper-meter-track">
                  <div className="hyper-meter-fill amber" style={{ width: `${remoteTel.memoryPercent}%` }} />
                </div>
              </div>
            </div>

            {remoteTel.openWindows && remoteTel.openWindows.length > 0 && (
              <div className="pc-win-list">
                <span className="hyper-meter-label">OPEN PC WINDOWS (TAP TO FOCUS)</span>
                <div className="pc-win-chips">
                  {remoteTel.openWindows.slice(0, 8).map((w) => (
                    <button
                      key={w.hwnd}
                      type="button"
                      className="desk-3d-chip"
                      onClick={() => focusPcWindow(w.hwnd, w.title)}
                      title={w.title}
                    >
                      <AppWindow size={10} strokeWidth={2} /> {w.processName}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* #11 Live PC Screen Snapshot / Mini-Monitor */}
        <section className="auto-card">
          <div className="auto-card-top">
            <span className="auto-card-title">
              <Monitor size={12} strokeWidth={2.2} />
              <span>LIVE PC MONITOR PEEK</span>
            </span>
            <div className="auto-btn-row">
              <button
                type="button"
                className="metal-btn"
                onClick={() => setScreenTick(Date.now())}
              >
                <RefreshCw size={11} strokeWidth={2.2} />
                <span>Snap</span>
              </button>
              <button
                type="button"
                className={`metal-btn ${liveScreen ? 'primary' : ''}`}
                onClick={() => setLiveScreen((v) => !v)}
              >
                <span>{liveScreen ? 'Live ON (3s)' : 'Live Stream'}</span>
              </button>
            </div>
          </div>
          {screenTick > 0 && (
            <div className="pc-screen-frame">
              <img
                src={`${base}/api/screen?t=${screenTick}`}
                alt="Windows 11 Desktop Monitor"
                className="pc-screen-img"
              />
            </div>
          )}
        </section>

        {/* #20 Quick-Drop File Transfer (Phone → PC ChamDrops) */}
        <section className="auto-card">
          <div className="auto-card-top">
            <span className="auto-card-title">
              <CloudUpload size={12} strokeWidth={2.2} />
              <span>QUICK-DROP FILE → WINDOWS 11</span>
            </span>
            <label className="metal-btn primary exp-cam-btn">
              <CloudUpload size={11} strokeWidth={2.2} />
              <span>{uploading ? 'Sending...' : 'Pick Photo / File'}</span>
              <input
                type="file"
                hidden
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleDropFileToPc(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          <span className="stack-empty-text">
            Files land directly in your PC&apos;s <strong>ChamDrops</strong> folder over local Wi-Fi.
          </span>
        </section>

        {/* #2 Wireless Trackpad & Keyboard for Windows 11 */}
        <section className="auto-card">
          <span className="auto-card-title">
            <MousePointer2 size={12} strokeWidth={2.2} />
            <span>WIRELESS PC TRACKPAD &amp; KEYBOARD</span>
          </span>
          <div
            className="pc-trackpad-surface"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              padLastRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!padLastRef.current) return;
              const dx = Math.round((e.clientX - padLastRef.current.x) * 2.1);
              const dy = Math.round((e.clientY - padLastRef.current.y) * 2.1);
              if (Math.abs(dx) >= 2 || Math.abs(dy) >= 2) {
                padLastRef.current = { x: e.clientX, y: e.clientY };
                sendInput({ kind: 'move', dx, dy });
              }
            }}
            onPointerUp={() => {
              padLastRef.current = null;
            }}
          >
            <span>Drag here to move Windows 11 cursor</span>
          </div>
          <div className="auto-btn-row">
            <button type="button" className="metal-btn primary" onClick={() => sendInput({ kind: 'click' })}>
              Left Click
            </button>
            <button type="button" className="metal-btn" onClick={() => sendInput({ kind: 'rightclick' })}>
              Right Click
            </button>
            <button type="button" className="metal-btn" onClick={() => sendInput({ kind: 'scroll', delta: 120 })}>
              Scroll ↑
            </button>
            <button type="button" className="metal-btn" onClick={() => sendInput({ kind: 'scroll', delta: -120 })}>
              Scroll ↓
            </button>
          </div>
          <form
            className="auto-url-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!kbText) return;
              sendInput({ kind: 'type', text: kbText });
              setKbText('');
              onToast('Typed text on Windows 11 PC');
            }}
          >
            <Keyboard size={13} strokeWidth={2} />
            <input
              type="text"
              className="auto-url-input"
              value={kbText}
              onChange={(e) => setKbText(e.target.value)}
              placeholder="Type text onto Windows 11 PC..."
            />
            <button type="submit" className="metal-btn primary">
              <Send size={11} strokeWidth={2.2} />
            </button>
          </form>
        </section>

        <section className="auto-card">
          <span className="auto-card-title">CLIPBOARD & DESK PAD SYNC</span>
          <div className="auto-btn-row">
            <button type="button" className="metal-btn" onClick={pushClip}>
              <ArrowUpFromLine size={11} strokeWidth={2.2} />
              <span>Push Clip → PC</span>
            </button>
            <button type="button" className="metal-btn" onClick={pullClip}>
              <ArrowDownToLine size={11} strokeWidth={2.2} />
              <span>Pull Clip ← PC</span>
            </button>
            <button type="button" className="metal-btn" onClick={() => syncNotes('push')}>
              <ArrowUpFromLine size={11} strokeWidth={2.2} />
              <span>Push Notes</span>
            </button>
            <button type="button" className="metal-btn" onClick={() => syncNotes('pull')}>
              <ArrowDownToLine size={11} strokeWidth={2.2} />
              <span>Pull Notes</span>
            </button>
          </div>
        </section>

        <section className="auto-card">
          <span className="auto-card-title">REMOTE PC CONTROL</span>
          <div className="pc-remote-grid">
            <button type="button" className="util-tile accent" onClick={() => sendPcAction('antigravity')}>
              <Star size={14} strokeWidth={2.2} fill="currentColor" />
              <span>★ Antigravity</span>
            </button>
            <button type="button" className="util-tile" onClick={() => sendPcAction('rom-studio')}>
              <Gamepad2 size={14} strokeWidth={2} />
              <span>3D ROM Studio</span>
            </button>
            <button type="button" className="util-tile" onClick={() => sendPcAction('xbox-game-gui')}>
              <Gamepad2 size={14} strokeWidth={2} />
              <span>Xbox Game GUI</span>
            </button>
            <button type="button" className="util-tile" onClick={() => sendPcAction('media-play-pause')}>
              <Play size={14} strokeWidth={2} />
              <span>Play / Pause</span>
            </button>
            <button type="button" className="util-tile" onClick={() => sendPcAction('volume-mute')}>
              <VolumeX size={14} strokeWidth={2} />
              <span>Mute PC</span>
            </button>
            <button type="button" className="util-tile" onClick={() => sendPcAction('lock')}>
              <Lock size={14} strokeWidth={2} />
              <span>Lock PC</span>
            </button>
          </div>
          <form
            className="auto-url-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!urlToSend.trim()) return;
              sendPcAction('open-url', urlToSend.trim());
              setUrlToSend('');
            }}
          >
            <input
              type="text"
              className="auto-url-input"
              value={urlToSend}
              onChange={(e) => setUrlToSend(e.target.value)}
              placeholder="Send link to open on Windows 11..."
            />
            <button type="submit" className="metal-btn primary">
              <Send size={11} strokeWidth={2.2} />
              <span>Open</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
