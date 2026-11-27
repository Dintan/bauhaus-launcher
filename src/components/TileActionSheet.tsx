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
import type { GridTile, TileGroup, TileSpan } from '../state/schema';
import {
  type AccentTokens,
  FONTS,
  type PaletteTokens,
  RADIUS_ZERO,
} from '../theme/tokens';

export type ActionTarget =
  | {
      source: 'grid';
      groupId: string;
      tile: GridTile;
      displayLabel: string;
    }
  | {
      source: 'drawer';
      packageName: string;
      displayLabel: string;
    };

interface TileActionSheetProps {
  target: ActionTarget | null;
  groups: TileGroup[];
  isRationed: boolean;
  appDailyLimit?: number;
  isHidden: boolean;
  palette: PaletteTokens;
  accent: AccentTokens;
  borderWidth: number;
  fontsLoaded: boolean;
  onClose: () => void;
  onAddToGroup: (groupId: string, packageName: string, label: string) => void;
  onCreateGroupAndAdd: (
    rawLabel: string,
    packageName: string,
    appLabel: string,
  ) => void;
  onMoveToGroup: (fromGroupId: string, toGroupId: string, tileId: string) => void;
  onRemoveFromGroup: (groupId: string, tileId: string) => void;
  onResizeTile: (groupId: string, tileId: string, span: TileSpan) => void;
  onRename: (
    target: ActionTarget,
    newLabel: string,
  ) => void;
  onToggleHidden: (packageName: string) => void;
  onToggleRation: (packageName: string) => void;
  onSetAppDailyLimit: (packageName: string, limit: number | null) => void;
  onOpenAppInfo: (packageName: string) => void;
}

const SPANS: TileSpan[] = ['1x1', '2x1', '4x1', '2x2'];
const APP_CAP_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: 'OFF', value: null },
  { label: '3', value: 3 },
  { label: '5', value: 5 },
  { label: '10', value: 10 },
  { label: '15', value: 15 },
];

