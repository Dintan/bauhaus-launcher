import React, { useMemo } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  type BatteryState,
  type InstalledApp,
  triggerClockTickHaptic,
} from '../../modules/app-launcher/src';
import type {
  AppTile,
  GridTile,
  TileGroup,
  TileSpan,
} from '../state/schema';
import {
  getGroupTodayCount,
  type RationSummary,
} from '../state/storage';
import {
  type AccentTokens,
  FONTS,
  type PaletteTokens,
  RADIUS_ZERO,
  TYPE_SCALE,
} from '../theme/tokens';
import { SuperTileView } from './SuperTiles';

const COLUMNS = 4;
const HORIZONTAL_PADDING = 12;

interface PlacedTile {
  tile: GridTile;
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
}

function getSpanDimensions(span: TileSpan): {
  colSpan: number;
  rowSpan: number;
} {
  switch (span) {
    case '2x2':
      return { colSpan: 2, rowSpan: 2 };
    case '4x1':
      return { colSpan: 4, rowSpan: 1 };
    case '2x1':
      return { colSpan: 2, rowSpan: 1 };
    case '1x1':
    default:
      return { colSpan: 1, rowSpan: 1 };
  }
}

/**
 * Deterministic 4-column Bauhaus grid packer.
 * Places 1x1, 2x1, and 2x2 tiles into the first available slot without overlap.
 */
export function packGroupTiles(tiles: GridTile[]): {
  placed: PlacedTile[];
  totalRows: number;
} {
  const occupied: boolean[][] = [];
  const placed: PlacedTile[] = [];
  let maxRow = 0;

  const ensureRows = (count: number) => {
    while (occupied.length < count) {
      occupied.push(Array<boolean>(COLUMNS).fill(false));
    }
  };

  const canFit = (
    row: number,
    col: number,
    colSpan: number,
    rowSpan: number,
  ): boolean => {
    if (col + colSpan > COLUMNS) return false;
    ensureRows(row + rowSpan);
    for (let r = row; r < row + rowSpan; r++) {
      for (let c = col; c < col + colSpan; c++) {
        if (occupied[r][c]) return false;
      }
    }
    return true;
  };

  for (const tile of tiles) {
    const { colSpan, rowSpan } = getSpanDimensions(tile.span);
    let found = false;

    for (let r = 0; !found; r++) {
      for (let c = 0; c <= COLUMNS - colSpan; c++) {
        if (canFit(r, c, colSpan, rowSpan)) {
          for (let rr = r; rr < r + rowSpan; rr++) {
            for (let cc = c; cc < c + colSpan; cc++) {
              occupied[rr][cc] = true;
            }
          }
          placed.push({ tile, col: c, row: r, colSpan, rowSpan });
          maxRow = Math.max(maxRow, r + rowSpan);
          found = true;
          break;
        }
      }
    }
  }

  return { placed, totalRows: maxRow };
}

interface TileGridProps {
  groups: TileGroup[];
  installedAppMap: Map<string, InstalledApp>;
  customAliases: Record<string, string>;
  rationedSet: Set<string>;
  appDailyLimits: Record<string, number>;
  groupDailyLimits: Record<string, number>;
  now: Date;
  clock24h: boolean;
  battery: BatteryState;
  rationSummary: RationSummary;
  palette: PaletteTokens;
  accent: AccentTokens;
  borderWidth: number;
  fontsLoaded: boolean;
  onLaunchApp: (packageName: string, label: string) => void;
  onPressClock: () => void;
  onPressRation: () => void;
  onPressEmptyGroup: () => void;
  onPressEditGroup: (groupId: string) => void;
  onLongPressTile: (groupId: string, tile: GridTile) => void;
}

