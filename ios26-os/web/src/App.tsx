import React from 'react';
import { MessagesApp, PhoneApp, SafariApp } from './apps/CommunicationApps';
import {
  AppStoreApp,
  CalendarApp,
  HealthApp,
  MailApp,
  MapsApp,
  RemindersApp,
  WalletApp,
} from './apps/ExtraAppleApps';
import { CameraApp, MusicApp, PhotosApp, WeatherApp } from './apps/MediaUtilityApps';
import { CalculatorApp, ClockApp, FilesApp, NotesApp } from './apps/ProductivityApps';
import { SettingsApp, TerminalApp } from './apps/SystemApps';
import { ControlCenter } from './components/shell/ControlCenter';
import { HomeScreen } from './components/shell/HomeScreen';
import { LockScreen } from './components/shell/LockScreen';
import {
  AppleIntelligenceOverlay,
  AppSwitcherOverlay,
  SpotlightOverlay,
} from './components/shell/Overlays';
import { StatusBar } from './components/shell/StatusBar';
import { OSProvider, useOS } from './os/store';
import type { AppId } from './os/types';

const APP_COMPONENTS: Record<AppId, React.ComponentType> = {
  phone: PhoneApp,
  messages: MessagesApp,
  safari: SafariApp,
  music: MusicApp,
  photos: PhotosApp,
  camera: CameraApp,
  weather: WeatherApp,
  notes: NotesApp,
  clock: ClockApp,
  calculator: CalculatorApp,
  files: FilesApp,
  settings: SettingsApp,
  terminal: TerminalApp,
  calendar: CalendarApp,
  mail: MailApp,
  maps: MapsApp,
  appstore: AppStoreApp,
  wallet: WalletApp,
  health: HealthApp,
  reminders: RemindersApp,
};

const SpringBoardShell: React.FC = () => {
  const {
    locked,
    activeApp,
    goHome,
    setSwitcherOpen,
    switcherOpen,
    wallpaper,
    controls,
    glassIntensity,
    jiggleMode,
    setJiggleMode,
  } = useOS();

  const ActiveComponent = activeApp ? APP_COMPONENTS[activeApp] : null;
  const brightnessFilter = `brightness(${Math.max(0.35, controls.brightness / 100)})`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    e.currentTarget.style.setProperty('--glint-x', `${x}%`);
    e.currentTarget.style.setProperty('--glint-y', `${y}%`);
  };

  return (
    <div className="os-viewport">
      <div
        className="iphone-chassis"
        onPointerMove={handlePointerMove}
        style={{
          background: wallpaper.cssBackground,
          filter: brightnessFilter,
          ['--glass-blur' as string]: `${Math.round((30 * glassIntensity) / 100)}px`,
        }}
      >
        <StatusBar />

        {!locked && !activeApp && <HomeScreen />}

        {!locked && ActiveComponent && (
          <div
            key={activeApp}
            className="app-window-enter"
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              position: 'relative',
              zIndex: 40,
            }}
          >
            <ActiveComponent />
          </div>
        )}

        {locked && <LockScreen />}

        <ControlCenter />
        <AppSwitcherOverlay />
        <SpotlightOverlay />
        <AppleIntelligenceOverlay />

        {!locked && (
          <div
            className="home-indicator-zone"
            onClick={() => {
              if (jiggleMode) {
                setJiggleMode(false);
                return;
              }
              if (activeApp || switcherOpen) goHome();
              else setSwitcherOpen(true);
            }}
            onDoubleClick={() => setSwitcherOpen(true)}
            title="Tap for Home · Tap on Home or Double-tap for App Switcher"
          >
            <div className="home-indicator-pill" />
          </div>
        )}
      </div>
    </div>
  );
};

export const App: React.FC = () => (
  <OSProvider>
    <SpringBoardShell />
  </OSProvider>
);

export default App;
