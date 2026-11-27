import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_600SemiBold,
} from '@expo-google-fonts/ibm-plex-mono';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  type BatteryState,
  getBatteryState,
  getInstalledApps,
  type InstalledApp,
  isDefaultLauncher,
  launchApp,
  openAppInfo,
  openClockApp,
  openDefaultLauncherSettings,
  subscribeBatteryChanged,
  subscribePackagesChanged,
  subscribeTimeTick,
} from '../modules/app-launcher/src';
import { AppDrawer } from './components/AppDrawer';
import { GroupEditModal } from './components/GroupEditModal';
import { RationPauseOverlay } from './components/RationPauseOverlay';
import { SettingsModal } from './components/SettingsModal';
import {
  type ActionTarget,
  TileActionSheet,
} from './components/TileActionSheet';
import { TileGrid } from './components/TileGrid';
import {
  DEFAULT_LAUNCHER_CONFIG,
  type GridTile,
  type LauncherConfig,
  type TileSpan,
} from './state/schema';
import {
  evaluateLaunchQuota,
  getGroupTodayCount,
  getTimeUntilLocalMidnight,
  loadLauncherConfig,
  loadRationLog,
  type RationLog,
  recordRationLaunch,
  saveLauncherConfig,
  summarizeRationLog,
} from './state/storage';
import {
  ACCENTS,
  FONTS,
  PALETTES,
  RADIUS_ZERO,
  resolveBorderWidth,
} from './theme/tokens';

interface PendingRationLaunch {
  packageName: string;
  label: string;
  isHardLocked: boolean;
  lockReason?: string;
  used: number;
  limit?: number;
}

