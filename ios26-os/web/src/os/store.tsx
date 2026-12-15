import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  dismissNativeNotification,
  getAndroidInstalledApps,
  getRealAndroidNotifications,
  getRealNowPlaying,
  getRealSmsThreads,
  isAndroidApkRuntime,
  launchNativeAppForId,
  openNativeAirplaneSettings,
  openNativeBluetoothSettings,
  openNativeWifiPanel,
  readDeviceTelemetry,
  sendNativeMediaControl,
  sendNativeSms,
  setHardwareFlashlight,
  setNativeMediaVolume,
  setNativeScreenBrightness,
  triggerHaptic,
} from './bridge';
import { getAppManifest, SYSTEM_DAEMONS, WALLPAPER_PRESETS } from './kernel';
import type {
  AndroidInstalledApp,
  AppId,
  ControlState,
  DeviceTelemetry,
  IconStyleMode,
  KernelProcess,
  LiveActivity,
  MessageThread,
  NotificationItem,
  PhotoItem,
  WallpaperPreset,
} from './types';

const PREFS_KEY = 'ios26_prefs_v1';

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n1',
    appId: 'messages',
    appName: 'Messages',
    title: 'Alex Rivera',
    body: 'Liquid Glass looks wild on iOS 26. Did you try Clear icons yet?',
    timestamp: '2m ago',
    summaryTag: 'Apple Intelligence',
  },
  {
    id: 'n2',
    appId: 'terminal',
    appName: 'Darwin',
    title: 'Private Cloud Compute Attested',
    body: 'Stateless PCC node verified against Apple transparency log.',
    timestamp: '9m ago',
  },
  {
    id: 'n3',
    appId: 'weather',
    appName: 'Weather',
    title: 'Evening Forecast',
    body: 'Clear skies ahead, dropping to 54°F after sunset.',
    timestamp: '24m ago',
  },
];

const INITIAL_THREADS: MessageThread[] = [
  {
    id: 't1',
    contact: 'Alex Rivera',
    handle: '+1 (408) 555-0194',
    avatarColor: '#38bdf8',
    unread: true,
    messages: [
      { id: 'm1', sender: 'them', text: 'Did you update to iOS 26.2 yet?', time: '3:42 PM' },
      { id: 'm2', sender: 'me', text: 'Yes! Running the standalone Liquid Glass build now.', time: '3:44 PM' },
      {
        id: 'm3',
        sender: 'them',
        text: 'Liquid Glass looks wild on iOS 26. Did you try Clear icons yet?',
        time: '3:46 PM',
      },
    ],
  },
  {
    id: 't2',
    contact: 'Maya Chen',
    handle: 'maya.chen@icloud.com',
    avatarColor: '#a855f7',
    unread: false,
    messages: [
      { id: 'm4', sender: 'them', text: 'Sent you the Platform Security & PCC white paper notes.', time: '1:15 PM' },
      { id: 'm5', sender: 'me', text: 'Got them—saved in /var/mobile/Documents/Whitepapers.', time: '1:19 PM' },
    ],
  },
  {
    id: 't3',
    contact: 'Apple Intelligence',
    handle: 'On-Device AFM 3B',
    avatarColor: '#f472b6',
    unread: false,
    messages: [
      {
        id: 'm6',
        sender: 'them',
        text: 'Live Translation, Writing Tools, and On-Device Foundation Models are active.',
        time: '11:02 AM',
      },
    ],
  },
];

