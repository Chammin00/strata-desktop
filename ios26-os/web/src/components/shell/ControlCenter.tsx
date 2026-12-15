import React, { useRef } from 'react';
import {
  BatteryLow,
  Bluetooth,
  Calculator,
  Camera,
  Flashlight,
  Lock,
  Moon,
  Pause,
  Plane,
  Play,
  Power,
  Radio,
  RotateCw,
  Signal,
  Sun,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { useOS } from '../../os/store';

interface GlassCapsuleSliderProps {
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
  icon: React.ReactNode;
  label: string;
}

const GlassCapsuleSlider: React.FC<GlassCapsuleSliderProps> = ({
  value,
  min,
  max,
  onChange,
  icon,
  label,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  const updateFromClientY = (clientY: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = 1 - (clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(1, ratio));
    onChange(Math.round(min + clamped * (max - min)));
  };

  const pct = Math.round(((value - min) / (max - min)) * 100);

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientY(e.clientY);
      }}
      onPointerMove={(e) => {
        if (dragging.current) updateFromClientY(e.clientY);
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
      className="liquid-glass"
      style={{
        position: 'relative',
        height: 152,
        borderRadius: 28,
        overflow: 'hidden',
        cursor: 'ns-resize',
        touchAction: 'none',
      }}
    >
      {/* Glowing Liquid Fill */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: `${pct}%`,
          background: 'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.82) 100%)',
          boxShadow: '0 -4px 20px rgba(255,255,255,0.35)',
          transition: dragging.current ? 'none' : 'height 0.12s ease-out',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          color: pct > 22 ? '#0f172a' : '#ffffff',
          pointerEvents: 'none',
        }}
      >
        {icon}
      </div>
    </div>
  );
};

