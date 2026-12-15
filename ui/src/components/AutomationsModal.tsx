import { useState } from 'react';
import {
  BatteryCharging,
  Bell,
  BookOpen,
  Camera,
  CloudUpload,
  Download,
  Gamepad2,
  Home,
  LogOut,
  Mic,
  Play,
  Plus,
  Share2,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import type { AutomationsConfig, NotificationSnapshot, RecentCommsState } from '../types';

export interface CustomMacroDef {
  id: string;
  name: string;
  steps: string[];
}

export type AppLaunchSize = 'full' | 'half' | 'third' | 'float';

const LAUNCH_SIZE_PRESETS = [
  'YouTube',
  'Messages',
  'Calculator',
  'Spotify',
  'Chrome',
  'Notes',
  'Xbox',
  'Crunchyroll',
];

export const MACRO_STEP_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'antigravity', label: '★ Antigravity' },
  { id: 'dim-40', label: 'Dim 40%' },
  { id: 'bright-90', label: 'Bright 90%' },
  { id: 'toggle-awake', label: 'Keep Awake' },
  { id: 'game-mode', label: 'Game Mode' },
  { id: 'music-ytmusic', label: 'YT Music' },
  { id: 'my-youtube', label: '@chaseham00 YT' },
  { id: 'xbox-app', label: 'Xbox App' },
  { id: 'rom-studio', label: '3D ROM Studio' },
  { id: 'blink-camera', label: 'Blink Cam' },
  { id: 'roomba-cleanup', label: 'Roomba Clean' },
  { id: 'quick-timer-5', label: '5m Timer' },
];

interface AutomationsModalProps {
  isAndroid: boolean;
  config: AutomationsConfig;
  customMacros: CustomMacroDef[];
  appLaunchSizes: Record<string, AppLaunchSize>;
  weatherSummary: string;
  dateString: string;
  notifications: NotificationSnapshot;
  recentComms: RecentCommsState;
  onChangeConfig: (patch: Partial<AutomationsConfig>) => void;
  onSetAppLaunchSize: (appKey: string, size: AppLaunchSize) => void;
  onAddMacro: (macro: CustomMacroDef) => void;
  onDeleteMacro: (id: string) => void;
  onRunMacro: (macro: CustomMacroDef) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onBackupToPc: () => void;
  onAction: (action: string, extra?: string) => void;
  onVoiceMemo: () => void;
  onQuickShare: () => void;
  onLeaveHome: () => void;
  onArriveHome: () => void;
  onAutoSortNow: () => void;
  onClose: () => void;
}