export const TileGrid: React.FC<TileGridProps> = ({
  groups,
  installedAppMap,
  customAliases,
  rationedSet,
  appDailyLimits,
  groupDailyLimits,
  now,
  clock24h,
  battery,
  rationSummary,
  palette,
  accent,
  borderWidth,
  fontsLoaded,
  onLaunchApp,
  onPressClock,
  onPressRation,
  onPressEmptyGroup,
  onPressEditGroup,
  onLongPressTile,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const gridWidth = Math.max(240, windowWidth - HORIZONTAL_PADDING * 2);
  const cellSize = Math.floor(gridWidth / COLUMNS);
  const actualGridWidth = cellSize * COLUMNS;

  const displayBold = fontsLoaded ? FONTS.displayBold : FONTS.fallbackDisplay;
  const monoFont = fontsLoaded ? FONTS.monoSemiBold : FONTS.fallbackMono;
  const monoReg = fontsLoaded ? FONTS.monoRegular : FONTS.fallbackMono;

  const packedGroups = useMemo(
    () =>
      groups.map((group) => ({
        group,
        ...packGroupTiles(group.tiles),
      })),
    [groups],
  );

  const resolveAppLabel = (tile: AppTile): string => {
    if (tile.labelOverride && tile.labelOverride.trim().length > 0) {
      return tile.labelOverride.trim();
    }
    const alias = customAliases[tile.packageName];
    if (alias) return alias;
    const installed = installedAppMap.get(tile.packageName);
    if (installed) return installed.label;
    const parts = tile.packageName.split('.');
    return parts[parts.length - 1].toUpperCase();
  };

  return (
    <View style={[styles.root, { paddingHorizontal: HORIZONTAL_PADDING }]}>
      {packedGroups.map(({ group, placed, totalRows }) => {
        const containerHeight = totalRows * cellSize;
        const groupLimit = groupDailyLimits[group.id];
        const groupUsed =
          groupLimit !== undefined
            ? getGroupTodayCount(group, rationSummary.todayByPackage)
            : 0;
        const isGroupLocked =
          groupLimit !== undefined && groupUsed >= groupLimit;

        return (
          <View key={group.id} style={styles.groupBlock}>
            <View
              style={[
                styles.groupHeader,
                {
                  width: actualGridWidth,
                  borderColor: palette.border,
                  borderTopWidth: borderWidth,
                  borderLeftWidth: borderWidth,
                  borderRightWidth: borderWidth,
                  backgroundColor: palette.canvas,
                },
              ]}
            >
              <Text
                style={[
                  styles.groupIndexText,
                  { color: palette.inkMuted, fontFamily: monoFont },
                ]}
              >
                {group.indexLabel}
              </Text>
              <View style={styles.groupHeaderRight}>
                {groupLimit !== undefined ? (
                  <Text
                    style={[
                      styles.groupCountText,
                      {
                        color: isGroupLocked ? accent.hex : palette.inkMuted,
                        fontFamily: monoFont,
                      },
                    ]}
                  >
                    {isGroupLocked ? 'LOCK ' : ''}[
                    {String(groupUsed).padStart(2, '0')}/
                    {String(groupLimit).padStart(2, '0')}]
                  </Text>
                ) : (
                  <Text
                    style={[
                      styles.groupCountText,
                      { color: palette.inkMuted, fontFamily: monoReg },
                    ]}
                  >
                    [{String(placed.length).padStart(2, '0')}]
                  </Text>
                )}
                <Pressable
                  onPress={() => onPressEditGroup(group.id)}
                  hitSlop={8}
                  style={[
                    styles.editGroupBtn,
                    {
                      borderColor: palette.border,
                      borderWidth,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.editGroupBtnText,
                      { color: palette.inkMuted, fontFamily: monoFont },
                    ]}
                  >
                    EDIT
                  </Text>
                </Pressable>
              </View>
            </View>

            {placed.length === 0 ? (
              <Pressable
                onPress={onPressEmptyGroup}
                style={({ pressed }) => [
                  styles.emptyGroupBox,
                  {
                    width: actualGridWidth,
                    borderColor: palette.border,
                    borderWidth,
                    backgroundColor: pressed
                      ? palette.surfacePressed
                      : palette.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.emptyGroupText,
                    { color: palette.inkMuted, fontFamily: monoReg },
                  ]}
                >
                  + OPEN DRAWER &amp; LONG-PRESS ANY APP TO PIN
                </Text>
              </Pressable>
            ) : (
              <View
                style={[
                  styles.gridFrame,
                  {
                    width: actualGridWidth,
                    height: containerHeight,
                    borderColor: palette.border,
                    borderTopWidth: borderWidth,
                    borderLeftWidth: borderWidth,
                    backgroundColor: palette.canvas,
                  },
                ]}
              >
              {placed.map(({ tile, col, row, colSpan, rowSpan }) => {
                const left = col * cellSize;
                const top = row * cellSize;
                const width = colSpan * cellSize;
                const height = rowSpan * cellSize;

                if (tile.kind === 'supertile') {
                  return (
                    <View
                      key={tile.id}
                      style={[
                        styles.cellBox,
                        {
                          left,
                          top,
                          width,
                          height,
                          borderColor: palette.border,
                          borderRightWidth: borderWidth,
                          borderBottomWidth: borderWidth,
                        },
                      ]}
                    >
                      <SuperTileView
                        tile={tile}
                        now={now}
                        clock24h={clock24h}
                        battery={battery}
                        rationSummary={rationSummary}
                        palette={palette}
                        accent={accent}
                        borderWidth={borderWidth}
                        fontsLoaded={fontsLoaded}
                        onPressClock={onPressClock}
                        onPressRation={onPressRation}
                        onLongPress={() => onLongPressTile(group.id, tile)}
                      />
                    </View>
                  );
                }

                const label = resolveAppLabel(tile);
                const isRationed = rationedSet.has(tile.packageName);
                const appLimit = appDailyLimits[tile.packageName];
                const appUsed =
                  rationSummary.todayByPackage[tile.packageName] ?? 0;
                const isTileLocked =
                  isGroupLocked ||
                  (appLimit !== undefined && appUsed >= appLimit);
                const fontSize =
                  tile.span === '2x2' || tile.span === '4x1'
                    ? TYPE_SCALE.tileLabelLarge
                    : tile.span === '2x1'
                      ? TYPE_SCALE.tileLabelMedium
                      : TYPE_SCALE.tileLabelCompact;

                return (
                  <Pressable
                    key={tile.id}
                    delayLongPress={320}
                    onPress={() => onLaunchApp(tile.packageName, label)}
                    onLongPress={() => {
                      triggerClockTickHaptic();
                      onLongPressTile(group.id, tile);
                    }}
                    style={({ pressed }) => [
                      styles.cellBox,
                      styles.appTile,
                      {
                        left,
                        top,
                        width,
                        height,
                        borderColor: palette.border,
                        borderRightWidth: borderWidth,
                        borderBottomWidth: borderWidth,
                        backgroundColor: pressed
                          ? palette.surfacePressed
                          : palette.surface,
                      },
                    ]}
                  >
                    <View style={styles.appTileTopRow}>
                      <Text
                        style={[
                          styles.spanCode,
                          { color: palette.inkMuted, fontFamily: monoReg },
                        ]}
                      >
                        {appLimit !== undefined
                          ? `${appUsed}/${appLimit}`
                          : tile.span}
                      </Text>
                      {isTileLocked ? (
                        <Text
                          style={[
                            styles.lockTag,
                            {
                              color: accent.onAccent,
                              backgroundColor: accent.hex,
                              fontFamily: monoFont,
                            },
                          ]}
                        >
                          LOCK
                        </Text>
                      ) : isRationed ? (
                        <View
                          style={[
                            styles.rationSquare,
                            { backgroundColor: accent.hex },
                          ]}
                        />
                      ) : null}
                    </View>

                    <Text
                      numberOfLines={tile.span === '1x1' ? 2 : 1}
                      style={[
                        styles.appLabel,
                        {
                          color: palette.ink,
                          fontFamily: displayBold,
                          fontSize,
                        },
                      ]}
                    >
                      {label.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            )}
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    width: '100%',
    alignItems: 'center',
  },
  groupBlock: {
    marginBottom: 14,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS_ZERO,
  },
  groupIndexText: {
    fontSize: TYPE_SCALE.groupIndex,
    letterSpacing: 1.4,
  },
  groupCountText: {
    fontSize: TYPE_SCALE.groupIndex,
    letterSpacing: 0.8,
    fontVariant: ['tabular-nums'],
  },
  groupHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editGroupBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS_ZERO,
  },
  editGroupBtnText: {
    fontSize: 9,
    letterSpacing: 1,
  },
  gridFrame: {
    position: 'relative',
    borderRadius: RADIUS_ZERO,
  },
  emptyGroupBox: {
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
  emptyGroupText: {
    fontSize: 10,
    letterSpacing: 1.1,
  },
  cellBox: {
    position: 'absolute',
    borderRadius: RADIUS_ZERO,
  },
  appTile: {
    padding: 10,
    justifyContent: 'space-between',
  },
  appTileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spanCode: {
    fontSize: 9,
    letterSpacing: 0.8,
  },
  rationSquare: {
    width: 6,
    height: 6,
    borderRadius: RADIUS_ZERO,
  },
  lockTag: {
    fontSize: 8,
    letterSpacing: 0.8,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: RADIUS_ZERO,
  },
  appLabel: {
    letterSpacing: 0.4,
    lineHeight: 20,
  },
});
