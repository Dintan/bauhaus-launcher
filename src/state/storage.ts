import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  DEFAULT_LAUNCHER_CONFIG,
  type LauncherConfig,
  validateLauncherConfig,
} from './schema';

const CONFIG_STORAGE_KEY = 'bauhaus_launcher:config:v1';
const RATION_LOG_STORAGE_KEY = 'bauhaus_launcher:ration_log:v1';

/**
 * Map of ISO local date ("YYYY-MM-DD") -> { [packageName]: launchCount }
 * Purely local, event-driven on rationed app launch; zero UsageStats polling.
 */
export type RationLog = Record<string, Record<string, number>>;

export interface RationSummary {
  todayCount: number;
  weekCount: number;
  todayByPackage: Record<string, number>;
}

export interface QuotaEvaluation {
  isLocked: boolean;
  lockReason?: string;
  used: number;
  limit?: number;
  shouldGate: boolean;
  shouldTrackLaunch: boolean;
}

export function getTimeUntilLocalMidnight(now = new Date()): string {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0,
  );
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const totalMinutes = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}H ${String(minutes).padStart(2, '0')}M`;
}

export function getGroupTodayCount(
  group: { tiles: Array<{ kind: string; packageName?: string }> },
  todayByPackage: Record<string, number>,
): number {
  const seen = new Set<string>();
  let total = 0;
  for (const tile of group.tiles) {
    if (tile.kind === 'app' && tile.packageName && !seen.has(tile.packageName)) {
      seen.add(tile.packageName);
      total += todayByPackage[tile.packageName] ?? 0;
    }
  }
  return total;
}

export function evaluateLaunchQuota(
  packageName: string,
  config: LauncherConfig,
  summary: RationSummary,
): QuotaEvaluation {
  const isRationed = config.rationedPackages.includes(packageName);
  const appLimit = config.appDailyLimits?.[packageName];
  const appUsed = summary.todayByPackage[packageName] ?? 0;

  let lockedByGroup: { label: string; used: number; limit: number } | null =
    null;
  let hasGroupLimit = false;
  let tightestGroup: { used: number; limit: number } | null = null;

  const groupLimits = config.groupDailyLimits ?? {};
  for (const group of config.groups) {
    const limit = groupLimits[group.id];
    if (limit === undefined) continue;
    const containsApp = group.tiles.some(
      (t) => t.kind === 'app' && t.packageName === packageName,
    );
    if (!containsApp) continue;

    hasGroupLimit = true;
    const used = getGroupTodayCount(group, summary.todayByPackage);
    if (
      !tightestGroup ||
      limit - used < tightestGroup.limit - tightestGroup.used
    ) {
      tightestGroup = { used, limit };
    }
    if (used >= limit && !lockedByGroup) {
      lockedByGroup = { label: group.indexLabel, used, limit };
    }
  }

  if (appLimit !== undefined && appUsed >= appLimit) {
    return {
      isLocked: true,
      lockReason: `APP CAP REACHED (${String(appUsed).padStart(2, '0')}/${String(appLimit).padStart(2, '0')})`,
      used: appUsed,
      limit: appLimit,
      shouldGate: true,
      shouldTrackLaunch: true,
    };
  }

  if (lockedByGroup) {
    return {
      isLocked: true,
      lockReason: `GROUP CAP: ${lockedByGroup.label} (${String(lockedByGroup.used).padStart(2, '0')}/${String(lockedByGroup.limit).padStart(2, '0')})`,
      used: lockedByGroup.used,
      limit: lockedByGroup.limit,
      shouldGate: true,
      shouldTrackLaunch: true,
    };
  }

  const shouldTrackLaunch =
    isRationed || appLimit !== undefined || hasGroupLimit;

  return {
    isLocked: false,
    used: appLimit !== undefined ? appUsed : (tightestGroup?.used ?? appUsed),
    limit: appLimit ?? tightestGroup?.limit,
    shouldGate: isRationed,
    shouldTrackLaunch,
  };
}

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function loadLauncherConfig(): Promise<LauncherConfig> {
  try {
    const raw = await AsyncStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_LAUNCHER_CONFIG;
    const parsed: unknown = JSON.parse(raw);
    const result = validateLauncherConfig(parsed);
    if (result.ok) return result.value;
    return DEFAULT_LAUNCHER_CONFIG;
  } catch {
    return DEFAULT_LAUNCHER_CONFIG;
  }
}

export async function saveLauncherConfig(
  config: LauncherConfig,
): Promise<void> {
  await AsyncStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export async function loadRationLog(): Promise<RationLog> {
  try {
    const raw = await AsyncStorage.getItem(RATION_LOG_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    return parsed as RationLog;
  } catch {
    return {};
  }
}

export async function recordRationLaunch(
  packageName: string,
  now = new Date(),
): Promise<RationLog> {
  const log = await loadRationLog();
  const todayKey = getLocalDateKey(now);
  const todayBucket = { ...(log[todayKey] ?? {}) };
  todayBucket[packageName] = (todayBucket[packageName] ?? 0) + 1;

  // Prune entries older than 14 days to keep local storage tiny
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - 14);
  const cutoffKey = getLocalDateKey(cutoff);

  const nextLog: RationLog = {};
  for (const [dateKey, counts] of Object.entries(log)) {
    if (dateKey >= cutoffKey) {
      nextLog[dateKey] = counts;
    }
  }
  nextLog[todayKey] = todayBucket;

  await AsyncStorage.setItem(RATION_LOG_STORAGE_KEY, JSON.stringify(nextLog));
  return nextLog;
}

export function summarizeRationLog(
  log: RationLog,
  now = new Date(),
): RationSummary {
  const todayKey = getLocalDateKey(now);
  const weekCutoff = new Date(now);
  weekCutoff.setDate(weekCutoff.getDate() - 6);
  const weekCutoffKey = getLocalDateKey(weekCutoff);

  const todayByPackage = log[todayKey] ?? {};
  const todayCount = Object.values(todayByPackage).reduce(
    (sum, n) => sum + n,
    0,
  );

  let weekCount = 0;
  for (const [dateKey, counts] of Object.entries(log)) {
    if (dateKey >= weekCutoffKey && dateKey <= todayKey) {
      for (const n of Object.values(counts)) {
        weekCount += n;
      }
    }
  }

  return { todayCount, weekCount, todayByPackage };
}

export async function exportConfigJson(
  config: LauncherConfig,
): Promise<{ ok: boolean; message: string }> {
  try {
    const json = JSON.stringify(config, null, 2);
    const outFile = new File(Paths.cache, 'bauhaus-launcher-config.json');
    outFile.write(json);

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      return { ok: true, message: `Saved to ${outFile.uri}` };
    }
    await Sharing.shareAsync(outFile.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Export Bauhaus Launcher Config',
      UTI: 'public.json',
    });
    return { ok: true, message: 'Config exported.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Export failed.',
    };
  }
}

export async function importConfigJson(): Promise<
  | { ok: true; config: LauncherConfig }
  | { ok: false; cancelled?: boolean; error: string }
> {
  try {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
    });

    if (picked.canceled || !picked.assets || picked.assets.length === 0) {
      return { ok: false, cancelled: true, error: 'Import cancelled.' };
    }

    const uri = picked.assets[0].uri;
    const pickedFile = new File(uri);
    const raw = await pickedFile.text();

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { ok: false, error: 'Selected file is not valid JSON.' };
    }

    const validated = validateLauncherConfig(parsed);
    if (!validated.ok) {
      return {
        ok: false,
        error: `Invalid config schema:\n• ${validated.errors.slice(0, 4).join('\n• ')}`,
      };
    }

    return { ok: true, config: validated.value };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Import failed.',
    };
  }
}