export const TileActionSheet: React.FC<TileActionSheetProps> = ({
  target,
  groups,
  isRationed,
  appDailyLimit,
  isHidden,
  palette,
  accent,
  borderWidth,
  fontsLoaded,
  onClose,
  onAddToGroup,
  onCreateGroupAndAdd,
  onMoveToGroup,
  onRemoveFromGroup,
  onResizeTile,
  onRename,
  onToggleHidden,
  onToggleRation,
  onSetAppDailyLimit,
  onOpenAppInfo,
}) => {
  const [renaming, setRenaming] = useState(false);
  const [pickingGroup, setPickingGroup] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [newGroupDraft, setNewGroupDraft] = useState('');

  const displayBold = fontsLoaded ? FONTS.displayBold : FONTS.fallbackDisplay;
  const monoFont = fontsLoaded ? FONTS.monoSemiBold : FONTS.fallbackMono;
  const monoReg = fontsLoaded ? FONTS.monoRegular : FONTS.fallbackMono;

  useEffect(() => {
    setRenaming(false);
    setPickingGroup(false);
    setDraftName(target?.displayLabel ?? '');
    setNewGroupDraft('');
  }, [target]);

  if (!target) return null;

  const packageName =
    target.source === 'drawer'
      ? target.packageName
      : target.tile.kind === 'app'
        ? target.tile.packageName
        : null;

  const isSuperTile =
    target.source === 'grid' && target.tile.kind === 'supertile';

  return (
    <Modal
      visible={Boolean(target)}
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
          {/* Sheet Header */}
          <View
            style={[
              styles.header,
              { borderBottomWidth: borderWidth, borderColor: palette.border },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={[
                  styles.title,
                  { color: palette.ink, fontFamily: displayBold },
                ]}
              >
                {target.displayLabel.toUpperCase()}
              </Text>
              {packageName ? (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.subtitle,
                    { color: palette.inkMuted, fontFamily: monoReg },
                  ]}
                >
                  {packageName}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text
                style={[
                  styles.closeText,
                  { color: palette.ink, fontFamily: monoFont },
                ]}
              >
                [X]
              </Text>
            </Pressable>
          </View>

          <ScrollView>
            {/* Resize Tile (Grid Tiles Only) */}
            {target.source === 'grid' ? (
              <View
                style={[
                  styles.section,
                  {
                    borderBottomWidth: borderWidth,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.sectionLabel,
                    { color: palette.inkMuted, fontFamily: monoReg },
                  ]}
                >
                  RESIZE TILE
                </Text>
                <View style={styles.spanRow}>
                  {SPANS.map((span) => {
                    const active = target.tile.span === span;
                    return (
                      <Pressable
                        key={span}
                        onPress={() => {
                          onResizeTile(target.groupId, target.tile.id, span);
                          onClose();
                        }}
                        style={[
                          styles.spanBtn,
                          {
                            borderColor: active ? accent.hex : palette.border,
                            borderWidth,
                            backgroundColor: active
                              ? accent.hex
                              : palette.surface,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.spanBtnText,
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
                </View>
              </View>
            ) : null}

            {/* Add to Group (Drawer Apps) or Move to Group (Grid Tiles) */}
            {packageName && target.source === 'drawer' ? (
              <>
                <Pressable
                  onPress={() => setPickingGroup((v) => !v)}
                  style={[
                    styles.actionRow,
                    {
                      borderBottomWidth: borderWidth,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.actionLabel,
                      { color: palette.ink, fontFamily: monoFont },
                    ]}
                  >
                    ADD TO GROUP
                  </Text>
                  <Text
                    style={[
                      styles.actionMeta,
                      { color: palette.inkMuted, fontFamily: monoReg },
                    ]}
                  >
                    {pickingGroup ? '▲' : '▼'}
                  </Text>
                </Pressable>
                {pickingGroup ? (
                  <View
                    style={[
                      styles.subList,
                      {
                        borderBottomWidth: borderWidth,
                        borderColor: palette.border,
                        backgroundColor: palette.surface,
                      },
                    ]}
                  >
                    {groups.map((g) => (
                      <Pressable
                        key={g.id}
                        onPress={() => {
                          onAddToGroup(g.id, packageName, target.displayLabel);
                          onClose();
                        }}
                        style={styles.subItem}
                      >
                        <Text
                          style={[
                            styles.subItemText,
                            { color: palette.ink, fontFamily: monoReg },
                          ]}
                        >
                          + {g.indexLabel}
                        </Text>
                      </Pressable>
                    ))}
                    <View style={styles.inlineNewGroup}>
                      <TextInput
                        value={newGroupDraft}
                        onChangeText={setNewGroupDraft}
                        placeholder="NEW GROUP NAME..."
                        placeholderTextColor={palette.inkMuted}
                        autoCapitalize="characters"
                        style={[
                          styles.renameInput,
                          {
                            color: palette.ink,
                            borderColor: palette.border,
                            borderWidth,
                            backgroundColor: palette.canvas,
                            fontFamily: monoFont,
                          },
                        ]}
                      />
                      <Pressable
                        onPress={() => {
                          if (!newGroupDraft.trim()) return;
                          onCreateGroupAndAdd(
                            newGroupDraft.trim(),
                            packageName,
                            target.displayLabel,
                          );
                          onClose();
                        }}
                        style={[
                          styles.saveBtn,
                          { backgroundColor: accent.hex },
                        ]}
                      >
                        <Text
                          style={[
                            styles.saveBtnText,
                            { color: accent.onAccent, fontFamily: monoFont },
                          ]}
                        >
                          + NEW
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </>
            ) : target.source === 'grid' && groups.length > 1 ? (
              <>
                <Pressable
                  onPress={() => setPickingGroup((v) => !v)}
                  style={[
                    styles.actionRow,
                    {
                      borderBottomWidth: borderWidth,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.actionLabel,
                      { color: palette.ink, fontFamily: monoFont },
                    ]}
                  >
                    MOVE TO GROUP
                  </Text>
                  <Text
                    style={[
                      styles.actionMeta,
                      { color: palette.inkMuted, fontFamily: monoReg },
                    ]}
                  >
                    {pickingGroup ? '▲' : '▼'}
                  </Text>
                </Pressable>
                {pickingGroup ? (
                  <View
                    style={[
                      styles.subList,
                      {
                        borderBottomWidth: borderWidth,
                        borderColor: palette.border,
                        backgroundColor: palette.surface,
                      },
                    ]}
                  >
                    {groups
                      .filter((g) => g.id !== target.groupId)
                      .map((g) => (
                        <Pressable
                          key={g.id}
                          onPress={() => {
                            onMoveToGroup(target.groupId, g.id, target.tile.id);
                            onClose();
                          }}
                          style={styles.subItem}
                        >
                          <Text
                            style={[
                              styles.subItemText,
                              { color: palette.ink, fontFamily: monoReg },
                            ]}
                          >
                            → {g.indexLabel}
                          </Text>
                        </Pressable>
                      ))}
                  </View>
                ) : null}
              </>
            ) : null}

            {/* Rename */}
            {!isSuperTile ? (
              renaming ? (
                <View
                  style={[
                    styles.renameBox,
                    {
                      borderBottomWidth: borderWidth,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <TextInput
                    value={draftName}
                    onChangeText={setDraftName}
                    autoFocus
                    placeholder="LABEL"
                    placeholderTextColor={palette.inkMuted}
                    style={[
                      styles.renameInput,
                      {
                        color: palette.ink,
                        borderColor: palette.border,
                        borderWidth,
                        fontFamily: monoFont,
                      },
                    ]}
                  />
                  <Pressable
                    onPress={() => {
                      onRename(target, draftName);
                      onClose();
                    }}
                    style={[
                      styles.saveBtn,
                      { backgroundColor: accent.hex },
                    ]}
                  >
                    <Text
                      style={[
                        styles.saveBtnText,
                        { color: accent.onAccent, fontFamily: monoFont },
                      ]}
                    >
                      SAVE
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => setRenaming(true)}
                  style={[
                    styles.actionRow,
                    {
                      borderBottomWidth: borderWidth,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.actionLabel,
                      { color: palette.ink, fontFamily: monoFont },
                    ]}
                  >
                    RENAME
                  </Text>
                </Pressable>
              )
            ) : null}

            {/* Toggle Ration Pause */}
            {packageName ? (
              <Pressable
                onPress={() => {
                  onToggleRation(packageName);
                  onClose();
                }}
                style={[
                  styles.actionRow,
                  {
                    borderBottomWidth: borderWidth,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.actionLabel,
                    { color: palette.ink, fontFamily: monoFont },
                  ]}
                >
                  TOGGLE RATION PAUSE
                </Text>
                <Text
                  style={[
                    styles.actionMeta,
                    {
                      color: isRationed ? accent.hex : palette.inkMuted,
                      fontFamily: monoFont,
                    },
                  ]}
                >
                  {isRationed ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            ) : null}

            {/* Per-App Daily Hard-Lock Cap */}
            {packageName ? (
              <View
                style={[
                  styles.section,
                  {
                    borderBottomWidth: borderWidth,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.sectionLabel,
                    { color: palette.inkMuted, fontFamily: monoReg },
                  ]}
                >
                  DAILY HARD-LOCK CAP (OPENS / DAY)
                </Text>
                <View style={styles.spanRow}>
                  {APP_CAP_OPTIONS.map((opt) => {
                    const active =
                      opt.value === null
                        ? appDailyLimit === undefined
                        : appDailyLimit === opt.value;
                    return (
                      <Pressable
                        key={opt.label}
                        onPress={() => {
                          onSetAppDailyLimit(packageName, opt.value);
                          onClose();
                        }}
                        style={[
                          styles.spanBtn,
                          {
                            borderColor: active ? accent.hex : palette.border,
                            borderWidth,
                            backgroundColor: active
                              ? accent.hex
                              : palette.surface,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.spanBtnText,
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
            ) : null}

            {/* Hide / Unhide */}
            {packageName ? (
              <Pressable
                onPress={() => {
                  onToggleHidden(packageName);
                  onClose();
                }}
                style={[
                  styles.actionRow,
                  {
                    borderBottomWidth: borderWidth,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.actionLabel,
                    { color: palette.ink, fontFamily: monoFont },
                  ]}
                >
                  {isHidden ? 'UNHIDE FROM DRAWER' : 'HIDE FROM DRAWER'}
                </Text>
              </Pressable>
            ) : null}

            {/* Remove from Home Grid */}
            {target.source === 'grid' ? (
              <Pressable
                onPress={() => {
                  onRemoveFromGroup(target.groupId, target.tile.id);
                  onClose();
                }}
                style={[
                  styles.actionRow,
                  {
                    borderBottomWidth: borderWidth,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.actionLabel,
                    { color: accent.hex, fontFamily: monoFont },
                  ]}
                >
                  REMOVE TILE FROM GROUP
                </Text>
              </Pressable>
            ) : null}

            {/* App Info */}
            {packageName ? (
              <Pressable
                onPress={() => {
                  onOpenAppInfo(packageName);
                  onClose();
                }}
                style={styles.actionRow}
              >
                <Text
                  style={[
                    styles.actionLabel,
                    { color: palette.ink, fontFamily: monoFont },
                  ]}
                >
                  APP INFO
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
    padding: 12,
  },
  sheet: {
    borderRadius: RADIUS_ZERO,
    maxHeight: '78%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  title: {
    fontSize: 16,
    letterSpacing: 0.6,
  },
  subtitle: {
    fontSize: 10,
    marginTop: 2,
  },
  closeBtn: {
    paddingLeft: 12,
  },
  closeText: {
    fontSize: 13,
  },
  section: {
    padding: 14,
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    letterSpacing: 1.2,
  },
  spanRow: {
    flexDirection: 'row',
    gap: 8,
  },
  spanBtn: {
    flex: 1,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
  spanBtnText: {
    fontSize: 12,
    letterSpacing: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 15,
  },
  actionLabel: {
    fontSize: 12,
    letterSpacing: 1.2,
  },
  actionMeta: {
    fontSize: 11,
    letterSpacing: 1,
  },
  subList: {
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  subItem: {
    paddingVertical: 10,
  },
  subItemText: {
    fontSize: 12,
    letterSpacing: 1,
  },
  inlineNewGroup: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 8,
    paddingBottom: 6,
  },
  renameBox: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
  },
  renameInput: {
    flex: 1,
    height: 42,
    paddingHorizontal: 10,
    fontSize: 13,
    borderRadius: RADIUS_ZERO,
  },
  saveBtn: {
    height: 42,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
  saveBtnText: {
    fontSize: 12,
    letterSpacing: 1.2,
  },
});
