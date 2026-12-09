import { useState } from 'react';
import {
  AlarmClock,
  BatteryCharging,
  Bell,
  Bluetooth,
  Calculator,
  Camera,
  Cast,
  ChevronDown,
  ChevronUp,
  Cpu,
  FlaskConical,
  FolderOpen,
  Gamepad2,
  GitBranch,
  Home,
  Languages,
  Laptop,
  Lock,
  Mic,
  Monitor,
  Play,
  PlaySquare,
  Radio,
  Settings,
  Shield,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Sun,
  Timer,
  Video,
  Volume1,
  Volume2,
  VolumeX,
  Wifi,
  Workflow,
} from 'lucide-react';
import type { ShellState, SystemTelemetry } from '../types';

interface AnalogConsoleProps {
  open: boolean;
  onToggleOpen: () => void;
  shellState: ShellState;
  telemetry: SystemTelemetry | null;
  timeString?: string;
  dateString?: string;
  onSwitchToWindows: () => void;
  onToggleReplaceMode: () => void;
  onToggleAutoStart: () => void;
  onSystemAction: (action: string, value?: number) => void;
}

function VuGauge({
  label,
  value,
  sublabel,
}: {
  label: string;
  value: number;
  sublabel: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  // Sweep needle from -52deg (0%) to +52deg (100%)
  const angle = -52 + (clamped / 100) * 104;

  return (
    <div className="vu-meter" aria-label={`${label}: ${clamped}%`}>
      <div className="vu-window">
        <div className="vu-scale">
          <span className="vu-tick t0">0</span>
          <span className="vu-tick t50">50</span>
          <span className="vu-tick t100">100</span>
          <div className="vu-arc" aria-hidden="true" />
          <div className="vu-redzone" aria-hidden="true" />
        </div>
        <div
          className="vu-needle"
          style={{ transform: `translateX(-50%) rotate(${angle}deg)` }}
          aria-hidden="true"
        />
        <div className="vu-pivot" aria-hidden="true" />
        <span className="vu-readout tabular">{clamped}%</span>
      </div>
      <div className="vu-footer">
        <span className="vu-label">{label}</span>
        <span className="vu-sub tabular">{sublabel}</span>
      </div>
    </div>
  );
}

export function AnalogConsole({
  open,
  onToggleOpen,
  shellState,
  telemetry,
  timeString,
  dateString,
  onSwitchToWindows,
  onToggleReplaceMode,
  onToggleAutoStart,
  onSystemAction,
}: AnalogConsoleProps) {
  const [knobAngle, setKnobAngle] = useState(0);
  const [mutedVisual, setMutedVisual] = useState(false);
  const [brightnessLocal, setBrightnessLocal] = useState<number | null>(null);
  const [volumeLocal, setVolumeLocal] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'hardware' | 'studio' | 'samsung' | 'home' | 'macros'>('hardware');
  const [deckStyle, setDeckStyle] = useState<'cyberdeck' | 'navy'>(() => {
    try {
      return window.localStorage.getItem('cham.foldDeckStyle.v1') === 'navy' ? 'navy' : 'cyberdeck';
    } catch {
      return 'cyberdeck';
    }
  });

  const toggleDeckStyle = (e: React.MouseEvent) => {
    e.stopPropagation();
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

  const isAndroid = shellState.platform === 'android';
  const isFlex = isAndroid && shellState.posture === 'flex';
  const brightnessVal = brightnessLocal ?? telemetry?.brightnessPercent ?? 75;
  const volumeVal = volumeLocal ?? telemetry?.volumePercent ?? 60;

  const updateVerticalPill = (
    clientY: number,
    rect: DOMRect,
    min: number,
    max: number,
    onChange: (val: number) => void
  ) => {
    const ratio = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const val = Math.round(min + ratio * (max - min));
    onChange(val);
  };

  const stepVolume = (dir: 'up' | 'down') => {
    setMutedVisual(false);
    setKnobAngle((prev) => Math.max(-135, Math.min(135, prev + (dir === 'up' ? 18 : -18))));
    onSystemAction(dir === 'up' ? 'volume-up' : 'volume-down');
  };

  const ringerMode = telemetry?.ringerMode ?? 'normal';
  const ringerLed = ringerMode === 'normal' ? 'green' : ringerMode === 'vibrate' ? 'amber' : 'red';
  const ringerLabel = ringerMode === 'normal' ? 'SOUND' : ringerMode === 'vibrate' ? 'VIBR' : 'MUTE';

  const batteryPct = telemetry?.batteryPercent ?? telemetry?.cpuPercent ?? 0;
  const batterySub = isAndroid
    ? [
        telemetry?.isCharging ? 'CHG' : null,
        telemetry?.batteryTempF ? `${telemetry.batteryTempF}°F` : null,
      ]
        .filter(Boolean)
        .join(' · ') || telemetry?.machineName || 'FOLD 6'
    : telemetry?.machineName ?? 'WIN11';

  return (
    <section
      className={`console-drawer console-style-${deckStyle} ${open ? 'open' : 'closed'} ${isAndroid ? 'android-console' : ''} ${isFlex ? 'flex-deck' : ''}`}
      aria-label={isAndroid ? 'Android Hardware Control Panel' : 'Analog Control Panel'}
    >
      <button
        type="button"
        className="console-handle"
        onClick={onToggleOpen}
        aria-expanded={open}
      >
        <span className="handle-rivet" aria-hidden="true" />
        <span className="console-power-led" aria-hidden="true" />
        <span className="handle-title">
          {isFlex ? 'CHAM FLEX DECK' : isAndroid ? 'CHAM FOLD DECK' : 'CHAM CONTROL DECK'}
        </span>
        <span className="handle-telemetry cyber-dm-bar tabular">
          {isAndroid
            ? `BAT ${batteryPct}%${telemetry?.isCharging ? ' CHG' : ''} · RAM ${telemetry?.memoryPercent ?? 0}%${
                telemetry?.storagePercent !== undefined ? ` · DSK ${telemetry.storagePercent}%` : ''
              }`
            : `CPU ${telemetry?.cpuPercent ?? 0}% · RAM ${telemetry?.memoryPercent ?? 0}%`}
        </span>
        <span
          role="button"
          tabIndex={0}
          className="console-style-badge"
          onClick={toggleDeckStyle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') toggleDeckStyle(e as unknown as React.MouseEvent);
          }}
          title="Switch Cyberdeck (Style 3) / Navy Luxury (Style 1)"
        >
          {deckStyle === 'cyberdeck' ? 'CYBER' : 'NAVY'}
        </span>
        {open ? <ChevronDown size={14} strokeWidth={2.2} /> : <ChevronUp size={14} strokeWidth={2.2} />}
        <span className="handle-rivet" aria-hidden="true" />
      </button>

      {open && (
        <div className="console-chassis-wrap">
          <span className="console-corner-screw tl" aria-hidden="true" />
          <span className="console-corner-screw tr" aria-hidden="true" />
          <span className="console-corner-screw bl" aria-hidden="true" />
          <span className="console-corner-screw br" aria-hidden="true" />
          <div className="console-silkscreen-strip" aria-hidden="true">
            <span className="console-vent-dots" />
            <span className="console-serial">CHAM-IND // FOLD-06 · MK-III HARDWARE DECK</span>
            <span className="console-vent-dots" />
          </div>
          {/* Half-Fold 90° Flex Mode Studio Strip */}
          {isFlex && (
            <div className="flex-mode-strip">
              <div className="flex-clock-block">
                <span className="flex-clock-time tabular">{timeString ?? '--:--'}</span>
                <span className="flex-clock-date">{dateString ?? ''}</span>
              </div>
              <div className="flex-status-pills">
                <button
                  type="button"
                  className="flex-pill action"
                  onClick={() => onSystemAction('quick-timer', 5)}
                  title="Start 5-minute timer"
                >
                  <Timer size={11} strokeWidth={2} /> 5m
                </button>
                <button
                  type="button"
                  className="flex-pill action"
                  onClick={() => onSystemAction('quick-timer', 15)}
                  title="Start 15-minute timer"
                >
                  15m
                </button>
                <button
                  type="button"
                  className="flex-pill action"
                  onClick={() => onSystemAction('alarms')}
                  title="Open Alarms"
                >
                  <AlarmClock size={11} strokeWidth={2} />
                </button>
                <span className="flex-pill active">HALF-FOLD 90°</span>
              </div>
            </div>
          )}

          {/* Quick Access Panel Tabs (Android) */}
          {isAndroid && (
            <div className="console-panel-tabs" role="tablist" aria-label="Quick Access Panels">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'hardware'}
                className={`console-tab-btn ${activeTab === 'hardware' ? 'active' : ''}`}
                onClick={() => setActiveTab('hardware')}
              >
                HARDWARE
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'studio'}
                className={`console-tab-btn ${activeTab === 'studio' ? 'active' : ''}`}
                onClick={() => setActiveTab('studio')}
              >
                MY STUDIO
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'samsung'}
                className={`console-tab-btn ${activeTab === 'samsung' ? 'active' : ''}`}
                onClick={() => setActiveTab('samsung')}
              >
                SAMSUNG PRO
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'home'}
                className={`console-tab-btn ${activeTab === 'home' ? 'active' : ''}`}
                onClick={() => setActiveTab('home')}
              >
                SMART HOME
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'macros'}
                className={`console-tab-btn ${activeTab === 'macros' ? 'active' : ''}`}
                onClick={() => setActiveTab('macros')}
              >
                MACROS
              </button>
            </div>
          )}

          {isAndroid && activeTab === 'studio' ? (
            <div className="quick-panel-grid">
              <button type="button" className="quick-tile accent" onClick={() => onSystemAction('my-youtube')}>
                <PlaySquare size={16} strokeWidth={1.9} />
                <span>Chase YouTube</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('yt-studio')}>
                <Video size={16} strokeWidth={1.9} />
                <span>YT Studio</span>
              </button>
              <button type="button" className="quick-tile accent" onClick={() => onSystemAction('my-github')}>
                <GitBranch size={16} strokeWidth={1.9} />
                <span>GitHub</span>
              </button>
              <button type="button" className="quick-tile accent" onClick={() => onSystemAction('rom-studio')}>
                <Gamepad2 size={16} strokeWidth={1.9} />
                <span>3D ROM Studio</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('media-crunchyroll')}>
                <Play size={16} strokeWidth={1.9} />
                <span>Crunchyroll</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('media-directv')}>
                <Monitor size={16} strokeWidth={1.9} />
                <span>DIRECTV</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('media-netflix')}>
                <PlaySquare size={16} strokeWidth={1.9} />
                <span>Netflix</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('media-amazon')}>
                <Video size={16} strokeWidth={1.9} />
                <span>Prime Video</span>
              </button>
            </div>
          ) : isAndroid && activeTab === 'samsung' ? (
            <div className="quick-panel-grid">
              <button type="button" className="quick-tile" onClick={() => onSystemAction('samsung-interpreter')}>
                <Languages size={16} strokeWidth={1.9} />
                <span>Interpreter</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('samsung-dex')}>
                <Monitor size={16} strokeWidth={1.9} />
                <span>Samsung DeX</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('samsung-link-windows')}>
                <Laptop size={16} strokeWidth={1.9} />
                <span>Link to PC</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('samsung-smart-view')}>
                <Cast size={16} strokeWidth={1.9} />
                <span>Smart View</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('samsung-labs')}>
                <FlaskConical size={16} strokeWidth={1.9} />
                <span>Fold Labs</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('samsung-routines')}>
                <Workflow size={16} strokeWidth={1.9} />
                <span>Routines</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('samsung-dolby')}>
                <Sliders size={16} strokeWidth={1.9} />
                <span>Dolby & EQ</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('samsung-secure-folder')}>
                <Shield size={16} strokeWidth={1.9} />
                <span>Secure Vault</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('samsung-battery-protect')}>
                <BatteryCharging size={16} strokeWidth={1.9} />
                <span>Battery Care</span>
              </button>
            </div>
          ) : isAndroid && activeTab === 'home' ? (
            <div className="quick-panel-grid">
              <button type="button" className="quick-tile accent" onClick={() => onSystemAction('nest-camera')}>
                <Bell size={16} strokeWidth={1.9} />
                <span>Nest Doorbell</span>
              </button>
              <button type="button" className="quick-tile accent" onClick={() => onSystemAction('blink-camera')}>
                <Video size={16} strokeWidth={1.9} />
                <span>Blink Camera</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('google-home')}>
                <Home size={16} strokeWidth={1.9} />
                <span>Google Home</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('toggle-torch')}>
                <Sun size={16} strokeWidth={1.9} />
                <span>{telemetry?.torchEnabled ? 'Torch ON' : 'Torch OFF'}</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('toggle-awake')}>
                <Sparkles size={16} strokeWidth={1.9} />
                <span>{telemetry?.keepAwake ? 'Awake ON' : 'Keep Awake'}</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('wifi-settings')}>
                <Wifi size={16} strokeWidth={1.9} />
                <span>Wi-Fi Panel</span>
              </button>
            </div>
          ) : isAndroid && activeTab === 'macros' ? (
            <div className="quick-panel-grid">
              <button type="button" className="quick-tile accent" onClick={() => onSystemAction('game-mode')}>
                <Gamepad2 size={16} strokeWidth={1.9} />
                <span>Game Mode</span>
              </button>
              <button type="button" className="quick-tile accent" onClick={() => onSystemAction('roomba-cleanup')}>
                <Sparkles size={16} strokeWidth={1.9} />
                <span>Roomba Clean</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('voice-assistant')}>
                <Mic size={16} strokeWidth={1.9} />
                <span>Voice AI</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('quick-timer', 5)}>
                <Timer size={16} strokeWidth={1.9} />
                <span>5m Timer</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('quick-timer', 15)}>
                <Timer size={16} strokeWidth={1.9} />
                <span>15m Timer</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('quick-timer', 30)}>
                <Timer size={16} strokeWidth={1.9} />
                <span>30m Timer</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('alarms')}>
                <AlarmClock size={16} strokeWidth={1.9} />
                <span>Alarms</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('calculator')}>
                <Calculator size={16} strokeWidth={1.9} />
                <span>Calculator</span>
              </button>
              <button type="button" className="quick-tile" onClick={() => onSystemAction('explorer')}>
                <FolderOpen size={16} strokeWidth={1.9} />
                <span>My Files</span>
              </button>
            </div>
          ) : (
          <div className="console-chassis">
            {/* Left: Live Analog VU Gauges */}
            <div className="console-module gauges-module">
              <VuGauge
                label={isAndroid ? 'BATTERY' : 'CPU LOAD'}
                value={isAndroid ? batteryPct : telemetry?.cpuPercent ?? 0}
                sublabel={batterySub}
              />
              <VuGauge
                label="MEMORY"
                value={telemetry?.memoryPercent ?? 0}
                sublabel={
                  telemetry ? `${telemetry.memoryUsedGb}/${telemetry.memoryTotalGb}G` : 'SYNC'
                }
              />
            </div>

            {/* Center: Mechanical Toggle Switches */}
            {isAndroid ? (
              <div className="console-module switches-module android-switches">
                <div className="hw-switch-unit">
                  <span className="hw-led green" aria-hidden="true" />
                  <button
                    type="button"
                    className="hw-toggle-btn"
                    onClick={onSwitchToWindows}
                    title="Switch to Samsung One UI Home"
                  >
                    <span className="hw-toggle-lever down" />
                  </button>
                  <span className="hw-label">ONE UI</span>
                </div>

                <div className="hw-switch-unit">
                  <span
                    className={`hw-led ${telemetry?.torchEnabled ? 'amber' : 'off'}`}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(telemetry?.torchEnabled)}
                    className="hw-toggle-btn"
                    onClick={() => onSystemAction('toggle-torch')}
                    title="Toggle Z Fold 6 Flashlight / Torch"
                  >
                    <span className={`hw-toggle-lever ${telemetry?.torchEnabled ? 'up' : 'down'}`} />
                  </button>
                  <span className="hw-label">TORCH</span>
                </div>

                <div className="hw-switch-unit">
                  <span className={`hw-led ${ringerLed}`} aria-hidden="true" />
                  <button
                    type="button"
                    className="hw-toggle-btn"
                    onClick={() => onSystemAction('cycle-ringer')}
                    title="Cycle Sound / Vibrate / Silent"
                  >
                    <span
                      className={`hw-toggle-lever ${ringerMode === 'normal' ? 'up' : 'down'}`}
                    />
                  </button>
                  <span className="hw-label">{ringerLabel}</span>
                </div>

                <div className="hw-switch-unit">
                  <span
                    className={`hw-led ${telemetry?.keepAwake ? 'green' : 'off'}`}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(telemetry?.keepAwake)}
                    className="hw-toggle-btn"
                    onClick={() => onSystemAction('toggle-awake')}
                    title="Keep screen awake in Flex Mode / on desk"
                  >
                    <span className={`hw-toggle-lever ${telemetry?.keepAwake ? 'up' : 'down'}`} />
                  </button>
                  <span className="hw-label">AWAKE</span>
                </div>
              </div>
            ) : (
              <div className="console-module switches-module">
                <div className="hw-switch-unit">
                  <span className="hw-led green" aria-hidden="true" />
                  <button
                    type="button"
                    className="hw-toggle-btn"
                    onClick={onSwitchToWindows}
                    title={`Return to Windows 11 (${shellState.hotkey})`}
                  >
                    <span className="hw-toggle-lever down" />
                  </button>
                  <span className="hw-label">WIN 11</span>
                </div>

                <div className="hw-switch-unit">
                  <span
                    className={`hw-led ${shellState.replaceMode ? 'amber' : 'off'}`}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={shellState.replaceMode}
                    className="hw-toggle-btn"
                    onClick={onToggleReplaceMode}
                    title="Hide or show the native Windows 11 taskbar"
                  >
                    <span className={`hw-toggle-lever ${shellState.replaceMode ? 'up' : 'down'}`} />
                  </button>
                  <span className="hw-label">REPLACE</span>
                </div>

                <div className="hw-switch-unit">
                  <span
                    className={`hw-led ${shellState.autoStartEnabled ? 'green' : 'off'}`}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(shellState.autoStartEnabled)}
                    className="hw-toggle-btn"
                    onClick={onToggleAutoStart}
                    title="Start Cham GUI automatically with Windows 11"
                  >
                    <span
                      className={`hw-toggle-lever ${shellState.autoStartEnabled ? 'up' : 'down'}`}
                    />
                  </button>
                  <span className="hw-label">STARTUP</span>
                </div>
              </div>
            )}

            {/* Right: Rotary Volume Knob, Brightness (Android) & System Keys */}
            <div className="console-module audio-module">
              <div className="knob-cluster">
                <button
                  type="button"
                  className="hw-mini-key"
                  onClick={() => stepVolume('down')}
                  aria-label="Volume down"
                  title="Volume down"
                >
                  <Volume1 size={13} strokeWidth={2} />
                </button>

                <div
                  className="rotary-knob"
                  onWheel={(e) => {
                    e.preventDefault();
                    stepVolume(e.deltaY < 0 ? 'up' : 'down');
                  }}
                  onClick={() => stepVolume('up')}
                  title="Scroll or tap to adjust volume"
                  role="button"
                  tabIndex={0}
                  aria-label="Master volume dial"
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') stepVolume('up');
                    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') stepVolume('down');
                  }}
                >
                  <div
                    className="rotary-cap"
                    style={{ transform: `rotate(${knobAngle}deg)` }}
                  >
                    <span className="rotary-notch" />
                  </div>
                </div>

                <button
                  type="button"
                  className="hw-mini-key"
                  onClick={() => stepVolume('up')}
                  aria-label="Volume up"
                  title="Volume up"
                >
                  <Volume2 size={13} strokeWidth={2} />
                </button>
              </div>

              <div className="transport-cluster">
                <button
                  type="button"
                  className="hw-key"
                  onClick={() => onSystemAction('media-prev')}
                  aria-label="Previous track"
                  title="Previous track"
                >
                  <SkipBack size={13} strokeWidth={2} />
                </button>
                <button
                  type="button"
                  className="hw-key"
                  onClick={() => onSystemAction('media-play-pause')}
                  aria-label="Play or pause"
                  title="Play / Pause"
                >
                  <Play size={13} strokeWidth={2} />
                </button>
                <button
                  type="button"
                  className="hw-key"
                  onClick={() => onSystemAction('media-next')}
                  aria-label="Next track"
                  title="Next track"
                >
                  <SkipForward size={13} strokeWidth={2} />
                </button>
                <button
                  type="button"
                  className={`hw-key ${mutedVisual ? 'lit-red' : ''}`}
                  onClick={() => {
                    setMutedVisual((m) => !m);
                    onSystemAction('volume-mute');
                  }}
                  aria-label="Mute volume"
                  title="Mute / Unmute"
                >
                  <VolumeX size={13} strokeWidth={2} />
                </button>
              </div>

              {isAndroid && (
                <div className="hyper-pill-faders" aria-label="HyperOS Vertical Volume and Brightness Faders">
                  <div
                    className="hyper-pill-track"
                    role="slider"
                    aria-label="Media Volume"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={volumeVal}
                    tabIndex={0}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      updateVerticalPill(
                        e.clientY,
                        e.currentTarget.getBoundingClientRect(),
                        0,
                        100,
                        (v) => {
                          setVolumeLocal(v);
                          onSystemAction('set-volume', v);
                        }
                      );
                    }}
                    onPointerMove={(e) => {
                      if (e.buttons !== 1) return;
                      updateVerticalPill(
                        e.clientY,
                        e.currentTarget.getBoundingClientRect(),
                        0,
                        100,
                        (v) => {
                          setVolumeLocal(v);
                          onSystemAction('set-volume', v);
                        }
                      );
                    }}
                  >
                    <div className="hyper-pill-fill" style={{ height: `${volumeVal}%` }} />
                    <div className="hyper-pill-overlay">
                      <Volume2 size={14} strokeWidth={2} />
                      <span className="tabular">{volumeVal}%</span>
                    </div>
                  </div>

                  <div
                    className="hyper-pill-track brightness"
                    role="slider"
                    aria-label="Screen Brightness"
                    aria-valuemin={10}
                    aria-valuemax={100}
                    aria-valuenow={brightnessVal}
                    tabIndex={0}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      updateVerticalPill(
                        e.clientY,
                        e.currentTarget.getBoundingClientRect(),
                        10,
                        100,
                        (v) => {
                          setBrightnessLocal(v);
                          onSystemAction('set-brightness', v);
                        }
                      );
                    }}
                    onPointerMove={(e) => {
                      if (e.buttons !== 1) return;
                      updateVerticalPill(
                        e.clientY,
                        e.currentTarget.getBoundingClientRect(),
                        10,
                        100,
                        (v) => {
                          setBrightnessLocal(v);
                          onSystemAction('set-brightness', v);
                        }
                      );
                    }}
                  >
                    <div className="hyper-pill-fill" style={{ height: `${brightnessVal}%` }} />
                    <div className="hyper-pill-overlay">
                      <Sun size={14} strokeWidth={2} />
                      <span className="tabular">{brightnessVal}%</span>
                    </div>
                  </div>
                </div>
              )}

              {isAndroid ? (
                <div className="system-keys">
                  <button
                    type="button"
                    className="hw-key wide"
                    onClick={() => onSystemAction('wifi-settings')}
                    title="Wi-Fi & Internet Panel"
                  >
                    <Wifi size={12} strokeWidth={2} />
                    <span>WI-FI</span>
                  </button>
                  <button
                    type="button"
                    className="hw-key wide"
                    onClick={() => onSystemAction('bt-settings')}
                    title="Bluetooth Settings"
                  >
                    <Bluetooth size={12} strokeWidth={2} />
                    <span>BT</span>
                  </button>
                  <button
                    type="button"
                    className="hw-key wide"
                    onClick={() => onSystemAction('display-settings')}
                    title="Display Settings"
                  >
                    <Monitor size={12} strokeWidth={2} />
                    <span>DISP</span>
                  </button>
                  <button
                    type="button"
                    className="hw-key wide"
                    onClick={() => onSystemAction('camera')}
                    title="Launch Camera"
                  >
                    <Camera size={12} strokeWidth={2} />
                    <span>CAM</span>
                  </button>
                  <button
                    type="button"
                    className="hw-key wide"
                    onClick={() => onSystemAction('game-mode')}
                    title="Game Mode (Keep-Awake + Vibrate + 90% Brightness)"
                  >
                    <Gamepad2 size={12} strokeWidth={2} />
                    <span>GAME</span>
                  </button>
                  <button
                    type="button"
                    className="hw-key wide"
                    onClick={() => onSystemAction('hotspot-settings')}
                    title="Hotspot & Wireless"
                  >
                    <Radio size={12} strokeWidth={2} />
                    <span>SPOT</span>
                  </button>
                  <button
                    type="button"
                    className="hw-key wide"
                    onClick={() => onSystemAction('battery-settings')}
                    title="Battery & Device Care"
                  >
                    <BatteryCharging size={12} strokeWidth={2} />
                    <span>BATT</span>
                  </button>
                </div>
              ) : (
                <div className="system-keys">
                  <button
                    type="button"
                    className="hw-key wide"
                    onClick={() => onSystemAction('taskmgr')}
                    title="Open Task Manager"
                  >
                    <Cpu size={12} strokeWidth={2} />
                    <span>TASK</span>
                  </button>
                  <button
                    type="button"
                    className="hw-key wide"
                    onClick={() => onSystemAction('settings')}
                    title="Open Windows 11 Settings"
                  >
                    <Settings size={12} strokeWidth={2} />
                    <span>WIN</span>
                  </button>
                  <button
                    type="button"
                    className="hw-key wide"
                    onClick={() => onSystemAction('lock')}
                    title="Lock Windows PC"
                  >
                    <Lock size={12} strokeWidth={2} />
                    <span>LOCK</span>
                  </button>
                </div>
              )}
            </div>
          </div>
          )}
        </div>
      )}
    </section>
  );
}