const INITIAL_PHOTOS: PhotoItem[] = [
  {
    id: 'p1',
    title: 'Liquid Prism Refraction',
    date: 'Today, 2:14 PM',
    location: 'Cupertino, CA',
    gradient: 'linear-gradient(135deg, #38bdf8, #818cf8, #f472b6)',
    resolution: '48 MP · 8064 × 6048',
  },
  {
    id: 'p2',
    title: 'Pacific Dusk',
    date: 'Yesterday, 6:48 PM',
    location: 'Big Sur, CA',
    gradient: 'linear-gradient(145deg, #0ea5e9, #1e3a8a, #f97316)',
    resolution: '48 MP · ProRAW',
  },
  {
    id: 'p3',
    title: 'Emerald Canopy',
    date: 'Dec 9, 10:22 AM',
    location: 'Yosemite Valley',
    gradient: 'linear-gradient(135deg, #10b981, #047857, #0f172a)',
    resolution: '24 MP · HEIF',
  },
  {
    id: 'p4',
    title: 'Golden Hour Glass',
    date: 'Dec 7, 5:12 PM',
    location: 'San Francisco, CA',
    gradient: 'linear-gradient(135deg, #fbbf24, #f97316, #be123c)',
    resolution: '48 MP · Spatial',
  },
];

interface OSContextValue {
  locked: boolean;
  unlock: () => void;
  lock: () => void;
  activeApp: AppId | null;
  openApps: AppId[];
  openApp: (id: AppId) => void;
  goHome: () => void;
  killApp: (id: AppId) => void;
  switcherOpen: boolean;
  setSwitcherOpen: (v: boolean) => void;
  controlCenterOpen: boolean;
  setControlCenterOpen: (v: boolean) => void;
  spotlightOpen: boolean;
  setSpotlightOpen: (v: boolean) => void;
  intelligenceOpen: boolean;
  setIntelligenceOpen: (v: boolean) => void;
  islandExpanded: boolean;
  setIslandExpanded: (v: boolean) => void;
  liveActivity: LiveActivity | null;
  setLiveActivity: (a: LiveActivity | null) => void;
  controls: ControlState;
  updateControl: <K extends keyof ControlState>(key: K, value: ControlState[K]) => void;
  wallpaper: WallpaperPreset;
  setWallpaperById: (id: string) => void;
  iconStyle: IconStyleMode;
  setIconStyle: (mode: IconStyleMode) => void;
  largeIcons: boolean;
  setLargeIcons: (v: boolean) => void;
  jiggleMode: boolean;
  setJiggleMode: (v: boolean) => void;
  nativeAppMode: boolean;
  setNativeAppMode: (v: boolean) => void;
  glassIntensity: number;
  setGlassIntensity: (v: number) => void;
  darkAppearance: boolean;
  setDarkAppearance: (v: boolean) => void;
  processes: KernelProcess[];
  killPid: (pid: number) => boolean;
  notifications: NotificationItem[];
  dismissNotification: (id: string) => void;
  pushNotification: (n: Omit<NotificationItem, 'id' | 'timestamp'>) => void;
  threads: MessageThread[];
  sendMessage: (threadId: string, text: string) => void;
  photos: PhotoItem[];
  addPhoto: (photo: Omit<PhotoItem, 'id'>) => void;
  telemetry: DeviceTelemetry;
  androidApps: AndroidInstalledApp[];
  timerSeconds: number;
  timerRunning: boolean;
  startTimer: (seconds: number) => void;
  stopTimer: () => void;
  musicPlaying: boolean;
  setMusicPlaying: (v: boolean) => void;
  currentTrack: { title: string; artist: string; album: string; color: string };
  setCurrentTrack: (t: { title: string; artist: string; album: string; color: string }) => void;
}

const OSContext = createContext<OSContextValue | null>(null);

