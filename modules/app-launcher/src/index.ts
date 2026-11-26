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

export const isNativeLauncherAvailable = nativeModule != null;

export async function getInstalledApps(
  forceRefresh = false,
): Promise<InstalledApp[]> {
  if (!nativeModule) {
    return [];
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