export function AutomationsModal({
  isAndroid,
  config,
  customMacros,
  appLaunchSizes,
  weatherSummary,
  dateString,
  notifications,
  recentComms,
  onChangeConfig,
  onSetAppLaunchSize,
  onAddMacro,
  onDeleteMacro,
  onRunMacro,
  onExportBackup,
  onImportBackup,
  onBackupToPc,
  onAction,
  onVoiceMemo,
  onQuickShare,
  onLeaveHome,
  onArriveHome,
  onAutoSortNow,
  onClose,
}: AutomationsModalProps) {
  const unreadAlerts = notifications.items.filter((n) => !n.ongoing).length;
  const [macroName, setMacroName] = useState('');
  const [selectedSteps, setSelectedSteps] = useState<string[]>(['antigravity', 'dim-40']);
  const [customAppKey, setCustomAppKey] = useState('');
  const [customAppSize, setCustomAppSize] = useState<AppLaunchSize>('half');

  const toggleStep = (stepId: string) => {
    setSelectedSteps((prev) =>
      prev.includes(stepId) ? prev.filter((s) => s !== stepId) : [...prev, stepId]
    );
  };

  return (
    <div className="auto-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <Zap size={14} strokeWidth={2.4} />
          <span>CHAM AUTOMATIONS & AI BRIEFING</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close Automations">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      <div className="auto-scroll">
        {/* #5 Morning AI Briefing Card */}
        <section className="auto-card briefing">
          <div className="auto-card-top">
            <span className="auto-card-title">
              <Sun size={13} strokeWidth={2.2} />
              <span>MORNING AI BRIEFING</span>
            </span>
            <span className="auto-chip-date">{dateString}</span>
          </div>
          <div className="briefing-stats">
            <span>Weather: <strong>{weatherSummary || 'Ready'}</strong></span>
            <span>Alerts: <strong>{unreadAlerts} unread</strong></span>
            <span>Latest Msg: <strong>{recentComms.messages[0]?.sender ?? 'None'}</strong></span>
          </div>
          <div className="auto-btn-row">
            <button type="button" className="metal-btn primary" onClick={() => onAction('antigravity')}>
              <Sparkles size={11} strokeWidth={2.2} />
              <span>★ Antigravity</span>
            </button>
            <button type="button" className="metal-btn" onClick={onVoiceMemo}>
              <Mic size={11} strokeWidth={2.2} />
              <span>Voice Memo → Pad</span>
            </button>
            <button type="button" className="metal-btn" onClick={onQuickShare}>
              <Share2 size={11} strokeWidth={2.2} />
              <span>1-Tap Share</span>
            </button>
          </div>
        </section>

        {/* #6 Smart Home Scenes */}
        <section className="auto-card">
          <span className="auto-card-title">
            <Home size={13} strokeWidth={2.2} />
            <span>SMART HOME SCENES (NEST · BLINK · ROOMBA)</span>
          </span>
          <div className="auto-scene-grid">
            <button type="button" className="auto-scene-btn leave" onClick={onLeaveHome}>
              <LogOut size={15} strokeWidth={2.2} />
              <span>Leaving Home</span>
              <small>Blink · Roomba · Maps</small>
            </button>
            <button type="button" className="auto-scene-btn home" onClick={onArriveHome}>
              <Home size={15} strokeWidth={2.2} />
              <span>I&apos;m Home</span>
              <small>Cams · TV · Xbox Ready</small>
            </button>
          </div>
        </section>

        {/* #10 Hardware Shake Gesture */}
        <section className="auto-card">
          <span className="auto-card-title">
            <Camera size={13} strokeWidth={2.2} />
            <span>SHAKE GESTURE {isAndroid ? '(Z FOLD 6 SENSOR)' : '(ANDROID)'}</span>
          </span>
          <div className="auto-seg-row">
            {(['camera', 'flashlight', 'off'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`auto-seg-btn ${config.shakeAction === mode ? 'active' : ''}`}
                onClick={() => onChangeConfig({ shakeAction: mode })}
              >
                {mode === 'camera'
                  ? 'Shake → Regular Camera'
                  : mode === 'flashlight'
                    ? 'Shake → Flashlight'
                    : 'Off'}
              </button>
            ))}
          </div>
          <p style={{ margin: '8px 0 0', fontSize: '0.74rem', opacity: 0.8, lineHeight: 1.45 }}>
            Also active: <strong>Double-Chop</strong> → Flashlight · <strong>Air-Flick Forward</strong> → Throw link/clipboard to PC · <strong>Face-Down Flip</strong> → Silence phone, mute &amp; lock PC
          </p>
        </section>

        {/* Live Automation Toggles */}
        <section className="auto-card">
          <span className="auto-card-title">
            <Bell size={13} strokeWidth={2.2} />
            <span>ZERO-TAP AUTO RULES</span>
          </span>
          <div className="auto-toggle-list">
            <label className="auto-toggle-row">
              <span>
                <strong>Doorbell / Blink Motion Auto-Pop</strong>
                <small>Pop up floating mini camera on motion alerts</small>
              </span>
              <input
                type="checkbox"
                checked={config.autoPopDoorbell}
                onChange={(e) => onChangeConfig({ autoPopDoorbell: e.target.checked })}
              />
            </label>

            <label className="auto-toggle-row">
              <span>
                <strong>Pocket-Pull Smart Wake / Sleep</strong>
                <small>Pocket pauses PC media; pulling phone out wakes PC screen</small>
              </span>
              <input
                type="checkbox"
                checked={config.pocketSmart ?? true}
                onChange={(e) => onChangeConfig({ pocketSmart: e.target.checked })}
              />
            </label>

            <label className="auto-toggle-row">
              <span>
                <strong>Auto Screenshot-to-PC Drop</strong>
                <small>Auto-beam new phone screenshots to PC ChamDrops folder</small>
              </span>
              <input
                type="checkbox"
                checked={config.autoDropScreenshots ?? true}
                onChange={(e) => {
                  onChangeConfig({ autoDropScreenshots: e.target.checked });
                  if (e.target.checked && isAndroid) onAction('request-screenshot-perm');
                }}
              />
            </label>

            <label className="auto-toggle-row">
              <span>
                <strong>Auto-Roomba App Organizer</strong>
                <small>Auto-sort newly installed apps into the right book</small>
              </span>
              <input
                type="checkbox"
                checked={config.autoRoombaOrganizer}
                onChange={(e) => onChangeConfig({ autoRoombaOrganizer: e.target.checked })}
              />
            </label>

            <label className="auto-toggle-row">
              <span>
                <strong>Auto-Game-Mode (Emulators & Xbox)</strong>
                <small>Boost brightness, Keep Awake & Vibrate on game launch</small>
              </span>
              <input
                type="checkbox"
                checked={config.autoGameMode}
                onChange={(e) => onChangeConfig({ autoGameMode: e.target.checked })}
              />
            </label>

            <label className="auto-toggle-row">
              <span>
                <strong>
                  <Smartphone size={11} strokeWidth={2.2} /> Fold Posture Auto-Dual Screen
                </strong>
                <small>Auto-switch to 2× Dual Screen when unfolding Z Fold 6</small>
              </span>
              <input
                type="checkbox"
                checked={config.foldPostureAutoDual}
                onChange={(e) => onChangeConfig({ foldPostureAutoDual: e.target.checked })}
              />
            </label>

            <label className="auto-toggle-row">
              <span>
                <strong>
                  <BatteryCharging size={11} strokeWidth={2.2} /> 80% Battery Health Alert
                </strong>
                <small>Gentle alert when charging hits 80% to protect lifespan</small>
              </span>
              <input
                type="checkbox"
                checked={config.batteryCapAlert}
                onChange={(e) => onChangeConfig({ batteryCapAlert: e.target.checked })}
              />
            </label>
          </div>
          <div className="auto-btn-row">
            <button type="button" className="metal-btn" onClick={onAutoSortNow}>
              <Sparkles size={11} strokeWidth={2.2} />
              <span>Run Auto-Sort Now</span>
            </button>
            <button type="button" className="metal-btn" onClick={() => onAction('restore-normal')}>
              <Gamepad2 size={11} strokeWidth={2.2} />
              <span>Exit Game Mode</span>
            </button>
          </div>
        </section>

        {/* #8 PC 3D ROM Studio LAN Server URL */}
        <section className="auto-card">
          <span className="auto-card-title">
            <Gamepad2 size={13} strokeWidth={2.2} />
            <span>3D ROM STUDIO LAN URL (PC ↔ Z FOLD 6)</span>
          </span>
          <div className="auto-url-row">
            <input
              type="text"
              className="auto-url-input"
              value={config.romStudioUrl}
              onChange={(e) => onChangeConfig({ romStudioUrl: e.target.value })}
              placeholder="http://192.168.1.x:8086/rom_studio_3d.html"
            />
            <button
              type="button"
              className="metal-btn primary"
              onClick={() => onAction('rom-studio', config.romStudioUrl)}
            >
              Launch
            </button>
          </div>
        </section>

        {/* Per-App Launch Size Config (Full / 1/2 / 1/3 / Float) */}
        <section className="auto-card">
          <span className="auto-card-title">
            <Smartphone size={13} strokeWidth={2.2} />
            <span>AUTO-OPEN APP WINDOW SIZE (FULL · 1/2 · 1/3 · FLOAT)</span>
          </span>
          <div className="launch-size-list">
            {Array.from(new Set([...LAUNCH_SIZE_PRESETS, ...Object.keys(appLaunchSizes)])).map((appKey) => {
              const cur = appLaunchSizes[appKey] ?? 'full';
              return (
                <div key={appKey} className="launch-size-row">
                  <span className="launch-size-name">{appKey}</span>
                  <div className="launch-size-pills">
                    {(['full', 'half', 'third', 'float'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        className={`launch-size-pill ${cur === sz ? 'active' : ''}`}
                        onClick={() => onSetAppLaunchSize(appKey, sz)}
                      >
                        {sz === 'full' ? 'Full' : sz === 'half' ? '1/2' : sz === 'third' ? '1/3' : 'Float'}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <form
            className="auto-url-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!customAppKey.trim()) return;
              onSetAppLaunchSize(customAppKey.trim(), customAppSize);
              setCustomAppKey('');
            }}
          >
            <input
              type="text"
              className="auto-url-input"
              value={customAppKey}
              onChange={(e) => setCustomAppKey(e.target.value)}
              placeholder="Add app name (e.g. Discord, Gmail)..."
            />
            <select
              className="ai-model-select"
              value={customAppSize}
              onChange={(e) => setCustomAppSize(e.target.value as AppLaunchSize)}
            >
              <option value="half">1/2 Screen</option>
              <option value="third">1/3 Screen</option>
              <option value="float">Float</option>
              <option value="full">Full</option>
            </select>
            <button type="submit" className="metal-btn primary">
              <Plus size={12} strokeWidth={2.2} />
            </button>
          </form>
        </section>

        {/* #12 Custom Multi-Step Macro Builder */}
        <section className="auto-card">
          <span className="auto-card-title">
            <Zap size={13} strokeWidth={2.2} />
            <span>CUSTOM MULTI-STEP MACRO BUILDER</span>
          </span>
          <div className="macro-saved-list">
            {customMacros.map((m) => (
              <div key={m.id} className="macro-saved-row">
                <button type="button" className="macro-run-btn" onClick={() => onRunMacro(m)}>
                  <Play size={11} strokeWidth={2.4} />
                  <span>{m.name}</span>
                  <small>{m.steps.length} steps</small>
                </button>
                <button
                  type="button"
                  className="notif-icon-btn danger"
                  onClick={() => onDeleteMacro(m.id)}
                  aria-label={`Delete ${m.name}`}
                >
                  <Trash2 size={11} strokeWidth={2.1} />
                </button>
              </div>
            ))}
          </div>
          <div className="macro-step-picker">
            {MACRO_STEP_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`desk-3d-chip ${selectedSteps.includes(opt.id) ? 'accent' : ''}`}
                onClick={() => toggleStep(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <form
            className="auto-url-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!macroName.trim() || selectedSteps.length === 0) return;
              onAddMacro({
                id: `macro-${Date.now()}`,
                name: macroName.trim(),
                steps: selectedSteps,
              });
              setMacroName('');
            }}
          >
            <input
              type="text"
              className="auto-url-input"
              value={macroName}
              onChange={(e) => setMacroName(e.target.value)}
              placeholder="New Macro Name (e.g. Night Coding)..."
            />
            <button type="submit" className="metal-btn primary">
              <Plus size={12} strokeWidth={2.2} />
              <span>Save</span>
            </button>
          </form>
        </section>

        {/* #16 Full Backup & Restore + Organize All 7 Books */}
        <section className="auto-card">
          <span className="auto-card-title">
            <BookOpen size={13} strokeWidth={2.2} />
            <span>FULL BACKUP, RESTORE & BOOK ORGANIZER</span>
          </span>
          <div className="auto-btn-row">
            <button type="button" className="metal-btn primary" onClick={onAutoSortNow}>
              <Sparkles size={11} strokeWidth={2.2} />
              <span>Organize All 7 Books</span>
            </button>
            <button type="button" className="metal-btn" onClick={onExportBackup}>
              <Download size={11} strokeWidth={2.2} />
              <span>Export JSON</span>
            </button>
            <label className="metal-btn exp-cam-btn">
              <Upload size={11} strokeWidth={2.2} />
              <span>Restore JSON</span>
              <input
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportBackup(f);
                  e.target.value = '';
                }}
              />
            </label>
            <button type="button" className="metal-btn" onClick={onBackupToPc}>
              <CloudUpload size={11} strokeWidth={2.2} />
              <span>Backup → Drive/PC</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
