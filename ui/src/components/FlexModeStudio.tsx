import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  BatteryCharging,
  Bell,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  Image as ImageIcon,
  Mic,
  Monitor,
  Moon,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  Shield,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sun,
  Timer,
  Video,
  Volume2,
  Zap,
} from 'lucide-react';

export type FlexTopMode = 'standby' | 'photos' | 'hifi' | 'desk';

export interface FlexActivePhoto {
  id: string;
  name: string;
  url: string;
  dateLabel?: string;
}

interface FlexModeStudioProps {
  hingeRatio: number;
  timeLabel: string;
  dateLabel: string;
  weatherTempF: number;
  weatherCondition: string;
  batteryPct: number;
  isCharging: boolean;
  healthScore: number;
  notifCount: number;
  nextEventTitle?: string;
  isMediaPlaying: boolean;
  nowPlayingTitle?: string;
  nowPlayingArtist?: string;
  activePhoto: FlexActivePhoto | null;
  photosCount: number;
  photoIndex: number;
  brightness: number;
  volume: number;
  keepAwake: boolean;
  stealthMode: boolean;
  onStepPhoto: (delta: number) => void;
  onAddPhotos: () => void;
  onToggleMediaPlay: () => void;
  onMediaPrev: () => void;
  onMediaNext: () => void;
  onSetBrightness: (val: number) => void;
  onSetVolume: (val: number) => void;
  onToggleKeepAwake: () => void;
  onToggleStealth: () => void;
  onOpenPanel: () => void;
  onOpenSuperOrb: () => void;
  onOpenDeviceCare: () => void;
  onTriggerAction: (action: string, extra?: string, value?: number) => void;
}

