import {
  AndroidConfig,
  type ConfigPlugin,
  withAndroidManifest,
} from 'expo/config-plugins';

const QUERY_ALL_PACKAGES_PERMISSION = 'android.permission.QUERY_ALL_PACKAGES';

/**
 * Config plugin that transforms the Expo Android app into a standard user-space
 * Android Home Launcher (Play Integrity & banking-app safe; no root or Accessibility abuse).
 *
 * - Adds QUERY_ALL_PACKAGES so PackageManager can enumerate launchable apps.
 * - Sets launchMode="singleTask", clearTaskOnLaunch="true", stateNotNeeded="true" on MainActivity.
 * - Injects HOME + DEFAULT categories into MainActivity's MAIN intent-filter.
 */
const withLauncherManifest: ConfigPlugin = (config) => {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;

    // 1. Ensure QUERY_ALL_PACKAGES permission is present
    manifest['uses-permission'] = manifest['uses-permission'] ?? [];
    const hasQueryAll = manifest['uses-permission'].some(
      (perm) => perm.$?.['android:name'] === QUERY_ALL_PACKAGES_PERMISSION,
    );
    if (!hasQueryAll) {
      manifest['uses-permission'].push({
        $: { 'android:name': QUERY_ALL_PACKAGES_PERMISSION },
      });
    }

    // 2. Configure MainActivity as a HOME launcher
    const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(
      modConfig.modResults,
    );

    mainActivity.$['android:launchMode'] = 'singleTask';
    mainActivity.$['android:clearTaskOnLaunch'] = 'true';
    mainActivity.$['android:stateNotNeeded'] = 'true';
    mainActivity.$['android:excludeFromRecents'] = 'true';

    mainActivity['intent-filter'] = mainActivity['intent-filter'] ?? [];

    const hasHomeFilter = mainActivity['intent-filter'].some((filter) => {
      const categories = filter.category ?? [];
      return categories.some(
        (cat) => cat.$?.['android:name'] === 'android.intent.category.HOME',
      );
    });

    if (!hasHomeFilter) {
      mainActivity['intent-filter'].push({
        action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
        category: [
          { $: { 'android:name': 'android.intent.category.HOME' } },
          { $: { 'android:name': 'android.intent.category.DEFAULT' } },
        ],
      });
    }

    return modConfig;
  });
};

export default withLauncherManifest;