export const OSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locked, setLocked] = useState(true);
  const [activeApp, setActiveApp] = useState<AppId | null>(null);
  const [openApps, setOpenApps] = useState<AppId[]>(['safari', 'messages', 'settings']);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [controlCenterOpen, setControlCenterOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [intelligenceOpen, setIntelligenceOpen] = useState(false);
  const [islandExpanded, setIslandExpanded] = useState(false);

  const [wallpaperId, setWallpaperId] = useState<string>(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return p.wallpaperId || 'ios26-ribbon';
    } catch {
      return 'ios26-ribbon';
    }
  });
  const [iconStyle, setIconStyleState] = useState<IconStyleMode>(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return p.iconStyle || 'default';
    } catch {
      return 'default';
    }
  });
  const [largeIcons, setLargeIcons] = useState<boolean>(false);
  const [jiggleMode, setJiggleMode] = useState<boolean>(false);
  const [nativeAppMode, setNativeAppMode] = useState<boolean>(() => isAndroidApkRuntime());
  const [glassIntensity, setGlassIntensityState] = useState<number>(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return typeof p.glassIntensity === 'number' ? p.glassIntensity : 100;
    } catch {
      return 100;
    }
  });
  const [darkAppearance, setDarkAppearance] = useState(true);

  const [controls, setControls] = useState<ControlState>({
    airplaneMode: false,
    cellular: true,
    wifi: true,
    bluetooth: true,
    airdrop: true,
    focusMode: 'Off',
    orientationLock: false,
    flashlight: false,
    silentMode: false,
    brightness: 92,
    volume: 68,
    lowPowerMode: false,
  });

  const [processes, setProcesses] = useState<KernelProcess[]>(() => [...SYSTEM_DAEMONS]);
  const nextPidRef = useRef(210);

  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [threads, setThreads] = useState<MessageThread[]>(INITIAL_THREADS);
  const [photos, setPhotos] = useState<PhotoItem[]>(INITIAL_PHOTOS);
  const [liveActivity, setLiveActivity] = useState<LiveActivity | null>(null);

  const [telemetry, setTelemetry] = useState<DeviceTelemetry>({
    platform: 'web-standalone',
    model: 'iPhone 17 Pro Max',
    batteryLevel: 92,
    charging: false,
    networkType: '5G UW',
  });
  const [androidApps, setAndroidApps] = useState<AndroidInstalledApp[]>([]);

  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  const [musicPlaying, setMusicPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState({
    title: 'Glass Horizon (Spatial)',
    artist: 'Cupertino Ambient Lab',
    album: 'Liquid Glass Sessions',
    color: '#fb7185',
  });

  useEffect(() => {
    const sync = async () => {
      const t = await readDeviceTelemetry();
      setTelemetry(t);
      if (isAndroidApkRuntime()) {
        setAndroidApps(getAndroidInstalledApps());
        setControls((prev) => ({
          ...prev,
          wifi: typeof t.wifiEnabled === 'boolean' ? t.wifiEnabled : prev.wifi,
          bluetooth: typeof t.bluetoothEnabled === 'boolean' ? t.bluetoothEnabled : prev.bluetooth,
          airplaneMode: typeof t.airplaneMode === 'boolean' ? t.airplaneMode : prev.airplaneMode,
          volume: typeof t.volumePercent === 'number' ? t.volumePercent : prev.volume,
          brightness: typeof t.brightnessPercent === 'number' ? t.brightnessPercent : prev.brightness,
        }));

        const realNotifs = getRealAndroidNotifications();
        if (realNotifs.length > 0) {
          setNotifications(realNotifs);
        }

        const realSms = getRealSmsThreads();
        if (realSms.length > 0) {
          setThreads(realSms);
        }

        const realMedia = getRealNowPlaying();
        if (realMedia && realMedia.active) {
          setMusicPlaying(Boolean(realMedia.playing));
          setCurrentTrack({
            title: realMedia.title || 'Now Playing',
            artist: realMedia.artist || 'Android Media',
            album: realMedia.album || '',
            color: '#ff375f',
          });
        }
      }
    };
    sync();
    const id = window.setInterval(sync, isAndroidApkRuntime() ? 4000 : 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ wallpaperId, iconStyle, glassIntensity }),
      );
    } catch {
      // Ignore storage error
    }
  }, [wallpaperId, iconStyle, glassIntensity]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          triggerHaptic(60);
          setLiveActivity(null);
          setNotifications((cur) => [
            {
              id: `timer-${Date.now()}`,
              appId: 'clock',
              appName: 'Clock',
              title: 'Timer Complete',
              body: 'Your countdown timer has finished.',
              timestamp: 'now',
            },
            ...cur,
          ]);
          return 0;
        }
        const next = prev - 1;
        const m = Math.floor(next / 60);
        const s = next % 60;
        setLiveActivity({
          id: 'timer',
          type: 'timer',
          title: 'Timer',
          subtitle: `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
          accent: '#fb923c',
          active: true,
        });
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const startTimer = useCallback((seconds: number) => {
    setTimerSeconds(seconds);
    setTimerRunning(true);
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    setLiveActivity({
      id: 'timer',
      type: 'timer',
      title: 'Timer',
      subtitle: `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
      accent: '#fb923c',
      active: true,
    });
  }, []);

  const stopTimer = useCallback(() => {
    setTimerRunning(false);
    setTimerSeconds(0);
    setLiveActivity((cur) => (cur?.type === 'timer' ? null : cur));
  }, []);

  const openApp = useCallback(
    (id: AppId) => {
      triggerHaptic(12);
      if (nativeAppMode && isAndroidApkRuntime()) {
        if (launchNativeAppForId(id)) {
          setControlCenterOpen(false);
          setSpotlightOpen(false);
          setIntelligenceOpen(false);
          return;
        }
      }
      setLocked(false);
      setSwitcherOpen(false);
      setControlCenterOpen(false);
      setSpotlightOpen(false);
      setIntelligenceOpen(false);
      setActiveApp(id);
      setOpenApps((prev) => [id, ...prev.filter((a) => a !== id)]);

      const manifest = getAppManifest(id);
      setProcesses((prev) => {
        const existing = prev.find((p) => p.appId === id);
        if (existing) {
          return prev.map((p) =>
            p.appId === id
              ? { ...p, state: 'RUNNING', cpuPercent: Number((1.2 + Math.random() * 2.4).toFixed(1)) }
              : p.appId
                ? { ...p, state: 'SUSPENDED', cpuPercent: 0.0 }
                : p,
          );
        }
        const pid = nextPidRef.current++;
        return [
          ...prev.map((p) => (p.appId ? { ...p, state: 'SUSPENDED' as const, cpuPercent: 0.0 } : p)),
          {
            pid,
            ppid: 1,
            name: manifest.name,
            bundleId: manifest.bundleId,
            user: '_mobile',
            state: 'RUNNING',
            cpuPercent: Number((1.8 + Math.random() * 2.5).toFixed(1)),
            memMb: manifest.memoryFootprintMb,
            threads: 4 + Math.floor(Math.random() * 6),
            appId: id,
            sandboxProfile: `seatbelt:${manifest.bundleId}`,
            startedAt: Date.now(),
          },
        ];
      });
    },
    [nativeAppMode],
  );

  const goHome = useCallback(() => {
    triggerHaptic(10);
    setActiveApp(null);
    setSwitcherOpen(false);
    setControlCenterOpen(false);
    setSpotlightOpen(false);
    setIntelligenceOpen(false);
    setIslandExpanded(false);
    setProcesses((prev) =>
      prev.map((p) => (p.appId ? { ...p, state: 'SUSPENDED', cpuPercent: 0.0 } : p)),
    );
  }, []);

  const killApp = useCallback(
    (id: AppId) => {
      triggerHaptic(18);
      setOpenApps((prev) => prev.filter((a) => a !== id));
      if (activeApp === id) setActiveApp(null);
      setProcesses((prev) => prev.filter((p) => p.appId !== id));
    },
    [activeApp],
  );

  const killPid = useCallback((pid: number) => {
    if (pid <= 18) return false; // Protect launchd, backboardd, SpringBoard
    let found = false;
    setProcesses((prev) => {
      const target = prev.find((p) => p.pid === pid);
      if (!target) return prev;
      found = true;
      if (target.appId) {
        setOpenApps((apps) => apps.filter((a) => a !== target.appId));
        setActiveApp((cur) => (cur === target.appId ? null : cur));
      }
      return prev.filter((p) => p.pid !== pid);
    });
    return found;
  }, []);

  const updateControl = useCallback(
    <K extends keyof ControlState>(key: K, value: ControlState[K]) => {
      triggerHaptic(10);
      if (isAndroidApkRuntime()) {
        if (key === 'volume') setNativeMediaVolume(Number(value));
        if (key === 'brightness') setNativeScreenBrightness(Number(value));
        if (key === 'wifi') openNativeWifiPanel();
        if (key === 'bluetooth') openNativeBluetoothSettings();
        if (key === 'airplaneMode') openNativeAirplaneSettings();
      }
      setControls((prev) => {
        const next = { ...prev, [key]: value };
        if (key === 'airplaneMode' && value === true) {
          next.cellular = false;
          next.wifi = false;
          next.bluetooth = false;
        }
        if (key === 'flashlight') {
          setHardwareFlashlight(Boolean(value));
        }
        return next;
      });
    },
    [],
  );

  const unlock = useCallback(() => {
    triggerHaptic(16);
    setLocked(false);
  }, []);

  const lock = useCallback(() => {
    triggerHaptic(12);
    setControlCenterOpen(false);
    setSwitcherOpen(false);
    setSpotlightOpen(false);
    setIntelligenceOpen(false);
    setActiveApp(null);
    setLocked(true);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    dismissNativeNotification(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const pushNotification = useCallback((n: Omit<NotificationItem, 'id' | 'timestamp'>) => {
    setNotifications((prev) => [
      { ...n, id: `notif-${Date.now()}`, timestamp: 'now' },
      ...prev,
    ]);
  }, []);

  const sendMessage = useCallback((threadId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (isAndroidApkRuntime() && threadId.startsWith('real-')) {
      sendNativeSms(threadId.replace(/^real-/, ''), trimmed);
    }
    const nowLabel = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              unread: false,
              messages: [
                ...t.messages,
                { id: `msg-${Date.now()}`, sender: 'me', text: trimmed, time: nowLabel },
              ],
            }
          : t,
      ),
    );
  }, []);

  const toggleMusicPlaying = useCallback((v: boolean) => {
    setMusicPlaying(v);
    if (isAndroidApkRuntime()) {
      sendNativeMediaControl(v ? 'play' : 'pause');
    }
  }, []);

  const addPhoto = useCallback((photo: Omit<PhotoItem, 'id'>) => {
    setPhotos((prev) => [{ ...photo, id: `photo-${Date.now()}` }, ...prev]);
  }, []);

  const wallpaper = useMemo(
    () => WALLPAPER_PRESETS.find((w) => w.id === wallpaperId) ?? WALLPAPER_PRESETS[0],
    [wallpaperId],
  );

  const value: OSContextValue = {
    locked,
    unlock,
    lock,
    activeApp,
    openApps,
    openApp,
    goHome,
    killApp,
    switcherOpen,
    setSwitcherOpen,
    controlCenterOpen,
    setControlCenterOpen,
    spotlightOpen,
    setSpotlightOpen,
    intelligenceOpen,
    setIntelligenceOpen,
    islandExpanded,
    setIslandExpanded,
    liveActivity,
    setLiveActivity,
    controls,
    updateControl,
    wallpaper,
    setWallpaperById: setWallpaperId,
    iconStyle,
    setIconStyle: setIconStyleState,
    largeIcons,
    setLargeIcons,
    jiggleMode,
    setJiggleMode,
    nativeAppMode,
    setNativeAppMode,
    glassIntensity,
    setGlassIntensity: setGlassIntensityState,
    darkAppearance,
    setDarkAppearance,
    processes,
    killPid,
    notifications,
    dismissNotification,
    pushNotification,
    threads,
    sendMessage,
    photos,
    addPhoto,
    telemetry,
    androidApps,
    timerSeconds,
    timerRunning,
    startTimer,
    stopTimer,
    musicPlaying,
    setMusicPlaying: toggleMusicPlaying,
    currentTrack,
    setCurrentTrack,
  };

  return <OSContext.Provider value={value}>{children}</OSContext.Provider>;
};

export function useOS(): OSContextValue {
  const ctx = useContext(OSContext);
  if (!ctx) throw new Error('useOS must be used inside OSProvider');
  return ctx;
}
