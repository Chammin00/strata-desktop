export interface DisplayInfo {
  id: string;
  label: string;
  width: number;
  height: number;
  isPrimary: boolean;
  isUltrawide: boolean;
}

export interface ShellState {
  replaceMode: boolean;
  isVisible: boolean;
  hotkey: string;
  platform?: 'windows' | 'android';
  posture?: 'cover' | 'unfolded' | 'flex';
  hingeRatio?: number;
  wallpaperUrl: string | null;
  deskTextureUrl?: string | null;
  deskTextures?: Record<string, string | null>;
  displays?: DisplayInfo[];
  selectedDisplayId?: string;
  autoStartEnabled?: boolean;
}

export interface DesktopItem {
  id: string;
  name: string;
  path: string;
  kind: 'folder' | 'shortcut' | 'file';
  extension: string;
  sizeBytes: number;
  modifiedIso: string;
  isPublic: boolean;
  iconUrl: string | null;
}

export interface StartMenuApp {
  id: string;
  name: string;
  path: string;
  category: string;
  iconUrl: string | null;
}

export interface QuickFolder {
  name: string;
  path: string;
  iconUrl: string | null;
}

export interface FeaturedItem {
  id: string;
  workspaceId: string;
  workspaceName: string;
  name: string;
  path: string;
  kind: 'app' | 'folder' | 'shortcut' | 'file' | 'web';
  category: string;
  iconUrl: string | null;
}

export interface OpenWindow {
  hwnd: number;
  title: string;
  processName: string;
  isMinimized: boolean;
  isActive: boolean;
  iconUrl: string | null;
}

export interface SystemTelemetry {
  cpuPercent: number;
  memoryPercent: number;
  memoryUsedGb: number;
  memoryTotalGb: number;
  batteryPercent: number | null;
  isCharging: boolean | null;
  batteryTempF?: number | null;
  storagePercent?: number;
  torchEnabled?: boolean;
  keepAwake?: boolean;
  ringerMode?: 'normal' | 'vibrate' | 'silent';
  brightnessPercent?: number;
  volumePercent?: number;
  machineName: string;
  userName: string;
}

export type BackdropPreset =
  | 'carbon'
  | 'marble'
  | 'gunmetal'
  | 'cutting-mat'
  | 'mahogany'
  | 'walnut'
  | 'windows';

export type AccentPreset = 'brass' | 'cobalt' | 'emerald' | 'crimson' | 'titanium';
export type CardStockPreset = 'cream' | 'obsidian' | 'blueprint';
export type DeskMatPreset = 'glass' | 'charcoal' | 'espresso' | 'slate';

export interface ThemeConfig {
  brandTitle: string;
  accent: AccentPreset;
  cardStock: CardStockPreset;
  deskMat: DeskMatPreset;
  clock24h: boolean;
  compactDock?: boolean;
}

export interface PageTheme {
  backdrop?: BackdropPreset;
  accent?: AccentPreset;
  cardStock?: CardStockPreset;
  deskMat?: DeskMatPreset;
  customWallpaper?: string;
}

export interface RecentCallEntry {
  id: string;
  name: string;
  number: string;
  direction: 'incoming' | 'outgoing' | 'missed' | 'call';
  time: string;
}

export interface RecentMessageEntry {
  id: string;
  sender: string;
  address: string;
  preview: string;
  time: string;
}

export interface RecentCommsState {
  calls: RecentCallEntry[];
  messages: RecentMessageEntry[];
  hasCallPermission: boolean;
  hasSmsPermission: boolean;
}

export interface LiveNotificationItem {
  key: string;
  packageName: string;
  appName: string;
  title: string;
  text: string;
  postTime: number;
  ongoing: boolean;
}

export interface NowPlayingInfo {
  title: string;
  artist: string;
  packageName: string;
  isPlaying?: boolean;
}

export interface NotificationSnapshot {
  connected: boolean;
  items: LiveNotificationItem[];
  badges: Record<string, number>;
  nowPlaying: NowPlayingInfo | null;
}

export interface AutomationsConfig {
  shakeAction: 'burst10' | 'screenshot' | 'camera' | 'flashlight' | 'off';
  pocketSmart?: boolean;
  autoDropScreenshots?: boolean;
  autoPopDoorbell: boolean;
  autoRoombaOrganizer: boolean;
  autoGameMode: boolean;
  foldPostureAutoDual: boolean;
  batteryCapAlert: boolean;
  romStudioUrl: string;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  startMs: number;
  timeLabel: string;
  dayLabel: string;
  calendarName: string;
}

export interface CalendarSnapshot {
  hasPermission: boolean;
  events: CalendarEventItem[];
}

export interface DeviceHealthItem {
  id: string;
  title: string;
  status: 'ok' | 'warn' | 'critical';
  value: string;
  detail: string;
  fixAction?: string;
  fixLabel?: string;
  autoFixable?: boolean;
}

export interface DeviceHealthReport {
  score: number;
  grade: 'Optimal' | 'Good' | 'Attention';
  scannedAt: number;
  items: DeviceHealthItem[];
  lastRepairSummary?: string;
  cacheMb?: number;
  batteryTempF?: number | null;
}

export interface HostMessage {
  type:
    | 'shellState'
    | 'featuredItems'
    | 'desktopItems'
    | 'startMenuApps'
    | 'quickFolders'
    | 'openWindows'
    | 'telemetry'
    | 'recentComms'
    | 'calendarEvents'
    | 'vaultUnlocked'
    | 'biometricGateResult'
    | 'notifications'
    | 'clipboard'
    | 'voiceMemo'
    | 'otpCode'
    | 'automationEvent'
    | 'btEvent'
    | 'notesSync'
    | 'sendToChamBot'
    | 'sendImageToChamBot'
    | 'sendVideoToChamBot'
    | 'motionEvent'
    | 'openChamQuickPanel'
    | 'goHome'
    | 'keyboardStatus'
    | 'chamGifs'
    | 'homePhotos'
    | 'deviceHealth'
    | 'pcStatus'
    | 'voicePrompt'
    | 'androidBack'
    | 'error';
  payload: unknown;
}
