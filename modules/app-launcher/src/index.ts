import { requireOptionalNativeModule } from 'expo-modules-core';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export interface InstalledApp {
  packageName: string;
  label: string;
}

export interface BatteryState {
  level: number;
  isCharging: boolean;
  status: 'CHARGING' | 'FULL' | 'DISCHARGING' | 'IDLE' | 'UNKNOWN';
}

interface AppLauncherNativeModule {
  getInstalledApps(forceRefresh: boolean): Promise<InstalledApp[]>;
  launchApp(packageName: string): Promise<boolean>;
  openAppInfo(packageName: string): Promise<boolean>;
  openClockApp(): Promise<boolean>;
  openDefaultLauncherSettings(): Promise<boolean>;
  getBatteryState(): Promise<BatteryState>;
  isDefaultLauncher(): Promise<boolean>;
  triggerClockTickHaptic(): void;
  addListener(
    eventName: 'onTimeTick' | 'onBatteryChanged' | 'onPackagesChanged',
    listener: (payload: any) => void,
  ): { remove: () => void };
}

const nativeModule =
  requireOptionalNativeModule<AppLauncherNativeModule>('AppLauncher');

/**
 * Fallback app list used only when previewing outside an Android native build
 * (e.g., Expo Go or Web). On a real Android APK, PackageManager provides the live list.
 */
const PREVIEW_MOCK_APPS: InstalledApp[] = [
  { packageName: 'com.bbva.bbvacontigo', label: 'BBVA México' },
  { packageName: 'com.android.calculator2', label: 'Calculator' },
  { packageName: 'com.google.android.calendar', label: 'Calendar' },
  { packageName: 'com.android.camera2', label: 'Camera' },
  { packageName: 'com.google.android.deskclock', label: 'Clock' },
  { packageName: 'com.google.android.contacts', label: 'Contacts' },
  { packageName: 'com.google.android.gm', label: 'Gmail' },
  { packageName: 'com.instagram.android', label: 'Instagram' },
  { packageName: 'com.google.android.apps.maps', label: 'Maps' },
  { packageName: 'com.google.android.apps.messaging', label: 'Messages' },
  { packageName: 'com.google.android.dialer', label: 'Phone' },
  { packageName: 'com.reddit.frontpage', label: 'Reddit' },
  { packageName: 'com.android.settings', label: 'Settings' },
  { packageName: 'com.spotify.music', label: 'Spotify' },
  { packageName: 'org.telegram.messenger', label: 'Telegram' },
  { packageName: 'com.whatsapp', label: 'WhatsApp' },
  { packageName: 'com.twitter.android', label: 'X' },
  { packageName: 'com.google.android.youtube', label: 'YouTube' },
];

export const isNativeLauncherAvailable = nativeModule != null;

export async function getInstalledApps(
  forceRefresh = false,
): Promise<InstalledApp[]> {
  if (!nativeModule) {
    return PREVIEW_MOCK_APPS;
  }
  return nativeModule.getInstalledApps(forceRefresh);
}

export async function launchApp(packageName: string): Promise<boolean> {
  if (!nativeModule) {
    return true;
  }
  return nativeModule.launchApp(packageName);
}

export async function openAppInfo(packageName: string): Promise<boolean> {
  if (!nativeModule) {
    return false;
  }
  return nativeModule.openAppInfo(packageName);
}

export async function openClockApp(): Promise<boolean> {
  if (!nativeModule) {
    return false;
  }
  return nativeModule.openClockApp();
}

export async function openDefaultLauncherSettings(): Promise<boolean> {
  if (!nativeModule) {
    return false;
  }
  return nativeModule.openDefaultLauncherSettings();
}

export async function getBatteryState(): Promise<BatteryState> {
  if (!nativeModule) {
    return { level: 82, isCharging: false, status: 'DISCHARGING' };
  }
  return nativeModule.getBatteryState();
}

export async function isDefaultLauncher(): Promise<boolean> {
  if (!nativeModule) {
    return false;
  }
  return nativeModule.isDefaultLauncher();
}

export function triggerClockTickHaptic(): void {
  if (nativeModule && Platform.OS === 'android') {
    nativeModule.triggerClockTickHaptic();
    return;
  }
  if (Platform.OS !== 'web') {
    void Haptics.selectionAsync();
  }
}

export function subscribeTimeTick(
  listener: (payload: { timestamp: number }) => void,
): { remove: () => void } {
  if (!nativeModule) {
    return { remove: () => {} };
  }
  return nativeModule.addListener('onTimeTick', listener);
}

export function subscribeBatteryChanged(
  listener: (state: BatteryState) => void,
): { remove: () => void } {
  if (!nativeModule) {
    return { remove: () => {} };
  }
  return nativeModule.addListener('onBatteryChanged', listener);
}

export function subscribePackagesChanged(
  listener: (payload: { timestamp: number }) => void,
): { remove: () => void } {
  if (!nativeModule) {
    return { remove: () => {} };
  }
  return nativeModule.addListener('onPackagesChanged', listener);
}
