import { useRef, useState } from 'react';
import {
  Bluetooth,
  Calendar,
  Coffee,
  Columns2,
  Flashlight,
  Gamepad2,
  Globe,
  Mail,
  MessageSquare,
  Moon,
  Radio,
  Sparkles,
  Star,
  StickyNote,
  Sun,
  Video,
  Volume2,
  Wifi,
  X,
  Youtube,
  Zap,
} from 'lucide-react';
import type { SystemTelemetry } from '../types';
import { hapticSwitch, hapticTick } from '../utils/haptics';

interface HyperControlCenterProps {
  isAndroid: boolean;
  telemetry: SystemTelemetry | null;
  onAction: (action: string, value?: number, extra?: string) => void;
  onRoombaBoost: () => void;
  onClose: () => void;
}

export function HyperControlCenter({
  isAndroid,
  telemetry,
  onAction,
  onRoombaBoost,
  onClose,
}: HyperControlCenterProps) {
  const [deckStyle, setDeckStyle] = useState<'cyberdeck' | 'navy'>(() => {
    try {
      const saved = window.localStorage.getItem('cham.foldDeckStyle.v1');
      return saved === 'navy' ? 'navy' : 'cyberdeck';
    } catch {
      return 'cyberdeck';
    }
  });
  const [localVol, setLocalVol] = useState<number>(telemetry?.volumePercent ?? 60);
  const [localBright, setLocalBright] = useState<number>(telemetry?.brightnessPercent ?? 75);
  const knobDragRef = useRef<{ startX: number; startVal: number; lastStep: number } | null>(null);

  const brightness = telemetry?.brightnessPercent ?? localBright;
  const volume = telemetry?.volumePercent ?? localVol;
  const memPct = telemetry?.memoryPercent ?? 42;
  const storPct = telemetry?.storagePercent ?? 61;
  const batPct = telemetry?.batteryPercent ?? 88;

  const toggleStyle = () => {
    hapticSwitch();
    setDeckStyle((prev) => {
      const next = prev === 'cyberdeck' ? 'navy' : 'cyberdeck';
      try {
        window.localStorage.setItem('cham.foldDeckStyle.v1', next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const fireSwitch = (action: string) => {
    hapticSwitch();
    onAction(action);
  };

  const setVol = (v: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(v)));
    setLocalVol(clamped);
    onAction('set-volume', clamped);
  };

  const setBright = (v: number) => {
    const clamped = Math.max(10, Math.min(100, Math.round(v)));
    setLocalBright(clamped);
    onAction('set-brightness', clamped);
  };

  return (
    <div
      className={`cham-fold-deck style-${deckStyle}`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Recessed Corner Hardware Screws (Style 3 Cyberdeck) */}
      <span className="deck-screw tl" aria-hidden="true" />
      <span className="deck-screw tr" aria-hidden="true" />
      <span className="deck-screw bl" aria-hidden="true" />
      <span className="deck-screw br" aria-hidden="true" />

      {/* Faceplate Header */}
      <div className="fold-deck-head">
        <div className="fold-deck-brand">
          <span className="fold-deck-led" aria-hidden="true" />
          <Zap size={14} strokeWidth={2.5} />
          <span>CHAM FOLD DECK</span>
        </div>
        <div className="fold-deck-head-right">
          <button
            type="button"
            className="fold-style-pill"
            onClick={toggleStyle}
            title="Switch between Style 3 Cyberdeck & Style 1 Navy Luxury"
          >
            {deckStyle === 'cyberdeck' ? 'CYBER' : 'NAVY'}
          </button>
          <button
            type="button"
            className="fold-boost-chip"
            onClick={() => {
              hapticSwitch();
              onRoombaBoost();
            }}
            title="Roomba RAM Boost"
          >
            <Sparkles size={11} strokeWidth={2.3} />
            <span>Boost</span>
          </button>
          <button
            type="button"
            className="fold-close-btn"
            onClick={() => {
              hapticTick();
              onClose();
            }}
            aria-label="Close Fold Control Deck"
          >
            <X size={14} strokeWidth={2.3} />
          </button>
        </div>
      </div>

      {/* Top Instrument Row: Dot-Matrix Amber LED Readout + Knurled Rotary Volume Dial */}
      <div className="cyber-instrument-row">
        <div className="cyber-dotmatrix-screen" aria-label="System Telemetry">
          <div className="dotmatrix-line">
            <span className="dm-val tabular">{String(batPct).padStart(2, '0')}%</span>
            <span className="dm-tag">BAT</span>
            <span className="dm-sep">·</span>
            <span className="dm-val tabular">{String(memPct).padStart(2, '0')}%</span>
            <span className="dm-tag">RAM</span>
          </div>
          <div className="dotmatrix-line">
            <span className="dm-val tabular">{String(storPct).padStart(2, '0')}%</span>
            <span className="dm-tag">DSK</span>
            <span className="dm-sep">·</span>
            <span className="dm-val tabular">{String(volume).padStart(2, '0')}%</span>
            <span className="dm-tag">VOL</span>
          </div>
        </div>

        <div
          className="cyber-rotary-dial"
          role="slider"
          aria-label="Master Volume Rotary Dial"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={volume}
          tabIndex={0}
          title={`Drag knob left/right · Volume ${volume}%`}
          style={{ '--dial-deg': `${-135 + (volume / 100) * 270}deg` } as React.CSSProperties}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            knobDragRef.current = { startX: e.clientX, startVal: volume, lastStep: Math.floor(volume / 10) };
          }}
          onPointerMove={(e) => {
            if (!knobDragRef.current) return;
            const next = Math.max(0, Math.min(100, Math.round(knobDragRef.current.startVal + (e.clientX - knobDragRef.current.startX) * 0.9)));
            const step = Math.floor(next / 10);
            if (step !== knobDragRef.current.lastStep) {
              knobDragRef.current.lastStep = step;
              hapticTick();
            }
            setVol(next);
          }}
          onPointerUp={() => {
            knobDragRef.current = null;
          }}
        >
          <span className="cyber-dial-notch" />
        </div>
      </div>

      {/* Main Split Body: 4x2 Recessed Hardware Keys + Segmented Vertical Studio Faders */}
      <div className="fold-deck-body">
        <div className="fold-pad-grid">
          <button type="button" className="fold-hw-key lit" onClick={() => fireSwitch('wifi-settings')} title="Wi-Fi">
            <span className="hw-key-dot green" />
            <Wifi size={19} strokeWidth={2.2} />
            <span>Wi-Fi</span>
          </button>
          <button type="button" className="fold-hw-key lit" onClick={() => fireSwitch('bt-settings')} title="Bluetooth">
            <span className="hw-key-dot red" />
            <Bluetooth size={19} strokeWidth={2.2} />
            <span>BT</span>
          </button>
          <button
            type="button"
            className={`fold-hw-key ${telemetry?.torchEnabled ? 'gold-lit' : ''}`}
            onClick={() => fireSwitch('toggle-torch')}
            title="Flashlight"
          >
            <span className="hw-key-dot amber" />
            <Flashlight size={19} strokeWidth={2.2} />
            <span>Torch</span>
          </button>
          <button type="button" className="fold-hw-key" onClick={() => fireSwitch('dnd-settings')} title="Do Not Disturb">
            <span className="hw-key-dot" />
            <Moon size={19} strokeWidth={2.2} />
            <span>DND</span>
          </button>
          <button type="button" className="fold-hw-key" onClick={() => fireSwitch('hotspot-settings')} title="Hotspot">
            <span className="hw-key-dot green" />
            <Radio size={19} strokeWidth={2.2} />
            <span>Spot</span>
          </button>
          <button
            type="button"
            className={`fold-hw-key ${telemetry?.keepAwake ? 'gold-lit' : ''}`}
            onClick={() => fireSwitch('toggle-awake')}
            title="Keep Screen Awake"
          >
            <span className="hw-key-dot amber" />
            <Coffee size={19} strokeWidth={2.2} />
            <span>Awake</span>
          </button>
          <button type="button" className="fold-hw-key" onClick={() => fireSwitch('screen-record')} title="Screen Record">
            <span className="hw-key-dot red" />
            <Video size={19} strokeWidth={2.2} />
            <span>Rec</span>
          </button>
          <button type="button" className="fold-hw-key" onClick={() => fireSwitch('samsung-dex')} title="Samsung DeX">
            <span className="hw-key-dot green" />
            <Columns2 size={19} strokeWidth={2.2} />
            <span>DeX</span>
          </button>
        </div>

        {/* Segmented LED Studio Faders (Brightness & Volume) */}
        <div className="fold-faders-col">
          <label className="fold-fader-slot" title={`Brightness ${brightness}%`}>
            <div className="fold-fader-track segmented">
              <div className="fold-fader-fill amber segmented-bars" style={{ height: `${brightness}%` }} />
              <input
                type="range"
                className="fold-fader-input"
                min={10}
                max={100}
                value={brightness}
                onChange={(e) => setBright(Number(e.target.value))}
                disabled={!isAndroid && false}
              />
            </div>
            <Sun size={14} strokeWidth={2.3} />
          </label>

          <label className="fold-fader-slot" title={`Volume ${volume}%`}>
            <div className="fold-fader-track segmented">
              <div className="fold-fader-fill amber segmented-bars" style={{ height: `${volume}%` }} />
              <input
                type="range"
                className="fold-fader-input"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => setVol(Number(e.target.value))}
              />
            </div>
            <Volume2 size={14} strokeWidth={2.3} />
          </label>
        </div>
      </div>

      {/* Bottom Split-Screen App Pair Pills */}
      <div className="fold-pairs-strip">
        <button
          type="button"
          className="fold-pair-pill accent"
          onClick={() => {
            hapticTick();
            onAction('app-pair', undefined, 'https://antigravity.google|com.android.chrome');
          }}
          title="Split Pair: ★ Antigravity + Chrome"
        >
          <span className="pair-icons">
            <Star size={11} fill="currentColor" />
            <Globe size={11} />
          </span>
          <span>AI + Web</span>
        </button>

        <button
          type="button"
          className="fold-pair-pill"
          onClick={() => {
            hapticTick();
            onAction('app-pair', undefined, 'com.google.android.youtube|com.google.android.keep');
          }}
          title="Split Pair: YouTube + Notes"
        >
          <span className="pair-icons">
            <Youtube size={11} />
            <StickyNote size={11} />
          </span>
          <span>YT + Pad</span>
        </button>

        <button
          type="button"
          className="fold-pair-pill"
          onClick={() => {
            hapticTick();
            onAction('app-pair', undefined, 'com.microsoft.xboxone.smartglass|com.discord');
          }}
          title="Split Pair: Xbox + Discord"
        >
          <span className="pair-icons">
            <Gamepad2 size={11} />
            <MessageSquare size={11} />
          </span>
          <span>Xbox + Chat</span>
        </button>

        <button
          type="button"
          className="fold-pair-pill"
          onClick={() => {
            hapticTick();
            onAction('app-pair', undefined, 'com.google.android.gm|com.google.android.calendar');
          }}
          title="Split Pair: Gmail + Calendar"
        >
          <span className="pair-icons">
            <Mail size={11} />
            <Calendar size={11} />
          </span>
          <span>Mail + Cal</span>
        </button>
      </div>
    </div>
  );
}
