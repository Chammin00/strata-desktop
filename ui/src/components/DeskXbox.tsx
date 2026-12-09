import { useState } from 'react';
import {
  Bluetooth,
  Cloud,
  Film,
  Gamepad2,
  Library,
  MonitorPlay,
  Power,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { hapticApprove } from '../utils/haptics';

export const XBOX_WAKE_STORAGE_KEY = 'cham.xboxWake.v1';

export interface XboxWakeConfig {
  liveId: string;
  ip: string;
}

export function loadXboxWakeConfig(): XboxWakeConfig {
  try {
    const raw = window.localStorage.getItem(XBOX_WAKE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<XboxWakeConfig>;
      return { liveId: parsed.liveId ?? '', ip: parsed.ip ?? '' };
    }
  } catch {
    // ignore
  }
  return { liveId: '', ip: '' };
}

interface DeskXboxProps {
  isAndroid: boolean;
  onAction: (action: string, extra?: string) => void;
  onOpenUrl: (url: string) => void;
  onOpenReelsStudio?: () => void;
  onGameMode: () => void;
  onClose?: () => void;
}

export function DeskXbox({
  isAndroid,
  onAction,
  onOpenUrl,
  onOpenReelsStudio,
  onGameMode,
  onClose,
}: DeskXboxProps) {
  const [wakeCfg, setWakeCfg] = useState<XboxWakeConfig>(() => loadXboxWakeConfig());
  const [showWakeSetup, setShowWakeSetup] = useState<boolean>(() => !loadXboxWakeConfig().liveId);

  const saveWakeCfg = (next: XboxWakeConfig) => {
    setWakeCfg(next);
    try {
      window.localStorage.setItem(XBOX_WAKE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handlePowerOnXbox = () => {
    if (!wakeCfg.liveId.trim()) {
      setShowWakeSetup(true);
      return;
    }
    hapticApprove();
    onAction('xbox-power-on', `${wakeCfg.liveId.trim()}|${wakeCfg.ip.trim()}`);
  };
  return (
    <aside className="desk-xbox" aria-label="Cham Desk Xbox Series X Hub">
      <div className="xbox-chassis">
        {/* Green Concave Series X Vent Strip */}
        <div className="xbox-top-vent" aria-hidden="true" />

        <div className="xbox-head">
          <span className="xbox-brand">
            <span className="xbox-power-ring" aria-hidden="true">
              <Power size={10} strokeWidth={2.6} />
            </span>
            <span>XBOX SERIES X</span>
          </span>
          {onClose && (
            <button
              type="button"
              className="weather-mini-btn"
              onClick={onClose}
              aria-label="Close Xbox Hub"
              title="Close Xbox Hub"
            >
              <X size={11} strokeWidth={2.2} />
            </button>
          )}
        </div>

        <div className="xbox-grid">
          <button type="button" className="xbox-tile accent" onClick={handlePowerOnXbox}>
            <Power size={16} strokeWidth={2.4} />
            <span>Power On Xbox</span>
          </button>

          <button
            type="button"
            className="xbox-tile"
            onClick={() => setShowWakeSetup((v) => !v)}
            title="Configure Xbox Live Device ID & IP for Sigil X Power-On"
          >
            <Settings size={15} strokeWidth={2} />
            <span>Wake Setup</span>
          </button>

          <button type="button" className="xbox-tile primary" onClick={() => onAction('xbox-app')}>
            <Gamepad2 size={16} strokeWidth={2} />
            <span>Xbox App</span>
          </button>

          <button type="button" className="xbox-tile primary" onClick={() => onAction('xbox-cloud')}>
            <Cloud size={16} strokeWidth={2} />
            <span>Cloud Gaming</span>
          </button>

          <button
            type="button"
            className="xbox-tile"
            onClick={() => onOpenUrl('https://www.xbox.com/consoles/remote-play')}
          >
            <MonitorPlay size={15} strokeWidth={1.9} />
            <span>Remote Play</span>
          </button>

          <button type="button" className="xbox-tile" onClick={() => onAction('xbox-game-gui')}>
            <Library size={15} strokeWidth={1.9} />
            <span>Xbox Game GUI</span>
          </button>

          <button type="button" className="xbox-tile" onClick={() => onAction('rom-studio')}>
            <Gamepad2 size={15} strokeWidth={1.9} />
            <span>3D ROM Studio</span>
          </button>

          <button type="button" className="xbox-tile accent" onClick={onGameMode}>
            <Sparkles size={15} strokeWidth={1.9} />
            <span>Game Mode</span>
          </button>

          {onOpenReelsStudio && (
            <button type="button" className="xbox-tile primary" onClick={onOpenReelsStudio}>
              <Film size={15} strokeWidth={1.9} />
              <span>Reels Approval</span>
            </button>
          )}

          {isAndroid && (
            <button type="button" className="xbox-tile" onClick={() => onAction('bt-settings')}>
              <Bluetooth size={15} strokeWidth={1.9} />
              <span>Controllers</span>
            </button>
          )}

          <button
            type="button"
            className="xbox-tile"
            onClick={() => onOpenUrl('https://www.xbox.com/xbox-game-pass')}
          >
            <Cloud size={15} strokeWidth={1.9} />
            <span>Game Pass</span>
          </button>
        </div>

        {showWakeSetup && (
          <div className="xbox-wake-setup">
            <span className="approval-field-label">XBOX SERIES X WI-FI WAKE (SIGIL X)</span>
            <input
              type="text"
              className="auto-url-input"
              value={wakeCfg.liveId}
              onChange={(e) => saveWakeCfg({ ...wakeCfg, liveId: e.target.value })}
              placeholder="Xbox Live Device ID (e.g. FD00123456789ABC)"
            />
            <input
              type="text"
              className="auto-url-input"
              value={wakeCfg.ip}
              onChange={(e) => saveWakeCfg({ ...wakeCfg, ip: e.target.value })}
              placeholder="Xbox IP (optional — leave blank for Wi-Fi broadcast)"
            />
          </div>
        )}
      </div>
    </aside>
  );
}
