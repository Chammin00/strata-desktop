import React, { useRef, useState } from 'react';
import { CloudSun, Cpu, Search, ShieldCheck, SlidersHorizontal, Smartphone, X } from 'lucide-react';
import { launchAndroidPackage, triggerHaptic } from '../../os/bridge';
import { APP_MANIFESTS, WALLPAPER_PRESETS } from '../../os/kernel';
import { useOS } from '../../os/store';
import type { IconStyleMode } from '../../os/types';
import { AppIcon } from './AppIcon';

export const HomeScreen: React.FC = () => {
  const {
    openApp,
    iconStyle,
    setIconStyle,
    largeIcons,
    setLargeIcons,
    jiggleMode,
    setJiggleMode,
    wallpaper,
    setWallpaperById,
    setSpotlightOpen,
    processes,
    telemetry,
    androidApps,
  } = useOS();

  const [page, setPage] = useState<0 | 1 | 2>(0); // 0 = Page 1, 1 = Page 2, 2 = App Library
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const swipeStartX = useRef<number | null>(null);

  const dockApps = APP_MANIFESTS.filter((a) => a.inDock);
  const page1Apps = APP_MANIFESTS.filter((a) => a.page === 1);
  const page2Apps = APP_MANIFESTS.filter((a) => a.page === 2);

  const totalMemMb = processes.reduce((acc, p) => acc + p.memMb, 0);
  const iconSize = largeIcons ? 64 : 58;

  const enterJiggle = () => {
    triggerHaptic(18);
    setJiggleMode(true);
  };

  return (
    <div
      onPointerDown={(e) => {
        swipeStartX.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (swipeStartX.current !== null) {
          const dx = e.clientX - swipeStartX.current;
          if (dx < -60 && page < 2) setPage((p) => (p + 1) as 0 | 1 | 2);
          else if (dx > 60 && page > 0) setPage((p) => (p - 1) as 0 | 1 | 2);
        }
        swipeStartX.current = null;
      }}
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '4px 18px 26px',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Jiggle Mode Top Edit / Done Bar */}
      {jiggleMode && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
            zIndex: 30,
          }}
        >
          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            className="liquid-glass-pill liquid-press"
            style={{
              padding: '5px 12px',
              borderRadius: 99,
              color: '#fff',
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer',
            }}
          >
            <SlidersHorizontal size={12} />
            <span>Customize</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setJiggleMode(false);
              setCustomizeOpen(false);
            }}
            className="liquid-glass-pill liquid-press"
            style={{
              padding: '5px 14px',
              borderRadius: 99,
              color: '#fff',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Done
          </button>
        </div>
      )}

      {/* Main Content Pages */}
      {page === 0 && (
        <div className="ios-scroll" style={{ flex: 1, paddingBottom: 8 }}>
          {/* Top 2x2 Liquid Glass Widgets */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              marginBottom: 18,
              marginTop: 4,
            }}
          >
            <button
              type="button"
              onClick={() => (jiggleMode ? setCustomizeOpen(true) : openApp('weather'))}
              className={`liquid-glass liquid-press ${jiggleMode ? 'ios-jiggle' : ''}`}
              style={{
                borderRadius: 24,
                padding: 13,
                textAlign: 'left',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: 132,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>Cupertino</span>
                <CloudSun size={18} color="#ffd60a" />
              </div>
              <div style={{ fontSize: 40, fontWeight: 300, letterSpacing: '-1.8px', lineHeight: 1 }}>68°</div>
              <div style={{ fontSize: 11, opacity: 0.86 }}>Mostly Clear · H:72° L:54°</div>
            </button>

            <button
              type="button"
              onClick={() => (jiggleMode ? setCustomizeOpen(true) : openApp('terminal'))}
              className={`liquid-glass liquid-press ${jiggleMode ? 'ios-jiggle' : ''}`}
              style={{
                borderRadius: 24,
                padding: 13,
                textAlign: 'left',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: 132,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>Darwin 26.2</span>
                <ShieldCheck size={17} color="#30d158" />
              </div>
              <div>
                <div style={{ fontSize: 22, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Cpu size={16} color="#38bdf8" />
                  <span>{processes.length} PIDs</span>
                </div>
                <div style={{ fontSize: 10.5, opacity: 0.82, marginTop: 2 }}>
                  XNU {totalMemMb} MB · Bat {telemetry.batteryLevel}%
                </div>
              </div>
              <div style={{ fontSize: 10.5, color: '#93c5fd', fontWeight: 600 }}>Secure Enclave Active</div>
            </button>
          </div>

          {/* Full 12-Icon Grid (3 complete rows like a real iPhone!) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              rowGap: largeIcons ? 20 : 15,
              columnGap: 10,
              justifyItems: 'center',
            }}
          >
            {page1Apps.map((app) => (
              <AppIcon
                key={app.id}
                appId={app.id}
                size={iconSize}
                showLabel={!largeIcons}
                jiggle={jiggleMode}
                styleMode={iconStyle}
                tintColor={wallpaper.accentColor}
                onClick={() => (jiggleMode ? setCustomizeOpen(true) : openApp(app.id))}
                onLongPress={enterJiggle}
              />
            ))}
          </div>
        </div>
      )}

      {page === 1 && (
        <div className="ios-scroll" style={{ flex: 1, paddingTop: 10 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              rowGap: 18,
              columnGap: 10,
              justifyItems: 'center',
            }}
          >
            {page2Apps.map((app) => (
              <AppIcon
                key={app.id}
                appId={app.id}
                size={iconSize}
                showLabel={!largeIcons}
                jiggle={jiggleMode}
                styleMode={iconStyle}
                tintColor={wallpaper.accentColor}
                onClick={() => (jiggleMode ? setCustomizeOpen(true) : openApp(app.id))}
                onLongPress={enterJiggle}
              />
            ))}
          </div>
        </div>
      )}

      {page === 2 && (
        <div className="ios-scroll" style={{ flex: 1, paddingBottom: 10 }}>
          <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 12, letterSpacing: '-0.4px' }}>
            App Library
          </div>
          <div className="liquid-glass" style={{ borderRadius: 26, padding: 14, marginBottom: 12 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.8, marginBottom: 10 }}>
              All iOS 26 Applications ({APP_MANIFESTS.length})
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, justifyItems: 'center' }}>
              {APP_MANIFESTS.map((app) => (
                <AppIcon
                  key={app.id}
                  appId={app.id}
                  size={50}
                  styleMode={iconStyle}
                  tintColor={wallpaper.accentColor}
                  onClick={() => openApp(app.id)}
                />
              ))}
            </div>
          </div>

          <div className="liquid-glass" style={{ borderRadius: 24, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, marginBottom: 8 }}>
              <Smartphone size={14} color="#38bdf8" />
              <span>Host Android Apps ({androidApps.length})</span>
            </div>
            {androidApps.length === 0 ? (
              <div style={{ fontSize: 11.5, opacity: 0.72 }}>
                Install iOS26-OS.apk on Android to launch installed host apps here.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                {androidApps.slice(0, 30).map((a) => (
                  <button
                    key={a.packageName}
                    type="button"
                    onClick={() => launchAndroidPackage(a.packageName)}
                    style={{
                      background: 'rgba(255,255,255,0.12)',
                      border: '0.75px solid rgba(255,255,255,0.2)',
                      borderRadius: 12,
                      padding: '8px 10px',
                      color: '#fff',
                      textAlign: 'left',
                      fontSize: 12,
                      cursor: 'pointer',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Authentic Single Centered Liquid Glass Search Pill + Subtle Page Dots */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div style={{ display: 'flex', gap: 5 }}>
          {[0, 1, 2].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setPage(idx as 0 | 1 | 2)}
              aria-label={`Page ${idx + 1}`}
              style={{
                width: page === idx ? 7 : 5,
                height: page === idx ? 7 : 5,
                borderRadius: 99,
                padding: 0,
                border: 'none',
                background: page === idx ? '#ffffff' : 'rgba(255,255,255,0.38)',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSpotlightOpen(true)}
          className="liquid-glass-pill liquid-press"
          style={{
            padding: '5px 14px',
            borderRadius: 999,
            color: '#fff',
            fontSize: 11.5,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            cursor: 'pointer',
          }}
        >
          <Search size={12} />
          <span>Search</span>
        </button>

        <button
          type="button"
          onClick={enterJiggle}
          title="Edit Home Screen"
          style={{
            background: 'none',
            border: 'none',
            color: 'rgba(255,255,255,0.48)',
            fontSize: 10.5,
            cursor: 'pointer',
            padding: '2px 4px',
          }}
        >
          Edit
        </button>
      </div>

      {/* Authentic Transparent Liquid Glass Dock */}
      <div
        className="liquid-glass"
        style={{
          borderRadius: 34,
          padding: '11px 14px',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          justifyItems: 'center',
        }}
      >
        {dockApps.map((app) => (
          <AppIcon
            key={app.id}
            appId={app.id}
            styleMode={iconStyle}
            tintColor={wallpaper.accentColor}
            showLabel={false}
            jiggle={jiggleMode}
            size={56}
            onClick={() => (jiggleMode ? setCustomizeOpen(true) : openApp(app.id))}
            onLongPress={enterJiggle}
          />
        ))}
      </div>

      {/* iOS 26 Home Screen Customize Bottom Sheet */}
      {customizeOpen && (
        <div
          className="liquid-glass-dark"
          style={{
            position: 'absolute',
            left: 10,
            right: 10,
            bottom: 24,
            borderRadius: 32,
            padding: 16,
            zIndex: 60,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            animation: 'appOpen 0.22s var(--spring)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>Customize Home Screen</span>
            <button
              type="button"
              onClick={() => setCustomizeOpen(false)}
              style={{
                background: 'rgba(255,255,255,0.14)',
                border: 'none',
                borderRadius: 99,
                width: 26,
                height: 26,
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={14} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {(['default', 'dark', 'clear', 'tinted'] as IconStyleMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setIconStyle(m)}
                style={{
                  border: iconStyle === m ? '1.5px solid #38bdf8' : '1px solid rgba(255,255,255,0.18)',
                  background: iconStyle === m ? 'rgba(56,189,248,0.24)' : 'rgba(255,255,255,0.08)',
                  borderRadius: 14,
                  padding: '8px 0',
                  color: '#fff',
                  fontSize: 11.5,
                  fontWeight: 600,
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                }}
              >
                {m}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {[false, true].map((isLg) => (
                <button
                  key={String(isLg)}
                  type="button"
                  onClick={() => setLargeIcons(isLg)}
                  style={{
                    border: largeIcons === isLg ? '1.5px solid #fff' : '1px solid rgba(255,255,255,0.18)',
                    background: largeIcons === isLg ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.06)',
                    borderRadius: 99,
                    padding: '5px 12px',
                    color: '#fff',
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isLg ? 'Large' : 'Small'}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              {WALLPAPER_PRESETS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWallpaperById(w.id)}
                  title={w.name}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 99,
                    background: w.cssBackground,
                    border: wallpaper.id === w.id ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.35)',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
