import { useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Film,
  Gamepad2,
  Palette,
  PenTool,
  Plus,
  Power,
  Sparkles,
} from 'lucide-react';
import { hapticSwitch, hapticTick } from '../utils/haptics';

export interface EdgeTopApp {
  id: string;
  name: string;
  icon: React.ReactNode;
  onClick: () => void;
  onHoldHalf?: () => void;
}

interface SmartSidebarProps {
  onQuickLaunch: (matchTerms: string[], fallbackUrl: string, fallbackAction?: string, launchSize?: 'full' | 'half') => void;
  onOpenSigils: () => void;
  onTakeScreenshot: () => void;
  onPowerXbox: () => void;
  onOpenVideos: () => void;
  onOpenAiKiosk: () => void;
  onLaunchAppPair: (pair: 'ai-yt' | 'xbox-ig') => void;
  topApps: EdgeTopApp[];
  onGameMode: () => void;
  onVoiceAssistant: () => void;
  onAddApp: () => void;
  onOpenCustomizer: () => void;
}

export function SmartSidebar({
  onOpenSigils,
  onTakeScreenshot,
  onPowerXbox,
  onOpenVideos,
  onOpenAiKiosk,
  onLaunchAppPair,
  topApps,
  onAddApp,
  onOpenCustomizer,
}: SmartSidebarProps) {
  const [open, setOpen] = useState(false);

  const runAndClose = (fn: () => void) => {
    hapticTick();
    fn();
    setOpen(false);
  };

  return (
    <div
      className={`smart-sidebar-wrap iconic-edge ${open ? 'open' : ''}`}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="smart-sidebar-handle"
        onClick={() => {
          hapticTick();
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-label={open ? 'Close Edge Rail' : 'Open Edge Rail'}
        title="Cham Iconic Edge Rail"
      >
        {open ? <ChevronRight size={14} strokeWidth={2.2} /> : <ChevronLeft size={14} strokeWidth={2.2} />}
      </button>

      {open && (
        <aside className="smart-sidebar-panel edge-rail-slim" aria-label="Cham Iconic Edge Rail">
          <div className="edge-rail-col">
            {/* ZONE 1: QUICK SYMBOLS */}
            <button
              type="button"
              className="edge-icon-btn accent"
              onClick={() => runAndClose(onOpenSigils)}
              title="Gesture Sigils"
              aria-label="Gesture Sigils"
            >
              <PenTool size={18} strokeWidth={2.1} />
            </button>
            <button
              type="button"
              className="edge-icon-btn"
              onClick={() => {
                hapticSwitch();
                onTakeScreenshot();
                setOpen(false);
              }}
              title="Motion Screenshot"
              aria-label="Motion Screenshot"
            >
              <Camera size={18} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="edge-icon-btn xbox-glow"
              onClick={() => {
                hapticSwitch();
                onPowerXbox();
                setOpen(false);
              }}
              title="Power On Xbox Series X"
              aria-label="Power On Xbox"
            >
              <Power size={18} strokeWidth={2.3} />
            </button>
            <button
              type="button"
              className="edge-icon-btn"
              onClick={() => runAndClose(onOpenVideos)}
              title="Video Approval Queue"
              aria-label="Video Approval Queue"
            >
              <Film size={18} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="edge-icon-btn"
              onClick={() => runAndClose(onOpenAiKiosk)}
              title="AI Companion Kiosk"
              aria-label="AI Companion Kiosk"
            >
              <Sparkles size={18} strokeWidth={2} />
            </button>

            <span className="edge-rail-sep" aria-hidden="true" />

            {/* ZONE 2: 1-TAP SPLIT APP PAIRS */}
            <button
              type="button"
              className="edge-icon-btn pair"
              onClick={() => runAndClose(() => onLaunchAppPair('ai-yt'))}
              title="Split Pair: Antigravity + YouTube"
              aria-label="Split Pair Antigravity and YouTube"
            >
              <Columns2 size={17} strokeWidth={2.1} />
            </button>
            <button
              type="button"
              className="edge-icon-btn pair"
              onClick={() => runAndClose(() => onLaunchAppPair('xbox-ig'))}
              title="Split Pair: Xbox + Instagram"
              aria-label="Split Pair Xbox and Instagram"
            >
              <Gamepad2 size={17} strokeWidth={2.1} />
            </button>

            {/* ZONE 3: TOP 4 MOST-USED APPS */}
            {topApps.length > 0 && (
              <>
                <span className="edge-rail-sep" aria-hidden="true" />
                {topApps.slice(0, 4).map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    className="edge-icon-btn app-fav"
                    onClick={() => runAndClose(app.onClick)}
                    title={app.name}
                    aria-label={app.name}
                  >
                    {app.icon}
                  </button>
                ))}
              </>
            )}

            <span className="edge-rail-sep" aria-hidden="true" />

            <button
              type="button"
              className="edge-icon-btn"
              onClick={() => runAndClose(onAddApp)}
              title="Add App"
              aria-label="Add App"
            >
              <Plus size={17} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              className="edge-icon-btn"
              onClick={() => runAndClose(onOpenCustomizer)}
              title="Customize"
              aria-label="Customize"
            >
              <Palette size={17} strokeWidth={2} />
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
