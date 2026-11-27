import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { InstalledApp } from '../../modules/app-launcher/src';
import type { GridTile, TileGroup, TileSpan } from '../state/schema';
import {
  type AccentTokens,
  FONTS,
  type PaletteTokens,
  RADIUS_ZERO,
} from '../theme/tokens';

const SPANS: TileSpan[] = ['1x1', '2x1', '4x1', '2x2'];
const GROUP_CAP_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: 'OFF', value: null },
  { label: '5', value: 5 },
  { label: '10', value: 10 },
  { label: '15', value: 15 },
  { label: '20', value: 20 },
];

interface GroupEditModalProps {
  group: TileGroup | null;
  groupIndex: number;
  totalGroups: number;
  groupDailyLimit?: number;
  groupTodayUsed: number;
  installedAppMap: Map<string, InstalledApp>;
  customAliases: Record<string, string>;
  palette: PaletteTokens;
  accent: AccentTokens;
  borderWidth: number;
  fontsLoaded: boolean;
  onClose: () => void;
  onRenameGroup: (groupId: string, newLabel: string) => void;
  onSetGroupDailyLimit: (groupId: string, limit: number | null) => void;
  onMoveGroup: (groupIndex: number, delta: -1 | 1) => void;
  onDeleteGroup: (groupId: string) => void;
  onResizeTile: (groupId: string, tileId: string, span: TileSpan) => void;
  onReorderTile: (groupId: string, tileIndex: number, delta: -1 | 1) => void;
  onRemoveTile: (groupId: string, tileId: string) => void;
  onEditTileDetails: (groupId: string, tile: GridTile) => void;
}

