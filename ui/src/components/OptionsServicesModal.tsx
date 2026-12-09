import {
  Activity,
  BatteryCharging,
  Bot,
  Camera,
  Layers,
  Radio,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { hapticSwitch, hapticTick } from '../utils/haptics';

export interface FeatureFlags {
  // Motion & Sensors
  tiltFlip: boolean;
  tableKnock: boolean;
  wristTwist: boolean;
  airThrow: boolean;
  deskSpin: boolean;
  zenFlip: boolean;
  gyroParallax: boolean;
  // Services & Sync
  meshSync: boolean;
  haptics: boolean;
  soundFx: boolean;
  // Interface Elements
  showChamBot: boolean;
  showEdgeRail: boolean;
  showDeskLamp: boolean;
  showBookmark: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  tiltFlip: false,
  tableKnock: true,
  wristTwist: true,
  airThrow: true,
  deskSpin: true,
  zenFlip: true,
  gyroParallax: true,
  meshSync: true,
  haptics: true,
  soundFx: true,
  showChamBot: true,
  showEdgeRail: true,
  showDeskLamp: true,
  showBookmark: true,
};

interface OptionsServicesModalProps {
  isAndroid: boolean;
  flags: FeatureFlags;
  onChangeFlags: (next: FeatureFlags) => void;
  onOpenAccessibility: () => void;
  onOpenFoldDeck: () => void;
  onClose: () => void;
}

export function OptionsServicesModal({
  isAndroid,
  flags,
  onChangeFlags,
  onOpenAccessibility,
  onOpenFoldDeck,
  onClose,
}: OptionsServicesModalProps) {
  const toggle = (key: keyof FeatureFlags) => {
    hapticSwitch();
    onChangeFlags({ ...flags, [key]: !flags[key] });
  };

  const applyPreset = (preset: 'fold6' | 'fold3' | 'battery') => {
    hapticSwitch();
    if (preset === 'fold6') {
      onChangeFlags({
        ...DEFAULT_FEATURE_FLAGS,
        tiltFlip: false,
        airThrow: false,
        deskSpin: false,
        tableKnock: true,
        wristTwist: true,
        zenFlip: true,
        meshSync: true,
        showChamBot: true,
        showEdgeRail: true,
      });
    } else if (preset === 'fold3') {
      onChangeFlags({
        ...DEFAULT_FEATURE_FLAGS,
        tiltFlip: true,
        tableKnock: true,
        wristTwist: true,
        airThrow: true,
        deskSpin: true,
        zenFlip: true,
        gyroParallax: true,
        meshSync: true,
        showChamBot: true,
        showEdgeRail: true,
        showDeskLamp: true,
      });
    } else {
      onChangeFlags({
        ...flags,
        tiltFlip: false,
        tableKnock: false,
        wristTwist: false,
        airThrow: false,
        deskSpin: false,
        zenFlip: false,
        gyroParallax: false,
        meshSync: false,
        showDeskLamp: false,
      });
    }
  };

  const renderToggleRow = (key: keyof FeatureFlags, label: string, sub: string) => {
    const on = flags[key];
    return (
      <button
        key={key}
        type="button"
        className={`opt-toggle-row ${on ? 'on' : ''}`}
        onClick={() => toggle(key)}
        role="switch"
        aria-checked={on}
      >
        <div className="opt-toggle-info">
          <span className="opt-toggle-name">{label}</span>
          <span className="opt-toggle-sub">{sub}</span>
        </div>
        <span className={`opt-pill-track ${on ? 'on' : ''}`}>
          <span className="opt-pill-thumb" />
        </span>
      </button>
    );
  };

  return (
    <div className="options-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <SlidersHorizontal size={14} strokeWidth={2.3} />
          <span>OPTIONS &amp; SERVICES</span>
        </span>
        <button
          type="button"
          className="chambot-icon-btn"
          onClick={() => {
            hapticTick();
            onClose();
          }}
          aria-label="Close Options"
        >
          <X size={14} strokeWidth={2.2} />
        </button>
      </div>

      {/* 1-Tap Device Profiles */}
      <div className="opt-presets-row">
        <button type="button" className="opt-preset-btn" onClick={() => applyPreset('fold6')}>
          <Smartphone size={13} />
          <span>Fold 6 Daily</span>
        </button>
        <button type="button" className="opt-preset-btn accent" onClick={() => applyPreset('fold3')}>
          <Bot size={13} />
          <span>Fold 3 AI Desk</span>
        </button>
        <button type="button" className="opt-preset-btn" onClick={() => applyPreset('battery')}>
          <BatteryCharging size={13} />
          <span>Battery Saver</span>
        </button>
      </div>

      {/* Group 1: Motion & Hardware Sensors */}
      <div className="opt-group">
        <div className="opt-group-head">
          <Activity size={11} />
          <span>MOTION &amp; SENSORS</span>
        </div>
        <div className="opt-grid">
          {renderToggleRow('tableKnock', 'Kickstand / Table Knock', '2 knocks → Gesture Sigils')}
          {renderToggleRow('wristTwist', 'Double-Twist Wrist', '2 twists → AI Vision Camera')}
          {renderToggleRow('airThrow', 'Air-Throw Beam', 'Forward flick → Beam to other Fold')}
          {renderToggleRow('deskSpin', 'Desk-Spin Dial', 'Spin flat → Cycle Cham Editions')}
          {renderToggleRow('zenFlip', 'Face-Down Zen Flip', 'Flip over → Silent & close drawers')}
          {renderToggleRow('tiltFlip', 'Tilt-to-Flip Pages', 'Wrist tilt >36° → Next/Prev Book')}
          {renderToggleRow('gyroParallax', 'Gyro 3D Parallax', 'Subtle depth & lamp reflection')}
        </div>
      </div>

      {/* Group 2: Background Services & Feedback */}
      <div className="opt-group">
        <div className="opt-group-head">
          <Radio size={11} />
          <span>SERVICES &amp; FEEDBACK</span>
        </div>
        <div className="opt-grid">
          {renderToggleRow('meshSync', '3-Device Mesh Sync', '5s PC ↔ Fold 6 ↔ Fold 3 heartbeat')}
          {renderToggleRow('haptics', 'Haptic Detents', 'Mechanical vibration ticks on Fold')}
          {renderToggleRow('soundFx', 'ASMR Sound FX', 'Page flips & brass switch clicks')}
        </div>
        <div className="auto-btn-row" style={{ marginTop: 6 }}>
          {isAndroid && (
            <button
              type="button"
              className="metal-btn"
              onClick={() => {
                hapticTick();
                onOpenAccessibility();
              }}
            >
              <Camera size={12} />
              <span>Screenshot Accessibility</span>
            </button>
          )}
          <button
            type="button"
            className="metal-btn primary"
            onClick={() => {
              hapticTick();
              onClose();
              onOpenFoldDeck();
            }}
          >
            <Sparkles size={12} />
            <span>Open Cyberdeck Panel</span>
          </button>
        </div>
      </div>

      {/* Group 3: Interface Elements */}
      <div className="opt-group">
        <div className="opt-group-head">
          <Layers size={11} />
          <span>INTERFACE ELEMENTS</span>
        </div>
        <div className="opt-grid">
          {renderToggleRow('showChamBot', 'Cham Bot Orb', 'Floating desk robot chassis')}
          {renderToggleRow('showEdgeRail', 'Iconic Edge Rail', 'Right-side 52px quick rail')}
          {renderToggleRow('showDeskLamp', 'Overhead Desk Lamp', 'Warm studio light cone')}
          {renderToggleRow('showBookmark', 'Silk Bookmark Ribbon', 'Pullable ★ ribbon on open book')}
        </div>
      </div>
    </div>
  );
}