function LauncherScreen() {
  const [fontsLoaded] = useFonts({
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
    IBMPlexMono_400Regular,
    IBMPlexMono_600SemiBold,
  });

  const [config, setConfig] = useState<LauncherConfig>(DEFAULT_LAUNCHER_CONFIG);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [now, setNow] = useState<Date>(() => new Date());
  const [battery, setBattery] = useState<BatteryState>({
    level: 100,
    isCharging: false,
    status: 'UNKNOWN',
  });
  const [rationLog, setRationLog] = useState<RationLog>({});
  const [defaultHome, setDefaultHome] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addingHomeGroup, setAddingHomeGroup] = useState(false);
  const [homeGroupDraft, setHomeGroupDraft] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null);
  const [pendingRation, setPendingRation] =
    useState<PendingRationLaunch | null>(null);

  const palette = PALETTES[config.palette];
  const accent = ACCENTS[config.accent];
  const borderWidth = resolveBorderWidth(palette, config.borderWidthDp);
  const monoFont = fontsLoaded ? FONTS.monoSemiBold : FONTS.fallbackMono;
  const monoReg = fontsLoaded ? FONTS.monoRegular : FONTS.fallbackMono;

  // Cold-start hydration
  useEffect(() => {
    let mounted = true;
    void (async () => {
      const [loadedCfg, loadedApps, loadedBat, loadedRation, isDefault] =
        await Promise.all([
          loadLauncherConfig(),
          getInstalledApps(false),
          getBatteryState(),
          loadRationLog(),
          isDefaultLauncher(),
        ]);
      if (!mounted) return;
      setConfig(loadedCfg);
      setConfigLoaded(true);
      setApps(loadedApps);
      setBattery(loadedBat);
      setRationLog(loadedRation);
      setDefaultHome(isDefault);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist config mutations
  useEffect(() => {
    if (!configLoaded) return;
    void saveLauncherConfig(config);
  }, [config, configLoaded]);

  // Event-driven native listeners (zero setInterval, zero background drain)
  useEffect(() => {
    const timeSub = subscribeTimeTick(({ timestamp }) => {
      setNow(new Date(timestamp));
    });
    const batSub = subscribeBatteryChanged((state) => {
      setBattery(state);
    });
    const pkgSub = subscribePackagesChanged(() => {
      void getInstalledApps(true).then(setApps);
    });
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setNow(new Date());
        void isDefaultLauncher().then(setDefaultHome);
      }
    });

    return () => {
      timeSub.remove();
      batSub.remove();
      pkgSub.remove();
      appStateSub.remove();
    };
  }, []);

  // Launcher back-button behavior: never exit the Home Activity
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pendingRation) {
        setPendingRation(null);
        return true;
      }
      if (editingGroupId) {
        setEditingGroupId(null);
        return true;
      }
      if (actionTarget) {
        setActionTarget(null);
        return true;
      }
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      return true;
    });
    return () => sub.remove();
  }, [pendingRation, editingGroupId, actionTarget, settingsOpen, drawerOpen]);

  const installedAppMap = useMemo(() => {
    const map = new Map<string, InstalledApp>();
    for (const app of apps) {
      map.set(app.packageName, app);
    }
    return map;
  }, [apps]);

  const hiddenSet = useMemo(
    () => new Set(config.hiddenPackages),
    [config.hiddenPackages],
  );
  const rationedSet = useMemo(
    () => new Set(config.rationedPackages),
    [config.rationedPackages],
  );
  const rationSummary = useMemo(
    () => summarizeRationLog(rationLog, now),
    [rationLog, now],
  );

  const handleLaunchApp = useCallback(
    (packageName: string, label: string, fromModal = false) => {
      const freshNow = new Date();
      const freshSummary = summarizeRationLog(rationLog, freshNow);
      const quota = evaluateLaunchQuota(packageName, config, freshSummary);

      if (quota.shouldGate) {
        const nextPending: PendingRationLaunch = {
          packageName,
          label,
          isHardLocked: quota.isLocked,
          lockReason: quota.lockReason,
          used: quota.used,
          limit: quota.limit,
        };
        if (fromModal) {
          setTimeout(() => {
            setPendingRation(nextPending);
          }, 120);
        } else {
          setPendingRation(nextPending);
        }
        return;
      }

      if (quota.shouldTrackLaunch) {
        void recordRationLaunch(packageName, freshNow).then((nextLog) => {
          setRationLog(nextLog);
          void launchApp(packageName);
        });
        return;
      }

      void launchApp(packageName);
    },
    [config, rationLog],
  );

  const handleProceedRation = useCallback(async () => {
    if (!pendingRation) return;
    const { packageName } = pendingRation;
    setPendingRation(null);
    const nextLog = await recordRationLaunch(packageName);
    setRationLog(nextLog);
    void launchApp(packageName);
  }, [pendingRation]);

  const handleLongPressGridTile = useCallback(
    (groupId: string, tile: GridTile) => {
      let displayLabel = 'SUPERTILE';
      if (tile.kind === 'app') {
        displayLabel =
          tile.labelOverride ??
          config.customAliases[tile.packageName] ??
          installedAppMap.get(tile.packageName)?.label ??
          tile.packageName;
      } else {
        displayLabel = tile.type.toUpperCase();
      }
      setActionTarget({
        source: 'grid',
        groupId,
        tile,
        displayLabel,
      });
    },
    [config.customAliases, installedAppMap],
  );

  const handleCreateGroup = useCallback((rawLabel: string): string => {
    const newId = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cleaned = rawLabel.trim().toUpperCase();
    setConfig((prev) => {
      const nextNum = String(prev.groups.length).padStart(2, '0');
      const indexLabel = cleaned.includes('/')
        ? cleaned
        : `${nextNum} / ${cleaned}`;
      return {
        ...prev,
        groups: [...prev.groups, { id: newId, indexLabel, tiles: [] }],
      };
    });
    return newId;
  }, []);

  const handleCreateGroupAndAdd = useCallback(
    (rawLabel: string, packageName: string, appLabel: string) => {
      const newId = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const cleaned = rawLabel.trim().toUpperCase();
      setConfig((prev) => {
        const nextNum = String(prev.groups.length).padStart(2, '0');
        const indexLabel = cleaned.includes('/')
          ? cleaned
          : `${nextNum} / ${cleaned}`;
        return {
          ...prev,
          groups: [
            ...prev.groups,
            {
              id: newId,
              indexLabel,
              tiles: [
                {
                  kind: 'app',
                  id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  packageName,
                  labelOverride: appLabel,
                  span: '1x1',
                },
              ],
            },
          ],
        };
      });
    },
    [],
  );

  const handleMoveToGroup = useCallback(
    (fromGroupId: string, toGroupId: string, tileId: string) => {
      if (fromGroupId === toGroupId) return;
      setConfig((prev) => {
        const source = prev.groups.find((g) => g.id === fromGroupId);
        const tile = source?.tiles.find((t) => t.id === tileId);
        if (!tile) return prev;
        return {
          ...prev,
          groups: prev.groups.map((g) => {
            if (g.id === fromGroupId) {
              return { ...g, tiles: g.tiles.filter((t) => t.id !== tileId) };
            }
            if (g.id === toGroupId) {
              return { ...g, tiles: [...g.tiles, tile] };
            }
            return g;
          }),
        };
      });
    },
    [],
  );

  const handleRenameGroup = useCallback((groupId: string, newLabel: string) => {
    const trimmed = newLabel.trim().toUpperCase();
    if (!trimmed) return;
    setConfig((prev) => ({
      ...prev,
      groups: prev.groups.map((g) =>
        g.id === groupId ? { ...g, indexLabel: trimmed } : g,
      ),
    }));
  }, []);

  const handleMoveGroup = useCallback((groupIndex: number, delta: -1 | 1) => {
    setConfig((prev) => {
      const targetIdx = groupIndex + delta;
      if (targetIdx < 0 || targetIdx >= prev.groups.length) return prev;
      const next = [...prev.groups];
      const [moved] = next.splice(groupIndex, 1);
      next.splice(targetIdx, 0, moved);
      return { ...prev, groups: next };
    });
  }, []);

  const handleDeleteGroup = useCallback((groupId: string) => {
    setConfig((prev) => {
      if (prev.groups.length <= 1) return prev;
      return {
        ...prev,
        groups: prev.groups.filter((g) => g.id !== groupId),
      };
    });
  }, []);

  const handleReorderTile = useCallback(
    (groupId: string, tileIndex: number, delta: -1 | 1) => {
      setConfig((prev) => ({
        ...prev,
        groups: prev.groups.map((g) => {
          if (g.id !== groupId) return g;
          const targetIdx = tileIndex + delta;
          if (targetIdx < 0 || targetIdx >= g.tiles.length) return g;
          const nextTiles = [...g.tiles];
          const [moved] = nextTiles.splice(tileIndex, 1);
          nextTiles.splice(targetIdx, 0, moved);
          return { ...g, tiles: nextTiles };
        }),
      }));
    },
    [],
  );

  const handleAddToGroup = useCallback(
    (groupId: string, packageName: string, label: string) => {
      setConfig((prev) => ({
        ...prev,
        groups: prev.groups.map((g) => {
          if (g.id !== groupId) return g;
          const alreadyExists = g.tiles.some(
            (t) => t.kind === 'app' && t.packageName === packageName,
          );
          if (alreadyExists) return g;
          return {
            ...g,
            tiles: [
              ...g.tiles,
              {
                kind: 'app',
                id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                packageName,
                labelOverride: label,
                span: '1x1',
              },
            ],
          };
        }),
      }));
    },
    [],
  );

  const handleRemoveFromGroup = useCallback(
    (groupId: string, tileId: string) => {
      setConfig((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id === groupId
            ? { ...g, tiles: g.tiles.filter((t) => t.id !== tileId) }
            : g,
        ),
      }));
    },
    [],
  );

  const handleResizeTile = useCallback(
    (groupId: string, tileId: string, span: TileSpan) => {
      setConfig((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id === groupId
            ? {
                ...g,
                tiles: g.tiles.map((t) =>
                  t.id === tileId ? { ...t, span } : t,
                ),
              }
            : g,
        ),
      }));
    },
    [],
  );

  const handleRename = useCallback((target: ActionTarget, newLabel: string) => {
    const trimmed = newLabel.trim();
    if (!trimmed) return;

    if (target.source === 'drawer') {
      setConfig((prev) => ({
        ...prev,
        customAliases: {
          ...prev.customAliases,
          [target.packageName]: trimmed,
        },
      }));
      return;
    }

    if (target.tile.kind === 'app') {
      setConfig((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id === target.groupId
            ? {
                ...g,
                tiles: g.tiles.map((t) =>
                  t.id === target.tile.id && t.kind === 'app'
                    ? { ...t, labelOverride: trimmed }
                    : t,
                ),
              }
            : g,
        ),
      }));
    }
  }, []);

  const handleToggleHidden = useCallback((packageName: string) => {
    setConfig((prev) => {
      const exists = prev.hiddenPackages.includes(packageName);
      return {
        ...prev,
        hiddenPackages: exists
          ? prev.hiddenPackages.filter((p) => p !== packageName)
          : [...prev.hiddenPackages, packageName],
      };
    });
  }, []);

  const handleToggleRation = useCallback((packageName: string) => {
    setConfig((prev) => {
      const exists = prev.rationedPackages.includes(packageName);
      return {
        ...prev,
        rationedPackages: exists
          ? prev.rationedPackages.filter((p) => p !== packageName)
          : [...prev.rationedPackages, packageName],
      };
    });
  }, []);

  const handleSetAppDailyLimit = useCallback(
    (packageName: string, limit: number | null) => {
      setConfig((prev) => {
        const next = { ...(prev.appDailyLimits ?? {}) };
        if (limit === null) {
          delete next[packageName];
        } else {
          next[packageName] = limit;
        }
        return { ...prev, appDailyLimits: next };
      });
    },
    [],
  );

  const handleSetGroupDailyLimit = useCallback(
    (groupId: string, limit: number | null) => {
      setConfig((prev) => {
        const next = { ...(prev.groupDailyLimits ?? {}) };
        if (limit === null) {
          delete next[groupId];
        } else {
          next[groupId] = limit;
        }
        return { ...prev, groupDailyLimits: next };
      });
    },
    [],
  );

  // Swipe-up gesture on the bottom dock bar opens the Universal App Drawer
  const swipeUpResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gesture) => gesture.dy < -18,
      onPanResponderRelease: (_evt, gesture) => {
        if (gesture.dy < -24) {
          setDrawerOpen(true);
        }
      },
    }),
  ).current;

  // Split groups so telemetry sits upper-half and daily/bank apps anchor to thumb-zone
  const upperGroups = useMemo(
    () => config.groups.slice(0, 1),
    [config.groups],
  );
  const lowerGroups = useMemo(
    () => config.groups.slice(1),
    [config.groups],
  );

  const targetPkg =
    actionTarget?.source === 'drawer'
      ? actionTarget.packageName
      : actionTarget?.tile.kind === 'app'
        ? actionTarget.tile.packageName
        : null;

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: palette.canvas }]}
      edges={['top', 'bottom']}
    >
      <StatusBar style={palette.statusBarStyle} />

      {/* Top Structural Header */}
      <View
        style={[
          styles.topBar,
          {
            borderBottomWidth: borderWidth,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={styles.brandRow}>
          <View
            style={[styles.accentMarker, { backgroundColor: accent.hex }]}
          />
          <Text
            style={[
              styles.brandText,
              { color: palette.ink, fontFamily: monoFont },
            ]}
          >
            BAUHAUS // GRID
          </Text>
        </View>

        <Pressable
          onPress={() => setSettingsOpen(true)}
          style={({ pressed }) => [
            styles.cfgBtn,
            {
              borderLeftWidth: borderWidth,
              borderColor: palette.border,
              backgroundColor: pressed
                ? palette.surfacePressed
                : palette.canvas,
            },
          ]}
        >
          <Text
            style={[
              styles.cfgText,
              { color: palette.inkMuted, fontFamily: monoFont },
            ]}
          >
            CFG
          </Text>
        </Pressable>
      </View>

      {/* Modular Tile Grid with Thumb-Zone Anchoring */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.upperZone}>
          <TileGrid
            groups={upperGroups}
            installedAppMap={installedAppMap}
            customAliases={config.customAliases}
            rationedSet={rationedSet}
            appDailyLimits={config.appDailyLimits ?? {}}
            groupDailyLimits={config.groupDailyLimits ?? {}}
            now={now}
            clock24h={config.clock24h}
            battery={battery}
            rationSummary={rationSummary}
            palette={palette}
            accent={accent}
            borderWidth={borderWidth}
            fontsLoaded={fontsLoaded}
            onLaunchApp={handleLaunchApp}
            onPressClock={() => void openClockApp()}
            onPressRation={() => setSettingsOpen(true)}
            onPressEmptyGroup={() => setDrawerOpen(true)}
            onPressEditGroup={(gid) => setEditingGroupId(gid)}
            onLongPressTile={handleLongPressGridTile}
          />
        </View>

        <View style={styles.lowerZone}>
          <TileGrid
            groups={lowerGroups}
            installedAppMap={installedAppMap}
            customAliases={config.customAliases}
            rationedSet={rationedSet}
            appDailyLimits={config.appDailyLimits ?? {}}
            groupDailyLimits={config.groupDailyLimits ?? {}}
            now={now}
            clock24h={config.clock24h}
            battery={battery}
            rationSummary={rationSummary}
            palette={palette}
            accent={accent}
            borderWidth={borderWidth}
            fontsLoaded={fontsLoaded}
            onLaunchApp={handleLaunchApp}
            onPressClock={() => void openClockApp()}
            onPressRation={() => setSettingsOpen(true)}
            onPressEmptyGroup={() => setDrawerOpen(true)}
            onPressEditGroup={(gid) => setEditingGroupId(gid)}
            onLongPressTile={handleLongPressGridTile}
          />

          {/* Quick Inline Group Creator on Home Screen */}
          <View style={styles.newGroupWrap}>
            {addingHomeGroup ? (
              <View style={styles.newGroupForm}>
                <TextInput
                  value={homeGroupDraft}
                  onChangeText={setHomeGroupDraft}
                  autoFocus
                  placeholder="GROUP NAME (E.G. FINANCE)"
                  placeholderTextColor={palette.inkMuted}
                  autoCapitalize="characters"
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    if (homeGroupDraft.trim()) {
                      handleCreateGroup(homeGroupDraft);
                    }
                    setHomeGroupDraft('');
                    setAddingHomeGroup(false);
                  }}
                  style={[
                    styles.newGroupInput,
                    {
                      color: palette.ink,
                      borderColor: palette.border,
                      borderWidth,
                      backgroundColor: palette.surface,
                      fontFamily: monoFont,
                    },
                  ]}
                />
                <Pressable
                  onPress={() => {
                    if (homeGroupDraft.trim()) {
                      handleCreateGroup(homeGroupDraft);
                    }
                    setHomeGroupDraft('');
                    setAddingHomeGroup(false);
                  }}
                  style={[
                    styles.newGroupAction,
                    { backgroundColor: accent.hex },
                  ]}
                >
                  <Text
                    style={[
                      styles.newGroupActionText,
                      { color: accent.onAccent, fontFamily: monoFont },
                    ]}
                  >
                    ADD
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setHomeGroupDraft('');
                    setAddingHomeGroup(false);
                  }}
                  style={[
                    styles.newGroupAction,
                    {
                      borderColor: palette.border,
                      borderWidth,
                      backgroundColor: palette.surface,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.newGroupActionText,
                      { color: palette.inkMuted, fontFamily: monoFont },
                    ]}
                  >
                    ×
                  </Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => setAddingHomeGroup(true)}
                style={({ pressed }) => [
                  styles.newGroupBtn,
                  {
                    borderColor: palette.border,
                    borderWidth,
                    backgroundColor: pressed
                      ? palette.surfacePressed
                      : palette.canvas,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.newGroupBtnText,
                    { color: palette.inkMuted, fontFamily: monoReg },
                  ]}
                >
                  + NEW GROUP
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Persistent Bottom Search / Drawer Bar (Tap or Swipe Up) */}
      <View
        {...swipeUpResponder.panHandlers}
        style={[
          styles.dockBar,
          {
            borderTopWidth: borderWidth,
            borderColor: palette.border,
            backgroundColor: palette.surface,
          },
        ]}
      >
        <Pressable
          onPress={() => setDrawerOpen(true)}
          style={({ pressed }) => [
            styles.dockButton,
            {
              backgroundColor: pressed
                ? palette.surfacePressed
                : palette.surface,
            },
          ]}
        >
          <Text
            style={[
              styles.dockPrompt,
              { color: palette.ink, fontFamily: monoFont },
            ]}
          >
            &gt; SEARCH / ALL APPS
          </Text>
          <Text
            style={[
              styles.dockCount,
              { color: palette.inkMuted, fontFamily: monoReg },
            ]}
          >
            [{String(apps.length).padStart(2, '0')}] ▲
          </Text>
        </Pressable>
      </View>

      {/* Universal Alphabetical App Drawer */}
      <AppDrawer
        visible={drawerOpen}
        apps={apps}
        hiddenPackages={hiddenSet}
        rationedPackages={rationedSet}
        customAliases={config.customAliases}
        autoLaunchSingleMatch={Boolean(config.autoLaunchSingleMatch)}
        palette={palette}
        accent={accent}
        borderWidth={borderWidth}
        fontsLoaded={fontsLoaded}
        onClose={() => setDrawerOpen(false)}
        onLaunchApp={(pkg, label) => handleLaunchApp(pkg, label, true)}
        onLongPressApp={(app, displayLabel) => {
          setDrawerOpen(false);
          setTimeout(() => {
            setActionTarget({
              source: 'drawer',
              packageName: app.packageName,
              displayLabel,
            });
          }, 120);
        }}
      />

      {/* High-Contrast Bauhaus Ration Pause & Hard-Lock Gate */}
      <RationPauseOverlay
        visible={Boolean(pendingRation)}
        appLabel={pendingRation?.label ?? ''}
        todayLaunchCount={pendingRation?.used ?? 0}
        dailyLimit={pendingRation?.limit}
        isHardLocked={Boolean(pendingRation?.isHardLocked)}
        lockReason={pendingRation?.lockReason}
        resetInLabel={
          pendingRation?.isHardLocked ? getTimeUntilLocalMidnight(now) : undefined
        }
        durationMs={config.pauseDurationMs}
        accent={accent}
        fontsLoaded={fontsLoaded}
        onCancel={() => setPendingRation(null)}
        onProceed={() => void handleProceedRation()}
      />

      {/* 0dp-Radius Long-Press Action Sheet */}
      <TileActionSheet
        target={actionTarget}
        groups={config.groups}
        isRationed={targetPkg ? rationedSet.has(targetPkg) : false}
        appDailyLimit={
          targetPkg ? config.appDailyLimits?.[targetPkg] : undefined
        }
        isHidden={targetPkg ? hiddenSet.has(targetPkg) : false}
        palette={palette}
        accent={accent}
        borderWidth={borderWidth}
        fontsLoaded={fontsLoaded}
        onClose={() => setActionTarget(null)}
        onAddToGroup={handleAddToGroup}
        onCreateGroupAndAdd={handleCreateGroupAndAdd}
        onMoveToGroup={handleMoveToGroup}
        onRemoveFromGroup={handleRemoveFromGroup}
        onResizeTile={handleResizeTile}
        onRename={handleRename}
        onToggleHidden={handleToggleHidden}
        onToggleRation={handleToggleRation}
        onSetAppDailyLimit={handleSetAppDailyLimit}
        onOpenAppInfo={(pkg) => void openAppInfo(pkg)}
      />

      {/* Direct Group & Tile Editor Modal */}
      <GroupEditModal
        group={
          editingGroupId
            ? (config.groups.find((g) => g.id === editingGroupId) ?? null)
            : null
        }
        groupIndex={
          editingGroupId
            ? config.groups.findIndex((g) => g.id === editingGroupId)
            : -1
        }
        totalGroups={config.groups.length}
        groupDailyLimit={
          editingGroupId ? config.groupDailyLimits?.[editingGroupId] : undefined
        }
        groupTodayUsed={
          editingGroupId
            ? getGroupTodayCount(
                config.groups.find((g) => g.id === editingGroupId) ?? {
                  tiles: [],
                },
                rationSummary.todayByPackage,
              )
            : 0
        }
        installedAppMap={installedAppMap}
        customAliases={config.customAliases}
        palette={palette}
        accent={accent}
        borderWidth={borderWidth}
        fontsLoaded={fontsLoaded}
        onClose={() => setEditingGroupId(null)}
        onRenameGroup={handleRenameGroup}
        onSetGroupDailyLimit={handleSetGroupDailyLimit}
        onMoveGroup={handleMoveGroup}
        onDeleteGroup={handleDeleteGroup}
        onResizeTile={handleResizeTile}
        onReorderTile={handleReorderTile}
        onRemoveTile={handleRemoveFromGroup}
        onEditTileDetails={handleLongPressGridTile}
      />

      {/* System Settings & JSON Export / Import */}
      <SettingsModal
        visible={settingsOpen}
        config={config}
        isDefaultHome={defaultHome}
        palette={palette}
        accent={accent}
        borderWidth={borderWidth}
        fontsLoaded={fontsLoaded}
        onClose={() => setSettingsOpen(false)}
        onUpdateConfig={setConfig}
        onReplaceConfig={setConfig}
        onCreateGroup={handleCreateGroup}
        onOpenDefaultHomeSettings={() => void openDefaultLauncherSettings()}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <LauncherScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accentMarker: {
    width: 8,
    height: 8,
    borderRadius: RADIUS_ZERO,
  },
  brandText: {
    fontSize: 11,
    letterSpacing: 1.6,
  },
  cfgBtn: {
    height: '100%',
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cfgText: {
    fontSize: 11,
    letterSpacing: 1.4,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingBottom: 6,
  },
  upperZone: {
    width: '100%',
  },
  lowerZone: {
    width: '100%',
    marginTop: 16,
  },
  dockBar: {
    height: 54,
    borderRadius: RADIUS_ZERO,
  },
  dockButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  dockPrompt: {
    fontSize: 12,
    letterSpacing: 1.4,
  },
  dockCount: {
    fontSize: 11,
    letterSpacing: 1,
    fontVariant: ['tabular-nums'],
  },
  newGroupWrap: {
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  newGroupBtn: {
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
  newGroupBtnText: {
    fontSize: 10,
    letterSpacing: 1.4,
  },
  newGroupForm: {
    flexDirection: 'row',
    gap: 6,
  },
  newGroupInput: {
    flex: 1,
    height: 40,
    paddingHorizontal: 10,
    fontSize: 11,
    letterSpacing: 1,
    borderRadius: RADIUS_ZERO,
  },
  newGroupAction: {
    height: 40,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
  newGroupActionText: {
    fontSize: 11,
    letterSpacing: 1.2,
  },
});