export function FlexModeStudio({
  hingeRatio,
  timeLabel,
  dateLabel,
  weatherTempF,
  weatherCondition,
  batteryPct,
  isCharging,
  healthScore,
  notifCount,
  nextEventTitle,
  isMediaPlaying,
  nowPlayingTitle,
  nowPlayingArtist,
  activePhoto,
  photosCount,
  photoIndex,
  brightness,
  volume,
  keepAwake,
  stealthMode,
  onStepPhoto,
  onAddPhotos,
  onToggleMediaPlay,
  onMediaPrev,
  onMediaNext,
  onSetBrightness,
  onSetVolume,
  onToggleKeepAwake,
  onToggleStealth,
  onOpenPanel,
  onOpenSuperOrb,
  onOpenDeviceCare,
  onTriggerAction,
}: FlexModeStudioProps) {
  const [topMode, setTopMode] = useState<FlexTopMode>(() => {
    try {
      const saved = localStorage.getItem('cham.fold.flexMode');
      if (saved === 'standby' || saved === 'photos' || saved === 'hifi' || saved === 'desk') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'standby';
  });
  const [nightOled, setNightOled] = useState(false);
  const [gestureHint, setGestureHint] = useState<string>(
    'Swipe ←/→ Track or Photo · ↑↓ Left Bright · ↑↓ Right Vol · 2× Tap Play'
  );
  const pointerStartRef = useRef<{ x: number; y: number; leftHalf: boolean; at: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  const selectMode = (mode: FlexTopMode) => {
    setTopMode(mode);
    try {
      localStorage.setItem('cham.fold.flexMode', mode);
    } catch {
      // ignore
    }
  };

  const handlePadDown = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      leftHalf: e.clientX - rect.left < rect.width / 2,
      at: Date.now(),
    };
  };

  const handlePadUp = (e: PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (absX > 36 && absX > absY) {
      if (topMode === 'photos' && photosCount > 1) {
        onStepPhoto(dx < 0 ? 1 : -1);
        setGestureHint(dx < 0 ? 'Next Photo Slide' : 'Previous Photo Slide');
      } else if (dx < 0) {
        onMediaNext();
        setGestureHint('Next Track');
      } else {
        onMediaPrev();
        setGestureHint('Previous Track');
      }
      return;
    }

    if (absY > 30 && absY >= absX) {
      const step = dy < 0 ? 12 : -12;
      if (start.leftHalf) {
        const nextB = Math.max(10, Math.min(100, brightness + step));
        onSetBrightness(nextB);
        setGestureHint(`Brightness ${nextB}%`);
      } else {
        const nextV = Math.max(0, Math.min(100, volume + step));
        onSetVolume(nextV);
        setGestureHint(`Volume ${nextV}%`);
      }
      return;
    }

    if (absX < 14 && absY < 14) {
      const nowMs = Date.now();
      if (nowMs - lastTapRef.current < 320) {
        lastTapRef.current = 0;
        onToggleMediaPlay();
        setGestureHint(isMediaPlaying ? 'Paused Media' : 'Playing Media');
      } else {
        lastTapRef.current = nowMs;
      }
    }
  };

  const hingePct = Math.round(Math.min(0.56, Math.max(0.42, hingeRatio)) * 100);

  return (
    <div
      className={`oneui-flex-shell${nightOled ? ' is-night-oled' : ''}`}
      style={{ '--hinge-top': `${hingePct}%` } as CSSProperties}
    >
      {/* UPPER ANGLED HALF (Above the Fold Crease) */}
      <section className="oneui-flex-top" aria-label="Flex mode upper display">
        {topMode === 'standby' && (
          <div className="flex-standby-stage">
            <div className="flex-standby-eyebrow">
              <span>{dateLabel}</span>
              <span>·</span>
              <span>
                {weatherTempF}° {weatherCondition}
              </span>
            </div>
            <h1 className="flex-standby-clock oneui-tabular">{timeLabel}</h1>
            <div className="flex-standby-pills">
              <span className="flex-meta-pill">
                <BatteryCharging size={12} />
                {batteryPct}%{isCharging ? ' Charging' : ''}
              </span>
              <span className="flex-meta-pill">
                <Calendar size={12} />
                {stealthMode ? 'Hidden · Stealth' : nextEventTitle || 'Calendar Clear'}
              </span>
              <span className="flex-meta-pill">
                <ShieldCheck size={12} />
                Care {healthScore}
              </span>
            </div>
          </div>
        )}

        {topMode === 'photos' && (
          <div className="flex-photos-stage">
            {activePhoto ? (
              <>
                <img
                  src={activePhoto.url}
                  alt=""
                  width={480}
                  height={320}
                  referrerPolicy="no-referrer"
                  className="oneui-photo-stage-ambient"
                  aria-hidden="true"
                />
                <div className="oneui-photo-stage-matte" aria-hidden="true" />
                <img
                  src={activePhoto.url}
                  alt={activePhoto.name}
                  width={480}
                  height={320}
                  referrerPolicy="no-referrer"
                  className="oneui-photo-stage-img is-fit"
                  onClick={() => onStepPhoto(1)}
                />
                <div className="flex-photo-clock-chip oneui-tabular">
                  {timeLabel} · {weatherTempF}°
                </div>
                {photosCount > 1 && (
                  <div className="flex-photo-nav-overlay">
                    <button
                      type="button"
                      className="flex-photo-step-btn"
                      onClick={() => onStepPhoto(-1)}
                      aria-label="Previous desk photo"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span className="flex-photo-counter oneui-tabular">
                      {(photoIndex % photosCount) + 1}/{photosCount}
                    </span>
                    <button
                      type="button"
                      className="flex-photo-step-btn"
                      onClick={() => onStepPhoto(1)}
                      aria-label="Next desk photo"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex-photos-empty">
                <div className="flex-photos-empty-title">Google Photos Desk Frame</div>
                <div className="flex-photos-empty-sub">
                  Pick from Google Photos or link a shared album on Home to display upright desk slides here.
                </div>
                <button type="button" className="flex-cta-gold" onClick={onAddPhotos}>
                  <Plus size={13} /> Add Google Photos
                </button>
              </div>
            )}
          </div>
        )}

        {topMode === 'hifi' && (
          <div className="flex-hifi-stage">
            <div className="flex-hifi-crts">
              <div className="flex-hifi-crt-box">
                <img
                  src="./sprites/media/dk-dkc1-intro.gif"
                  alt="Donkey Kong Boombox"
                  width={136}
                  height={92}
                  className="flex-hifi-gif"
                />
              </div>
              <div className="flex-hifi-crt-box">
                <img
                  src="./sprites/media/diddy-boombox.gif"
                  alt="Diddy Kong Boombox"
                  width={136}
                  height={92}
                  className="flex-hifi-gif"
                />
              </div>
            </div>
            <div className="flex-hifi-meta">
              <span className={`flex-hifi-badge${isMediaPlaying ? ' is-live' : ''}`}>
                {isMediaPlaying ? 'NOW PLAYING' : 'HI-FI STANDBY'}
              </span>
              <div className="flex-hifi-track">
                {nowPlayingTitle || 'YouTube Music Desk Deck'}
              </div>
              <div className="flex-hifi-artist">
                {nowPlayingArtist || 'Use the Flex Deck below to play, skip, or swipe'}
              </div>
            </div>
          </div>
        )}

        {topMode === 'desk' && (
          <div className="flex-desk-stage">
            <div className="flex-desk-header">
              <span className="flex-desk-clock oneui-tabular">{timeLabel}</span>
              <span className="flex-meta-pill">
                <Bell size={11} /> {stealthMode ? 'Stealth ON' : `${notifCount} alerts`}
              </span>
              <button type="button" className="flex-meta-pill is-btn" onClick={onOpenDeviceCare}>
                <ShieldCheck size={11} /> Care {healthScore}
              </button>
            </div>
            <div className="flex-desk-cards">
              <button
                type="button"
                className="flex-desk-tile"
                onClick={() => onTriggerAction('camera')}
              >
                <Camera size={18} color="#f0dfb8" />
                <span>Tripod Camera</span>
              </button>
              <button
                type="button"
                className="flex-desk-tile"
                onClick={() => onTriggerAction('google-meet')}
              >
                <Video size={18} color="#60a5fa" />
                <span>Hover Call</span>
              </button>
              <button
                type="button"
                className="flex-desk-tile"
                onClick={() => onTriggerAction('google-youtube')}
              >
                <Play size={18} color="#f87171" />
                <span>Stand Video</span>
              </button>
              <button
                type="button"
                className="flex-desk-tile"
                onClick={() => onTriggerAction('quick-timer', undefined, 5)}
              >
                <Timer size={18} color="#34d399" />
                <span>5m Desk Timer</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* LOWER FLAT HALF (Below the Fold Crease — Interactive Flex-Stop Deck) */}
      <section className="oneui-flex-bottom" aria-label="Samsung Flex Mode Panel">
        <div className="flex-crease-bar">
          <div className="flex-mode-tabs" role="tablist" aria-label="Flex mode upper display switcher">
            {(
              [
                { id: 'standby', label: 'StandBy', icon: <Clock size={11} /> },
                { id: 'photos', label: 'Photos', icon: <ImageIcon size={11} /> },
                { id: 'hifi', label: 'Hi-Fi', icon: <Music size={11} /> },
                { id: 'desk', label: 'Desk', icon: <Monitor size={11} /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={topMode === tab.id}
                className={`flex-mode-tab${topMode === tab.id ? ' is-active' : ''}`}
                onClick={() => selectMode(tab.id)}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="flex-crease-toggles">
            <button
              type="button"
              className={`flex-chip-toggle${nightOled ? ' is-on' : ''}`}
              onClick={() => setNightOled((v) => !v)}
              aria-pressed={nightOled}
              title="Ultra-dark amber bedside OLED clock mode"
            >
              <Moon size={11} /> Night
            </button>
            <button
              type="button"
              className={`flex-chip-toggle${keepAwake ? ' is-on' : ''}`}
              onClick={onToggleKeepAwake}
              aria-pressed={keepAwake}
              title="Keep Z Fold 6 display awake on desk stand"
            >
              <Zap size={11} /> Awake
            </button>
          </div>
        </div>

        <div className="flex-deck-mid">
          <div
            className="flex-gesture-pad"
            onPointerDown={handlePadDown}
            onPointerUp={handlePadUp}
            role="region"
            aria-label="Flex Gesture Touchpad"
          >
            <div className="flex-gesture-pad-title">Interactive Flex Pad</div>
            <div className="flex-gesture-pad-hint">{gestureHint}</div>
            <div className="flex-transport-row">
              <button
                type="button"
                className="flex-transport-btn"
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={onMediaPrev}
                aria-label="Previous track"
              >
                <SkipBack size={15} />
              </button>
              <button
                type="button"
                className="flex-transport-btn is-main"
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={onToggleMediaPlay}
                aria-label={isMediaPlaying ? 'Pause media' : 'Play media'}
              >
                {isMediaPlaying ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
              </button>
              <button
                type="button"
                className="flex-transport-btn"
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={onMediaNext}
                aria-label="Next track"
              >
                <SkipForward size={15} />
              </button>
            </div>
          </div>

          <div className="flex-sliders-col">
            <label className="flex-slider-card">
              <span className="flex-slider-head">
                <Sun size={13} color="#f0dfb8" />
                <span>Bright</span>
                <strong className="oneui-tabular">{brightness}%</strong>
              </span>
              <input
                type="range"
                min={10}
                max={100}
                value={brightness}
                onChange={(e) => onSetBrightness(Number(e.target.value))}
                className="flex-range"
                aria-label="Flex mode brightness"
              />
            </label>
            <label className="flex-slider-card">
              <span className="flex-slider-head">
                <Volume2 size={13} color="#60a5fa" />
                <span>Volume</span>
                <strong className="oneui-tabular">{volume}%</strong>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => onSetVolume(Number(e.target.value))}
                className="flex-range"
                aria-label="Flex mode volume"
              />
            </label>
          </div>
        </div>

        <div className="oneui-flex-bar">
          <button type="button" className="oneui-flex-btn" onClick={() => onTriggerAction('camera')}>
            <Camera size={16} />
            <span>Tripod</span>
          </button>
          <button type="button" className="oneui-flex-btn" onClick={() => onTriggerAction('take-screenshot')}>
            <Monitor size={16} />
            <span>Capture</span>
          </button>
          <button type="button" className="oneui-flex-btn" onClick={onOpenSuperOrb}>
            <Radio size={16} />
            <span>Super Orb</span>
          </button>
          <button type="button" className="oneui-flex-btn" onClick={() => onTriggerAction('voice-memo')}>
            <Mic size={16} />
            <span>Voice</span>
          </button>
          <button
            type="button"
            className={`oneui-flex-btn${stealthMode ? ' is-stealth' : ''}`}
            onClick={onToggleStealth}
          >
            {stealthMode ? <EyeOff size={16} /> : <Shield size={16} />}
            <span>Stealth</span>
          </button>
          <button type="button" className="oneui-flex-btn" onClick={onOpenPanel}>
            <Bell size={16} />
            <span>Panel</span>
          </button>
        </div>
      </section>
    </div>
  );
}
