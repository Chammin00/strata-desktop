export interface ShellState {
  replaceMode: boolean;
  isVisible: boolean;
  hotkey: string;
  wallpaperUrl: string | null;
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
  name: string;
  path: string;
  kind: 'app' | 'folder' | 'shortcut' | 'file';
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
  machineName: string;
  userName: string;
}

export type BackdropPreset = 'windows' | 'obsidian' | 'slate';

export interface HostMessage {
  type:
    | 'shellState'
    | 'featuredItems'
    | 'desktopItems'
    | 'startMenuApps'
    | 'quickFolders'
    | 'openWindows'
    | 'telemetry'
    | 'error';
  payload: unknown;
}
