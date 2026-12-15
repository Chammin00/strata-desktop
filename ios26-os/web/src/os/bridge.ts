import type {
  AndroidInstalledApp,
  AppId,
  DeviceTelemetry,
  MessageThread,
  NotificationItem,
  RealContactEntry,
  RealNowPlaying,
} from './types';

interface NativeBridgeApi {
  getDeviceTelemetry?: () => string;
  setMediaVolume?: (percent: number) => void;
  setScreenBrightness?: (percent: number) => void;
  openWifiPanel?: () => void;
  openBluetoothSettings?: () => void;
  openAirplaneSettings?: () => void;
  openNotificationAccessSettings?: () => void;
  requestPhoneSyncPermissions?: () => void;
  getRealNotifications?: () => string;
  dismissRealNotification?: (key: string) => void;
  getNowPlaying?: () => string;
  sendMediaControl?: (action: string) => boolean;
  getRealCallLog?: () => string;
  getRealContacts?: () => string;
  getRealSmsThreads?: () => string;
  sendNativeSms?: (address: string, body: string) => void;
  launchNativeEquivalent?: (appId: string) => boolean;
  vibrate?: (ms: number) => void;
  setFlashlight?: (enabled: boolean) => boolean;
  getInstalledApps?: () => string;
  launchPackage?: (packageName: string) => boolean;
  openDialer?: (number: string) => void;
  openAndroidSettings?: () => void;
  openDefaultLauncherSettings?: () => void;
}

declare global {
  interface Window {
    iOS26Bridge?: NativeBridgeApi;
  }
}

export function isAndroidApkRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.iOS26Bridge);
}

export async function readDeviceTelemetry(): Promise<DeviceTelemetry> {
  if (window.iOS26Bridge?.getDeviceTelemetry) {
    try {
      return JSON.parse(window.iOS26Bridge.getDeviceTelemetry()) as DeviceTelemetry;
    } catch {
      // Fallback below
    }
  }

  let batteryLevel = 88;
  let charging = false;
  try {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    if (nav.getBattery) {
      const bat = await nav.getBattery();
      batteryLevel = Math.round(bat.level * 100);
      charging = bat.charging;
    }
  } catch {
    // Ignore unsupported battery API
  }

  return {
    platform: 'web-standalone',
    model: 'iPhone 17 Pro Max (Liquid Glass)',
    batteryLevel,
    charging,
    networkType: navigator.onLine ? '5G UW' : 'Offline',
  };
}

export function setNativeMediaVolume(percent: number): void {
  window.iOS26Bridge?.setMediaVolume?.(Math.round(percent));
}

export function setNativeScreenBrightness(percent: number): void {
  window.iOS26Bridge?.setScreenBrightness?.(Math.round(percent));
}

export function openNativeWifiPanel(): void {
  window.iOS26Bridge?.openWifiPanel?.();
}

export function openNativeBluetoothSettings(): void {
  window.iOS26Bridge?.openBluetoothSettings?.();
}

export function openNativeAirplaneSettings(): void {
  window.iOS26Bridge?.openAirplaneSettings?.();
}

export function openNotificationAccessSettings(): void {
  window.iOS26Bridge?.openNotificationAccessSettings?.();
}

export function requestPhoneSyncPermissions(): void {
  window.iOS26Bridge?.requestPhoneSyncPermissions?.();
}

export function getRealAndroidNotifications(): NotificationItem[] {
  try {
    if (window.iOS26Bridge?.getRealNotifications) {
      const raw = JSON.parse(window.iOS26Bridge.getRealNotifications()) as Array<{
        id: string;
        appName: string;
        title: string;
        body: string;
        timestamp: string;
      }>;
      return raw.map((r) => ({
        id: r.id,
        appId: 'messages' as AppId,
        appName: r.appName,
        title: r.title,
        body: r.body,
        timestamp: r.timestamp,
      }));
    }
  } catch {
    // Ignore
  }
  return [];
}

export function dismissNativeNotification(key: string): void {
  window.iOS26Bridge?.dismissRealNotification?.(key);
}

export function getRealNowPlaying(): RealNowPlaying | null {
  try {
    if (window.iOS26Bridge?.getNowPlaying) {
      const parsed = JSON.parse(window.iOS26Bridge.getNowPlaying()) as RealNowPlaying;
      if (parsed.active) return parsed;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function sendNativeMediaControl(action: 'play' | 'pause' | 'toggle' | 'next' | 'prev'): boolean {
  try {
    if (window.iOS26Bridge?.sendMediaControl) {
      return window.iOS26Bridge.sendMediaControl(action);
    }
  } catch {
    // Ignore
  }
  return false;
}

export function getRealCallLog(): RealContactEntry[] {
  try {
    if (window.iOS26Bridge?.getRealCallLog) {
      return JSON.parse(window.iOS26Bridge.getRealCallLog()) as RealContactEntry[];
    }
  } catch {
    // Ignore
  }
  return [];
}

export function getRealContacts(): RealContactEntry[] {
  try {
    if (window.iOS26Bridge?.getRealContacts) {
      return JSON.parse(window.iOS26Bridge.getRealContacts()) as RealContactEntry[];
    }
  } catch {
    // Ignore
  }
  return [];
}

export function getRealSmsThreads(): MessageThread[] {
  try {
    if (window.iOS26Bridge?.getRealSmsThreads) {
      return JSON.parse(window.iOS26Bridge.getRealSmsThreads()) as MessageThread[];
    }
  } catch {
    // Ignore
  }
  return [];
}

export function sendNativeSms(address: string, body: string): void {
  window.iOS26Bridge?.sendNativeSms?.(address, body);
}

export function launchNativeAppForId(appId: AppId): boolean {
  try {
    if (window.iOS26Bridge?.launchNativeEquivalent) {
      return window.iOS26Bridge.launchNativeEquivalent(appId);
    }
  } catch {
    // Ignore
  }
  return false;
}

export function triggerHaptic(durationMs = 14): void {
  try {
    if (window.iOS26Bridge?.vibrate) {
      window.iOS26Bridge.vibrate(durationMs);
      return;
    }
    if ('vibrate' in navigator) {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Ignore haptic error
  }
}

export function setHardwareFlashlight(enabled: boolean): boolean {
  try {
    if (window.iOS26Bridge?.setFlashlight) {
      return window.iOS26Bridge.setFlashlight(enabled);
    }
  } catch {
    // Fallback simulated
  }
  return enabled;
}

export function getAndroidInstalledApps(): AndroidInstalledApp[] {
  try {
    if (window.iOS26Bridge?.getInstalledApps) {
      return JSON.parse(window.iOS26Bridge.getInstalledApps()) as AndroidInstalledApp[];
    }
  } catch {
    // Ignore parse error
  }
  return [];
}

export function launchAndroidPackage(packageName: string): boolean {
  try {
    if (window.iOS26Bridge?.launchPackage) {
      return window.iOS26Bridge.launchPackage(packageName);
    }
  } catch {
    // Ignore
  }
  return false;
}

export function dialNativePhone(phoneNumber: string): void {
  try {
    if (window.iOS26Bridge?.openDialer) {
      window.iOS26Bridge.openDialer(phoneNumber);
    }
  } catch {
    // Simulated call handles it in Phone app
  }
}

export function openDefaultLauncherPicker(): void {
  window.iOS26Bridge?.openDefaultLauncherSettings?.();
}

export function openHostAndroidSettings(): void {
  window.iOS26Bridge?.openAndroidSettings?.();
}
