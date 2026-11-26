# Bauhaus Launcher

A **Brutalist × Bauhaus** monochrome modular tile launcher for Android, built with **Expo SDK 58** and a local Kotlin Expo Module — engineered for zero background battery drain, strict Play Integrity / banking-app compatibility (e.g., BBVA México on stock locked Nokia XR20), and Expo cloud APK builds (zero local Android SDK required).

## Design Philosophy

- **Exposed Structure (Brutalism):** Every tile, group, and section sits inside a visible `1dp`–`2dp` hairline grid with `0dp` corner radius. Zero blur, zero gradients, zero drop shadows, and zero app icons.
- **Form Follows Function (Bauhaus):** Deterministic 4-column modular grid supporting `1×1`, `2×1`, and `2×2` spans with thumb-zone anchoring (telemetry supertiles in the upper half; daily & banking apps in the lower half).
- **IPS LCD-Tuned Palettes:**
  - **Concrete Dark (Default):** `#121212` canvas, `#1A1A1A` tile surface, `#EAE8E3` ink, `#2E2E2E` exposed borders.
  - **Bauhaus Paper (Daylight):** `#F2EFE9` canvas, `#EAE6DD` tile surface, `#141414` ink, `#141414` `1.5dp` exposed borders.
  - **Single Functional Primary Accent:** Bauhaus Red (`#D9381E`), Signal Yellow (`#E6B800`), or Cobalt Blue (`#1A4B8C`) — used exclusively for active states, ration pause gates, and critical battery warnings.
- **Typography:** Space Grotesk (headers & tile labels) paired with IBM Plex Mono (`tabular-nums` clock digits, battery telemetry, and group indices like `01 / DAILY`).

## Features

- **Text-Only Supertiles (Zero-Battery):** Clock (`2×2`), Battery fill bar (`2×1`), and local Ration launch counter (`2×1`) without Android `AppWidgetHost` overhead.
- **Universal Search & Alphabetical Drawer:** Virtualized `FlashList` drawer with instant filtering, optional auto-launch on single match, and a right-edge monospace A–Z rail with native Android `CLOCK_TICK` haptics.
- **Ration Pause Gate:** High-contrast Bauhaus accent overlay with a linear geometric countdown bar (2–5s) and local daily/weekly launch tracking (zero `UsageStats` background polling).
- **Long-Press Action Sheet (`0dp` radius):** Add/remove tiles from groups, resize (`1×1` / `2×1` / `2×2`), rename, hide/unhide, toggle ration pause, and open system App Info.
- **1-Tap JSON Export / Import:** Portable `LauncherConfig` v1 export/import with strict runtime schema validation at the import boundary.

## Battery & Compatibility Guardrails

- **BBVA México & Play Integrity Safe:** Standard user-space `HOME` launcher APK (`singleTask` + `QUERY_ALL_PACKAGES`). Zero root, zero bootloader unlock, zero Accessibility Service abuse.
- **Zero Background Drain:** `ACTION_TIME_TICK` and `ACTION_BATTERY_CHANGED` `BroadcastReceiver`s in `AppLauncherModule.kt` register only in `OnActivityEntersForeground` (`onActivityResumed`) and unregister immediately in `OnActivityEntersBackground` (`onActivityPaused`). App list is cached in memory and refreshed only on `ACTION_PACKAGE_*` broadcasts.

## Project Structure

```text
bauhaus-launcher/
├── app.config.ts                  # Registers AndroidManifest config plugin & fonts
├── eas.json                       # Expo Build profiles outputting sideloadable .apk
├── plugins/
│   └── withLauncherManifest.ts    # Injects HOME/DEFAULT intent, singleTask, QUERY_ALL_PACKAGES
├── modules/
│   └── app-launcher/              # Local Kotlin Expo Module
│       ├── expo-module.config.json
│       ├── android/build.gradle
│       ├── android/src/main/java/expo/modules/applauncher/
│       │   └── AppLauncherModule.kt
│       └── src/index.ts
└── src/
    ├── theme/tokens.ts            # Palettes, 0dp radii, border widths, type scale
    ├── state/
    │   ├── schema.ts              # Strict TypeScript + runtime validator for Grid/Config JSON
    │   └── storage.ts             # AsyncStorage persistence + JSON Export/Import
    ├── components/
    │   ├── TileGrid.tsx           # 4-column Bauhaus grid packer & renderer (1x1, 2x1, 2x2)
    │   ├── SuperTiles.tsx         # Clock, Battery bar, Ration counter
    │   ├── AppDrawer.tsx          # FlashList alphabetical drawer + A-Z haptic rail
    │   ├── RationPauseOverlay.tsx # High-contrast Bauhaus countdown gate
    │   ├── TileActionSheet.tsx    # 0dp-radius context sheet
    │   └── SettingsModal.tsx      # Palette, accent, ration duration, JSON Export/Import
    └── App.tsx
```

## Building a Sideloadable APK (Expo Cloud Build)

```bash
npm install
npm run typecheck

# Build sideloadable APK via EAS Build (no local Android SDK required)
npx eas build -p android --profile preview
```

Install the resulting `.apk` on your Android device and select **Bauhaus Launcher** in `Settings → Apps → Default apps → Home app` (or via `CFG → SET AS DEFAULT HOME APP` inside the launcher).
