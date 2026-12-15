export type AppId =
  | 'phone'
  | 'messages'
  | 'safari'
  | 'music'
  | 'photos'
  | 'camera'
  | 'weather'
  | 'notes'
  | 'clock'
  | 'calculator'
  | 'files'
  | 'settings'
  | 'terminal'
  | 'calendar'
  | 'mail'
  | 'maps'
  | 'appstore'
  | 'wallet'
  | 'health'
  | 'reminders';

export type IconStyleMode = 'default' | 'dark' | 'clear' | 'tinted';

export interface WallpaperPreset {
  id: string;
  name: string;
  subtitle: string;
  cssBackground: string;
  accentColor: string;
  clockTint: string;
}

export interface AppManifest {
  id: AppId;
  name: string;
  bundleId: string;
  category: 'Communication' | 'Utilities' | 'Creativity' | 'Productivity' | 'System';
  inDock?: boolean;
  page?: 1 | 2;
  gradient: string;
  accent: string;
  entitlements: string[];
  memoryFootprintMb: number;
}

export interface KernelProcess {
  pid: number;
  ppid: number;
  name: string;
  bundleId: string;
  user: 'root' | '_mobile' | '_securityd' | '_neurald';
  state: 'RUNNING' | 'SLEEPING' | 'SUSPENDED';
  cpuPercent: number;
  memMb: number;
  threads: number;
  appId?: AppId;
  sandboxProfile: string;
  startedAt: number;
}

export type DataProtectionClass =
  | 'NSFileProtectionComplete'
  | 'NSFileProtectionCompleteUnlessOpen'
  | 'NSFileProtectionCompleteUntilFirstUserAuthentication'
  | 'NSFileProtectionNone';

export interface VfsNode {
  path: string;
  name: string;
  type: 'dir' | 'file';
  content?: string;
  size: number;
  owner: 'root' | 'mobile';
  permissions: string;
  protectionClass: DataProtectionClass;
  modifiedAt: number;
}

export interface NotificationItem {
  id: string;
  appId: AppId;
  appName: string;
  title: string;
  body: string;
  timestamp: string;
  summaryTag?: string;
}

export interface LiveActivity {
  id: string;
  type: 'music' | 'timer' | 'call' | 'airdrop' | 'intelligence';
  title: string;
  subtitle: string;
  accent: string;
  progress?: number;
  active: boolean;
}

export interface ControlState {
  airplaneMode: boolean;
  cellular: boolean;
  wifi: boolean;
  bluetooth: boolean;
  airdrop: boolean;
  focusMode: 'Off' | 'Do Not Disturb' | 'Work' | 'Personal';
  orientationLock: boolean;
  flashlight: boolean;
  silentMode: boolean;
  brightness: number;
  volume: number;
  lowPowerMode: boolean;
}

export interface MessageItem {
  id: string;
  sender: 'me' | 'them';
  text: string;
  time: string;
}

export interface MessageThread {
  id: string;
  contact: string;
  handle: string;
  avatarColor: string;
  unread: boolean;
  messages: MessageItem[];
}

export interface PhotoItem {
  id: string;
  title: string;
  date: string;
  location: string;
  dataUrl?: string;
  gradient?: string;
  resolution: string;
}

export interface AndroidInstalledApp {
  label: string;
  packageName: string;
}

export interface DeviceTelemetry {
  platform: 'android-apk' | 'web-standalone';
  model: string;
  batteryLevel: number;
  charging: boolean;
  networkType: string;
  androidVersion?: string;
  isDefaultLauncher?: boolean;
  wifiEnabled?: boolean;
  bluetoothEnabled?: boolean;
  airplaneMode?: boolean;
  volumePercent?: number;
  brightnessPercent?: number;
  notificationListenerActive?: boolean;
}

export interface RealContactEntry {
  name: string;
  number: string;
  role: string;
}

export interface RealNowPlaying {
  active?: boolean;
  playing?: boolean;
  title?: string;
  artist?: string;
  album?: string;
  packageName?: string;
}
