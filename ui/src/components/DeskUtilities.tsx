import { useEffect, useState } from 'react';
import {
  AlarmClock,
  Calculator,
  Calendar,
  ClipboardCopy,
  Flashlight,
  FolderOpen,
  Mic,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  Sparkles,
  StickyNote,
  Timer,
  Video,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';

interface DeskUtilitiesProps {
  isAndroid: boolean;
  pcUrl?: string;
  torchEnabled?: boolean;
  clipboardHistory?: string[];
  onCopyClip?: (text: string) => void;
  onAction: (action: string, value?: number) => void;
  onOpenNotepad: () => void;
  onClose?: () => void;
}

export function DeskUtilities({
  isAndroid,
  pcUrl = 'http://192.168.1.100:8787',
  torchEnabled = false,
  clipboardHistory = [],
  onCopyClip,
  onAction,
  onOpenNotepad,
  onClose,
}: DeskUtilitiesProps) {
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [netStatus, setNetStatus] = useState<string>('');

  const runNetworkRadar = async () => {
    setNetStatus('Pinging...');
    const conn = (navigator as unknown as { connection?: { effectiveType?: string; downlink?: number } }).connection;
    const netInfo = conn ? `${conn.effectiveType ?? 'Wi-Fi'} · ${conn.downlink ?? '?'} Mbps` : 'Online';
    const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    const t0 = performance.now();
    try {
      const res = await fetch(`${base}/api/ping`);
      if (res.ok) {
        const ms = Math.max(1, Math.round(performance.now() - t0));
        setNetStatus(`${netInfo} · PC LAN ${ms}ms`);
        return;
      }
    } catch {
      // ignore
    }
    setNetStatus(`${netInfo} · PC LAN Offline`);
  };

  useEffect(() => {
    if (!swRunning) return;
    const start = Date.now() - swMs;
    const id = window.setInterval(() => {
      setSwMs(Date.now() - start);
    }, 100);
    return () => window.clearInterval(id);
  }, [swRunning]);

  const mins = Math.floor(swMs / 60000);
  const secs = Math.floor((swMs % 60000) / 1000);
  const tenths = Math.floor((swMs % 1000) / 100);
  const swDisplay = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;

  return (
    <aside className="desk-utilities" aria-label="Cham Desk Utilities Toolbox">
      <div className="util-cabinet">
        <div className="util-top">
          <span className="util-brand">
            <Wrench size={12} strokeWidth={2} />
            <span>DESK UTILITIES</span>
          </span>
          {onClose && (
            <button
              type="button"
              className="weather-mini-btn"
              onClick={onClose}
              aria-label="Close Utilities"
              title="Close Utilities"
            >
              <X size={11} strokeWidth={2.2} />
            </button>
          )}
        </div>

        {/* Built-in Live Stopwatch */}
        <div className="util-stopwatch">
          <span className="util-sw-readout tabular">{swDisplay}</span>
          <div className="util-sw-btns">
            <button
              type="button"
              className={`util-sw-btn ${swRunning ? 'active' : ''}`}
              onClick={() => setSwRunning((r) => !r)}
              aria-label={swRunning ? 'Pause stopwatch' : 'Start stopwatch'}
            >
              {swRunning ? <Pause size={12} strokeWidth={2.2} /> : <Play size={12} strokeWidth={2.2} />}
            </button>
            <button
              type="button"
              className="util-sw-btn"
              onClick={() => {
                setSwRunning(false);
                setSwMs(0);
              }}
              aria-label="Reset stopwatch"
            >
              <RotateCcw size={12} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Quick Countdown Timer Presets */}
        <div className="util-timer-row">
          <span className="util-timer-lbl">
            <Timer size={11} strokeWidth={2.2} />
            <span>Quick Timer</span>
          </span>
          <div className="util-timer-chips">
            {[1, 5, 15].map((m) => (
              <button
                key={m}
                type="button"
                className="util-timer-chip"
                onClick={() => onAction('quick-timer', m)}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>

        {/* #4 Network & PC LAN Latency Radar */}
        <div className="util-timer-row">
          <span className="util-timer-lbl">
            <Wifi size={11} strokeWidth={2.2} />
            <span>{netStatus || 'Net Radar'}</span>
          </span>
          <button type="button" className="util-timer-chip" onClick={runNetworkRadar}>
            Ping LAN
          </button>
        </div>

        {/* Clipboard History */}
        {clipboardHistory.length > 0 && (
          <div className="util-clip-strip">
            <span className="util-timer-lbl">
              <ClipboardCopy size={11} strokeWidth={2.2} />
              <span>Clipboard</span>
            </span>
            <div className="util-clip-list">
              {clipboardHistory.slice(0, 2).map((c, idx) => (
                <button
                  key={`${idx}-${c.slice(0, 10)}`}
                  type="button"
                  className="util-clip-pill"
                  onClick={() => onCopyClip?.(c)}
                  title="Tap to copy again"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Utility Tiles Grid */}
        <div className="util-grid">
          <button type="button" className="util-tile" onClick={() => onAction('calculator')}>
            <Calculator size={15} strokeWidth={1.9} />
            <span>Calculator</span>
          </button>

          <button type="button" className="util-tile" onClick={() => onAction('calendar')}>
            <Calendar size={15} strokeWidth={1.9} />
            <span>Calendar</span>
          </button>

          <button type="button" className="util-tile" onClick={onOpenNotepad}>
            <StickyNote size={15} strokeWidth={1.9} />
            <span>Desk Pad</span>
          </button>

          <button type="button" className="util-tile" onClick={() => onAction('explorer')}>
            <FolderOpen size={15} strokeWidth={1.9} />
            <span>Files</span>
          </button>

          <button type="button" className="util-tile" onClick={() => onAction('screen-record')}>
            <Video size={15} strokeWidth={1.9} />
            <span>Screen Rec</span>
          </button>

          <button type="button" className="util-tile" onClick={() => onAction('dnd-settings')}>
            <Moon size={15} strokeWidth={1.9} />
            <span>DND</span>
          </button>

          {isAndroid && (
            <>
              <button
                type="button"
                className={`util-tile ${torchEnabled ? 'lit' : ''}`}
                onClick={() => onAction('toggle-torch')}
              >
                <Flashlight size={15} strokeWidth={1.9} />
                <span>{torchEnabled ? 'Flash ON' : 'Flashlight'}</span>
              </button>

              <button type="button" className="util-tile" onClick={() => onAction('camera-lens')}>
                <ScanLine size={15} strokeWidth={1.9} />
                <span>QR / Scan</span>
              </button>

              <button type="button" className="util-tile" onClick={() => onAction('voice-recorder')}>
                <Mic size={15} strokeWidth={1.9} />
                <span>Recorder</span>
              </button>

              <button type="button" className="util-tile" onClick={() => onAction('alarms')}>
                <AlarmClock size={15} strokeWidth={1.9} />
                <span>Alarms</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="util-tile accent"
            onClick={() => onAction('roomba-cleanup')}
          >
            <Sparkles size={15} strokeWidth={1.9} />
            <span>Roomba Clean</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