export const ControlCenter: React.FC = () => {
  const {
    controlCenterOpen,
    setControlCenterOpen,
    controls,
    updateControl,
    lock,
    openApp,
    musicPlaying,
    setMusicPlaying,
    currentTrack,
  } = useOS();

  if (!controlCenterOpen) return null;

  const circleToggle = (
    active: boolean,
    activeBg: string,
    onClick: () => void,
    icon: React.ReactNode,
    label: string,
  ) => (
    <button
      type="button"
      onClick={onClick}
      className="liquid-press"
      title={label}
      style={{
        width: 52,
        height: 52,
        borderRadius: 99,
        border: '0.75px solid rgba(255,255,255,0.28)',
        background: active ? activeBg : 'rgba(255,255,255,0.14)',
        color: '#ffffff',
        display: 'grid',
        placeItems: 'center',
        cursor: 'pointer',
      }}
    >
      {icon}
    </button>
  );

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 95,
        background: 'rgba(4, 8, 22, 0.56)',
        backdropFilter: 'blur(38px) saturate(200%)',
        WebkitBackdropFilter: 'blur(38px) saturate(200%)',
        padding: '48px 20px 32px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        animation: 'appOpen 0.22s var(--spring)',
      }}
    >
      {/* Top Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.78 }}>Control Center</span>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            onClick={lock}
            className="liquid-glass-pill liquid-press"
            style={{ width: 34, height: 34, borderRadius: 99, color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
            title="Power / Lock"
          >
            <Power size={15} />
          </button>
          <button
            type="button"
            onClick={() => setControlCenterOpen(false)}
            className="liquid-glass-pill liquid-press"
            style={{ width: 34, height: 34, borderRadius: 99, color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
            title="Close"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Connectivity + Now Playing */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div
          className="liquid-glass"
          style={{
            borderRadius: 30,
            padding: 14,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
            justifyItems: 'center',
          }}
        >
          {circleToggle(controls.airplaneMode, '#ff9f0a', () => updateControl('airplaneMode', !controls.airplaneMode), <Plane size={20} />, 'Airplane Mode')}
          {circleToggle(controls.cellular, '#30d158', () => updateControl('cellular', !controls.cellular), <Signal size={20} />, 'Cellular 5G')}
          {circleToggle(controls.wifi, '#0a84ff', () => updateControl('wifi', !controls.wifi), <Wifi size={20} />, 'Wi-Fi')}
          {circleToggle(controls.bluetooth, '#0a84ff', () => updateControl('bluetooth', !controls.bluetooth), <Bluetooth size={20} />, 'Bluetooth')}
        </div>

        <div
          className="liquid-glass"
          style={{
            borderRadius: 30,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11, opacity: 0.72, fontWeight: 600 }}>Now Playing</span>
            <Radio size={14} color={currentTrack.color} />
          </div>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.2 }}>{currentTrack.title}</div>
            <div style={{ fontSize: 11.5, opacity: 0.72 }}>{currentTrack.artist}</div>
          </div>
          <button
            type="button"
            onClick={() => setMusicPlaying(!musicPlaying)}
            className="liquid-press"
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: '0.75px solid rgba(255,255,255,0.3)',
              borderRadius: 99,
              padding: '8px 0',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {musicPlaying ? <Pause size={15} /> : <Play size={15} />}
            <span>{musicPlaying ? 'Pause' : 'Play'}</span>
          </button>
        </div>
      </div>

      {/* Quick Toggles + Touch-Drag Liquid Glass Brightness & Volume Capsules */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <button
              type="button"
              onClick={() => updateControl('orientationLock', !controls.orientationLock)}
              className="liquid-glass liquid-press"
              style={{
                height: 70,
                borderRadius: 99,
                color: controls.orientationLock ? '#ff3b30' : '#fff',
                background: controls.orientationLock ? 'rgba(255,255,255,0.92)' : undefined,
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
              title="Orientation Lock"
            >
              <RotateCw size={22} />
            </button>
            <button
              type="button"
              onClick={() => updateControl('lowPowerMode', !controls.lowPowerMode)}
              className="liquid-glass liquid-press"
              style={{
                height: 70,
                borderRadius: 99,
                color: controls.lowPowerMode ? '#0f172a' : '#fff',
                background: controls.lowPowerMode ? '#ffd60a' : undefined,
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
              title="Low Power Mode"
            >
              <BatteryLow size={22} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => updateControl('focusMode', controls.focusMode === 'Off' ? 'Do Not Disturb' : 'Off')}
            className="liquid-glass liquid-press"
            style={{
              height: 70,
              borderRadius: 99,
              padding: '0 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              color: '#fff',
              background: controls.focusMode !== 'Off' ? 'rgba(139, 92, 246, 0.56)' : undefined,
              cursor: 'pointer',
            }}
          >
            <Moon size={20} color={controls.focusMode !== 'Off' ? '#e9d5ff' : '#fff'} />
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Focus</div>
              <div style={{ fontSize: 11, opacity: 0.78 }}>{controls.focusMode}</div>
            </div>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <GlassCapsuleSlider
            label="Brightness"
            value={controls.brightness}
            min={25}
            max={100}
            onChange={(v) => updateControl('brightness', v)}
            icon={<Sun size={20} />}
          />
          <GlassCapsuleSlider
            label="Volume"
            value={controls.volume}
            min={0}
            max={100}
            onChange={(v) => updateControl('volume', v)}
            icon={<Volume2 size={20} />}
          />
        </div>
      </div>

      {/* Bottom Circular Liquid Glass Utilities */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
        <button
          type="button"
          onClick={() => updateControl('flashlight', !controls.flashlight)}
          className="liquid-glass liquid-press"
          style={{
            height: 70,
            borderRadius: 99,
            display: 'grid',
            placeItems: 'center',
            color: controls.flashlight ? '#0f172a' : '#fff',
            background: controls.flashlight ? 'rgba(255,255,255,0.94)' : undefined,
            cursor: 'pointer',
          }}
          title="Flashlight"
        >
          <Flashlight size={22} />
        </button>
        <button
          type="button"
          onClick={() => openApp('calculator')}
          className="liquid-glass liquid-press"
          style={{ height: 70, borderRadius: 99, display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer' }}
          title="Calculator"
        >
          <Calculator size={22} />
        </button>
        <button
          type="button"
          onClick={() => openApp('camera')}
          className="liquid-glass liquid-press"
          style={{ height: 70, borderRadius: 99, display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer' }}
          title="Camera"
        >
          <Camera size={22} />
        </button>
        <button
          type="button"
          onClick={lock}
          className="liquid-glass liquid-press"
          style={{ height: 70, borderRadius: 99, display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer' }}
          title="Lock iPhone"
        >
          <Lock size={22} />
        </button>
      </div>
    </div>
  );
};