export const GroupEditModal: React.FC<GroupEditModalProps> = ({
  group,
  groupIndex,
  totalGroups,
  groupDailyLimit,
  groupTodayUsed,
  installedAppMap,
  customAliases,
  palette,
  accent,
  borderWidth,
  fontsLoaded,
  onClose,
  onRenameGroup,
  onSetGroupDailyLimit,
  onMoveGroup,
  onDeleteGroup,
  onResizeTile,
  onReorderTile,
  onRemoveTile,
  onEditTileDetails,
}) => {
  const [labelDraft, setLabelDraft] = useState('');

  const monoFont = fontsLoaded ? FONTS.monoSemiBold : FONTS.fallbackMono;
  const monoReg = fontsLoaded ? FONTS.monoRegular : FONTS.fallbackMono;
  const displayBold = fontsLoaded ? FONTS.displayBold : FONTS.fallbackDisplay;

  useEffect(() => {
    setLabelDraft(group?.indexLabel ?? '');
  }, [group?.id, group?.indexLabel]);

  if (!group) return null;

  const resolveTileLabel = (tile: GridTile): string => {
    if (tile.kind === 'supertile') {
      return `SUPERTILE // ${tile.type.toUpperCase()}`;
    }
    return (
      tile.labelOverride ??
      customAliases[tile.packageName] ??
      installedAppMap.get(tile.packageName)?.label ??
      tile.packageName
    );
  };

  return (
    <Modal
      visible={Boolean(group)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.sheet,
            {
              backgroundColor: palette.canvas,
              borderColor: palette.border,
              borderWidth,
            },
          ]}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              { borderBottomWidth: borderWidth, borderColor: palette.border },
            ]}
          >
            <Text
              style={[
                styles.headerTitle,
                { color: palette.ink, fontFamily: monoFont },
              ]}
            >
              EDIT GROUP
            </Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text
                style={[
                  styles.closeText,
                  { color: palette.ink, fontFamily: monoFont },
                ]}
              >
                [DONE]
              </Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {/* Group Name */}
            <View style={styles.section}>
              <Text
                style={[
                  styles.sectionLabel,
                  { color: palette.inkMuted, fontFamily: monoReg },
                ]}
              >
                GROUP HEADER
              </Text>
              <View style={styles.row}>
                <TextInput
                  value={labelDraft}
                  onChangeText={setLabelDraft}
                  autoCapitalize="characters"
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    if (labelDraft.trim()) {
                      onRenameGroup(group.id, labelDraft.trim().toUpperCase());
                    }
                  }}
                  style={[
                    styles.input,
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
                    if (labelDraft.trim()) {
                      onRenameGroup(group.id, labelDraft.trim().toUpperCase());
                    }
                  }}
                  style={[styles.btn, { backgroundColor: accent.hex }]}
                >
                  <Text
                    style={[
                      styles.btnText,
                      { color: accent.onAccent, fontFamily: monoFont },
                    ]}
                  >
                    SAVE
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Group Position & Delete */}
            <View style={styles.row}>
              <Pressable
                disabled={groupIndex <= 0}
                onPress={() => onMoveGroup(groupIndex, -1)}
                style={[
                  styles.flexBtn,
                  {
                    borderColor: palette.border,
                    borderWidth,
                    backgroundColor: palette.surface,
                    opacity: groupIndex <= 0 ? 0.35 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.btnText,
                    { color: palette.ink, fontFamily: monoFont },
                  ]}
                >
                  ▲ MOVE UP
                </Text>
              </Pressable>
              <Pressable
                disabled={groupIndex >= totalGroups - 1}
                onPress={() => onMoveGroup(groupIndex, 1)}
                style={[
                  styles.flexBtn,
                  {
                    borderColor: palette.border,
                    borderWidth,
                    backgroundColor: palette.surface,
                    opacity: groupIndex >= totalGroups - 1 ? 0.35 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.btnText,
                    { color: palette.ink, fontFamily: monoFont },
                  ]}
                >
                  ▼ MOVE DOWN
                </Text>
              </Pressable>
              <Pressable
                disabled={totalGroups <= 1}
                onPress={() => {
                  onDeleteGroup(group.id);
                  onClose();
                }}
                style={[
                  styles.btn,
                  {
                    borderColor: accent.hex,
                    borderWidth,
                    opacity: totalGroups <= 1 ? 0.35 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.btnText,
                    { color: accent.hex, fontFamily: monoFont },
                  ]}
                >
                  DELETE
                </Text>
              </Pressable>
            </View>

            {/* Group Daily Hard-Lock Cap */}
            <View style={styles.section}>
              <Text
                style={[
                  styles.sectionLabel,
                  { color: palette.inkMuted, fontFamily: monoReg },
                ]}
              >
                GROUP DAILY HARD-LOCK CAP (TODAY: {String(groupTodayUsed).padStart(2, '0')}
                {groupDailyLimit !== undefined
                  ? `/${String(groupDailyLimit).padStart(2, '0')}`
                  : ''}
                )
              </Text>
              <View style={styles.spanRow}>
                {GROUP_CAP_OPTIONS.map((opt) => {
                  const active =
                    opt.value === null
                      ? groupDailyLimit === undefined
                      : groupDailyLimit === opt.value;
                  return (
                    <Pressable
                      key={opt.label}
                      onPress={() => onSetGroupDailyLimit(group.id, opt.value)}
                      style={[
                        styles.spanBtn,
                        {
                          borderColor: active ? accent.hex : palette.border,
                          borderWidth,
                          backgroundColor: active ? accent.hex : palette.surface,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.miniBtnText,
                          {
                            color: active ? accent.onAccent : palette.ink,
                            fontFamily: monoFont,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Tiles inside this group */}
            <View style={styles.section}>
              <Text
                style={[
                  styles.sectionLabel,
                  { color: palette.inkMuted, fontFamily: monoReg },
                ]}
              >
                TILES IN GROUP ({group.tiles.length})
              </Text>

              {group.tiles.length === 0 ? (
                <Text
                  style={[
                    styles.emptyText,
                    { color: palette.inkMuted, fontFamily: monoReg },
                  ]}
                >
                  NO TILES YET. LONG-PRESS ANY APP IN THE DRAWER TO ADD.
                </Text>
              ) : (
                group.tiles.map((tile, idx) => (
                  <View
                    key={tile.id}
                    style={[
                      styles.tileCard,
                      {
                        borderColor: palette.border,
                        borderWidth,
                        backgroundColor: palette.surface,
                      },
                    ]}
                  >
                    <View style={styles.tileCardTop}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.tileTitle,
                          { color: palette.ink, fontFamily: displayBold },
                        ]}
                      >
                        {resolveTileLabel(tile).toUpperCase()}
                      </Text>
                      <View style={styles.tileMiniControls}>
                        <Pressable
                          disabled={idx === 0}
                          onPress={() => onReorderTile(group.id, idx, -1)}
                          style={[
                            styles.miniBtn,
                            {
                              borderColor: palette.border,
                              borderWidth,
                              opacity: idx === 0 ? 0.3 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.miniBtnText,
                              { color: palette.ink, fontFamily: monoFont },
                            ]}
                          >
                            ▲
                          </Text>
                        </Pressable>
                        <Pressable
                          disabled={idx === group.tiles.length - 1}
                          onPress={() => onReorderTile(group.id, idx, 1)}
                          style={[
                            styles.miniBtn,
                            {
                              borderColor: palette.border,
                              borderWidth,
                              opacity: idx === group.tiles.length - 1 ? 0.3 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.miniBtnText,
                              { color: palette.ink, fontFamily: monoFont },
                            ]}
                          >
                            ▼
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => onRemoveTile(group.id, tile.id)}
                          style={[
                            styles.miniBtn,
                            {
                              borderColor: accent.hex,
                              borderWidth,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.miniBtnText,
                              { color: accent.hex, fontFamily: monoFont },
                            ]}
                          >
                            ×
                          </Text>
                        </Pressable>
                      </View>
                    </View>

                    <View style={styles.spanRow}>
                      {SPANS.map((span) => {
                        const active = tile.span === span;
                        return (
                          <Pressable
                            key={span}
                            onPress={() => onResizeTile(group.id, tile.id, span)}
                            style={[
                              styles.spanBtn,
                              {
                                borderColor: active
                                  ? accent.hex
                                  : palette.border,
                                borderWidth,
                                backgroundColor: active
                                  ? accent.hex
                                  : palette.canvas,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.miniBtnText,
                                {
                                  color: active ? accent.onAccent : palette.ink,
                                  fontFamily: monoFont,
                                },
                              ]}
                            >
                              {span}
                            </Text>
                          </Pressable>
                        );
                      })}
                      <Pressable
                        onPress={() => {
                          onClose();
                          setTimeout(() => {
                            onEditTileDetails(group.id, tile);
                          }, 120);
                        }}
                        style={[
                          styles.spanBtn,
                          {
                            borderColor: palette.border,
                            borderWidth,
                            backgroundColor: palette.canvas,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.miniBtnText,
                            { color: palette.inkMuted, fontFamily: monoFont },
                          ]}
                        >
                          MORE
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
    padding: 12,
  },
  sheet: {
    borderRadius: RADIUS_ZERO,
    maxHeight: '84%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  headerTitle: {
    fontSize: 13,
    letterSpacing: 1.5,
  },
  closeBtn: {
    paddingLeft: 12,
  },
  closeText: {
    fontSize: 12,
    letterSpacing: 1,
  },
  body: {
    padding: 14,
    gap: 16,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    letterSpacing: 1.2,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 42,
    paddingHorizontal: 10,
    fontSize: 12,
    letterSpacing: 1,
    borderRadius: RADIUS_ZERO,
  },
  btn: {
    height: 42,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
  flexBtn: {
    flex: 1,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
  btnText: {
    fontSize: 11,
    letterSpacing: 1.1,
  },
  emptyText: {
    fontSize: 11,
    lineHeight: 16,
  },
  tileCard: {
    padding: 10,
    gap: 8,
    borderRadius: RADIUS_ZERO,
  },
  tileCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tileTitle: {
    flex: 1,
    fontSize: 13,
    letterSpacing: 0.5,
  },
  tileMiniControls: {
    flexDirection: 'row',
    gap: 4,
  },
  miniBtn: {
    width: 30,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
  miniBtnText: {
    fontSize: 10,
    letterSpacing: 0.8,
  },
  spanRow: {
    flexDirection: 'row',
    gap: 6,
  },
  spanBtn: {
    flex: 1,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
});
