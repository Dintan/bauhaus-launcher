import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AccentId, LauncherConfig, PaletteId } from '../state/schema';
import { exportConfigJson, importConfigJson } from '../state/storage';
import {
  ACCENTS,
  type AccentTokens,
  FONTS,
  PALETTES,
  type PaletteTokens,
  RADIUS_ZERO,
} from '../theme/tokens';

interface SettingsModalProps {
  visible: boolean;
  config: LauncherConfig;
  isDefaultHome: boolean;
  palette: PaletteTokens;
  accent: AccentTokens;
  borderWidth: number;
  fontsLoaded: boolean;
  onClose: () => void;
  onUpdateConfig: (updater: (prev: LauncherConfig) => LauncherConfig) => void;
  onReplaceConfig: (next: LauncherConfig) => void;
  onCreateGroup: (rawLabel: string) => string;
  onOpenDefaultHomeSettings: () => void;
}

const PAUSE_OPTIONS = [
  { label: '2.0S', ms: 2000 },
  { label: '3.5S', ms: 3500 },
  { label: '5.0S', ms: 5000 },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  config,
  isDefaultHome,
  palette,
  accent,
  borderWidth,
  fontsLoaded,
  onClose,
  onUpdateConfig,
  onReplaceConfig,
  onCreateGroup,
  onOpenDefaultHomeSettings,
}) => {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [newGroupDraft, setNewGroupDraft] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editGroupDraft, setEditGroupDraft] = useState('');

  const monoFont = fontsLoaded ? FONTS.monoSemiBold : FONTS.fallbackMono;
  const monoReg = fontsLoaded ? FONTS.monoRegular : FONTS.fallbackMono;

  const handleAddGroup = () => {
    const trimmed = newGroupDraft.trim();
    if (!trimmed) return;
    onCreateGroup(trimmed);
    setNewGroupDraft('');
  };

  const handleMoveGroup = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= config.groups.length) return;
    onUpdateConfig((prev) => {
      const next = [...prev.groups];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      return { ...prev, groups: next };
    });
  };

  const handleDeleteGroup = (groupId: string) => {
    if (config.groups.length <= 1) return;
    onUpdateConfig((prev) => ({
      ...prev,
      groups: prev.groups.filter((g) => g.id !== groupId),
    }));
  };

  const handleSaveGroupRename = (groupId: string) => {
    const trimmed = editGroupDraft.trim().toUpperCase();
    if (trimmed) {
      onUpdateConfig((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id === groupId ? { ...g, indexLabel: trimmed } : g,
        ),
      }));
    }
    setEditingGroupId(null);
    setEditGroupDraft('');
  };

  const handleExport = async () => {
    const res = await exportConfigJson(config);
    setStatusMessage(res.message);
  };

  const handleImport = async () => {
    const res = await importConfigJson();
    if (res.ok) {
      onReplaceConfig(res.config);
      setStatusMessage('CONFIG IMPORTED & VALIDATED.');
    } else if (!res.cancelled) {
      setStatusMessage(res.error);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent={false}
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: palette.canvas }]}
        edges={['top', 'bottom']}
      >
        <View
          style={[
            styles.header,
            {
              borderBottomWidth: borderWidth,
              borderColor: palette.border,
              backgroundColor: palette.surface,
            },
          ]}
        >
          <Text
            style={[
              styles.headerTitle,
              { color: palette.ink, fontFamily: monoFont },
            ]}
          >
            SYSTEM // CONFIG
          </Text>
          <Pressable
            onPress={() => {
              setStatusMessage(null);
              onClose();
            }}
            style={[
              styles.closeBtn,
              { borderLeftWidth: borderWidth, borderColor: palette.border },
            ]}
          >
            <Text
              style={[
                styles.closeText,
                { color: palette.ink, fontFamily: monoFont },
              ]}
            >
              DONE
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {/* Groups Manager */}
          <View style={styles.block}>
            <Text
              style={[
                styles.label,
                { color: palette.inkMuted, fontFamily: monoReg },
              ]}
            >
              00 / GROUPS ({config.groups.length})
            </Text>
            <View style={styles.row}>
              <TextInput
                value={newGroupDraft}
                onChangeText={setNewGroupDraft}
                placeholder="NEW GROUP NAME (E.G. MEDIA)"
                placeholderTextColor={palette.inkMuted}
                autoCapitalize="characters"
                returnKeyType="done"
                onSubmitEditing={handleAddGroup}
                style={[
                  styles.groupInput,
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
                onPress={handleAddGroup}
                style={[
                  styles.addGroupBtn,
                  {
                    backgroundColor: accent.hex,
                    borderColor: accent.hex,
                    borderWidth,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    { color: accent.onAccent, fontFamily: monoFont },
                  ]}
                >
                  + ADD
                </Text>
              </Pressable>
            </View>

            {config.groups.map((group, idx) => {
              const isEditing = editingGroupId === group.id;
              return (
                <View
                  key={group.id}
                  style={[
                    styles.groupRow,
                    {
                      borderColor: palette.border,
                      borderWidth,
                      backgroundColor: palette.surface,
                    },
                  ]}
                >
                  {isEditing ? (
                    <TextInput
                      value={editGroupDraft}
                      onChangeText={setEditGroupDraft}
                      autoFocus
                      autoCapitalize="characters"
                      returnKeyType="done"
                      onSubmitEditing={() => handleSaveGroupRename(group.id)}
                      style={[
                        styles.inlineGroupInput,
                        { color: palette.ink, fontFamily: monoFont },
                      ]}
                    />
                  ) : (
                    <Pressable
                      onPress={() => {
                        setEditingGroupId(group.id);
                        setEditGroupDraft(group.indexLabel);
                      }}
                      style={styles.groupNameTouch}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.optionText,
                          { color: palette.ink, fontFamily: monoFont },
                        ]}
                      >
                        {group.indexLabel} [{group.tiles.length}]
                      </Text>
                    </Pressable>
                  )}

                  {isEditing ? (
                    <Pressable
                      onPress={() => handleSaveGroupRename(group.id)}
                      style={[
                        styles.smallCtrlBtn,
                        {
                          borderLeftWidth: borderWidth,
                          borderColor: palette.border,
                          backgroundColor: accent.hex,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          { color: accent.onAccent, fontFamily: monoFont },
                        ]}
                      >
                        OK
                      </Text>
                    </Pressable>
                  ) : (
                    <>
                      <Pressable
                        disabled={idx === 0}
                        onPress={() => handleMoveGroup(idx, -1)}
                        style={[
                          styles.smallCtrlBtn,
                          {
                            borderLeftWidth: borderWidth,
                            borderColor: palette.border,
                            opacity: idx === 0 ? 0.3 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            { color: palette.ink, fontFamily: monoFont },
                          ]}
                        >
                          ▲
                        </Text>
                      </Pressable>
                      <Pressable
                        disabled={idx === config.groups.length - 1}
                        onPress={() => handleMoveGroup(idx, 1)}
                        style={[
                          styles.smallCtrlBtn,
                          {
                            borderLeftWidth: borderWidth,
                            borderColor: palette.border,
                            opacity: idx === config.groups.length - 1 ? 0.3 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            { color: palette.ink, fontFamily: monoFont },
                          ]}
                        >
                          ▼
                        </Text>
                      </Pressable>
                      <Pressable
                        disabled={config.groups.length <= 1}
                        onPress={() => handleDeleteGroup(group.id)}
                        style={[
                          styles.smallCtrlBtn,
                          {
                            borderLeftWidth: borderWidth,
                            borderColor: palette.border,
                            opacity: config.groups.length <= 1 ? 0.3 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            { color: accent.hex, fontFamily: monoFont },
                          ]}
                        >
                          ×
                        </Text>
                      </Pressable>
                    </>
                  )}
                </View>
              );
            })}
          </View>

          {/* Palette */}
          <View style={styles.block}>
            <Text
              style={[
                styles.label,
                { color: palette.inkMuted, fontFamily: monoReg },
              ]}
            >
              01 / PALETTE (IPS LCD-TUNED)
            </Text>
            <View style={styles.row}>
              {(['concrete-dark', 'bauhaus-paper'] as PaletteId[]).map(
                (id) => {
                  const active = config.palette === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() =>
                        onUpdateConfig((prev) => ({ ...prev, palette: id }))
                      }
                      style={[
                        styles.optionBtn,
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
                          styles.optionText,
                          {
                            color: active ? accent.onAccent : palette.ink,
                            fontFamily: monoFont,
                          },
                        ]}
                      >
                        {PALETTES[id].name}
                      </Text>
                    </Pressable>
                  );
                },
              )}
            </View>
          </View>

          {/* Single Primary Accent */}
          <View style={styles.block}>
            <Text
              style={[
                styles.label,
                { color: palette.inkMuted, fontFamily: monoReg },
              ]}
            >
              02 / BAUHAUS FUNCTIONAL ACCENT
            </Text>
            <View style={styles.row}>
              {(
                ['bauhaus-red', 'signal-yellow', 'cobalt-blue'] as AccentId[]
              ).map((id) => {
                const tok = ACCENTS[id];
                const active = config.accent === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() =>
                      onUpdateConfig((prev) => ({ ...prev, accent: id }))
                    }
                    style={[
                      styles.optionBtn,
                      {
                        borderColor: active ? palette.ink : palette.border,
                        borderWidth: active ? 2 : borderWidth,
                        backgroundColor: tok.hex,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        { color: tok.onAccent, fontFamily: monoFont },
                      ]}
                    >
                      {id.split('-')[0].toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Grid Border & Clock Format */}
          <View style={styles.block}>
            <Text
              style={[
                styles.label,
                { color: palette.inkMuted, fontFamily: monoReg },
              ]}
            >
              03 / GRID STRUCTURE & CLOCK
            </Text>
            <View style={styles.row}>
              {([1, 2] as const).map((dp) => {
                const active = config.borderWidthDp === dp;
                return (
                  <Pressable
                    key={dp}
                    onPress={() =>
                      onUpdateConfig((prev) => ({ ...prev, borderWidthDp: dp }))
                    }
                    style={[
                      styles.optionBtn,
                      {
                        borderColor: active ? accent.hex : palette.border,
                        borderWidth,
                        backgroundColor: active ? accent.hex : palette.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        {
                          color: active ? accent.onAccent : palette.ink,
                          fontFamily: monoFont,
                        },
                      ]}
                    >
                      {dp}DP GRID
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    clock24h: !prev.clock24h,
                  }))
                }
                style={[
                  styles.optionBtn,
                  {
                    borderColor: palette.border,
                    borderWidth,
                    backgroundColor: palette.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    { color: palette.ink, fontFamily: monoFont },
                  ]}
                >
                  {config.clock24h ? '24H CLK' : '12H CLK'}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Ration Pause Duration */}
          <View style={styles.block}>
            <Text
              style={[
                styles.label,
                { color: palette.inkMuted, fontFamily: monoReg },
              ]}
            >
              04 / RATION PAUSE DURATION
            </Text>
            <View style={styles.row}>
              {PAUSE_OPTIONS.map((opt) => {
                const active = config.pauseDurationMs === opt.ms;
                return (
                  <Pressable
                    key={opt.ms}
                    onPress={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        pauseDurationMs: opt.ms,
                      }))
                    }
                    style={[
                      styles.optionBtn,
                      {
                        borderColor: active ? accent.hex : palette.border,
                        borderWidth,
                        backgroundColor: active ? accent.hex : palette.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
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

          {/* Drawer Search Auto-Launch */}
          <View style={styles.block}>
            <Text
              style={[
                styles.label,
                { color: palette.inkMuted, fontFamily: monoReg },
              ]}
            >
              05 / DRAWER SEARCH
            </Text>
            <Pressable
              onPress={() =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  autoLaunchSingleMatch: !prev.autoLaunchSingleMatch,
                }))
              }
              style={[
                styles.fullBtn,
                {
                  borderColor: palette.border,
                  borderWidth,
                  backgroundColor: palette.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.optionText,
                  { color: palette.ink, fontFamily: monoFont },
                ]}
              >
                AUTO-LAUNCH SINGLE MATCH:{' '}
                {config.autoLaunchSingleMatch ? 'ON' : 'OFF'}
              </Text>
            </Pressable>
          </View>

          {/* Default Home Launcher */}
          <View style={styles.block}>
            <Text
              style={[
                styles.label,
                { color: palette.inkMuted, fontFamily: monoReg },
              ]}
            >
              06 / ANDROID HOME APP
            </Text>
            <Pressable
              onPress={onOpenDefaultHomeSettings}
              style={[
                styles.fullBtn,
                {
                  borderColor: palette.border,
                  borderWidth,
                  backgroundColor: palette.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.optionText,
                  { color: palette.ink, fontFamily: monoFont },
                ]}
              >
                {isDefaultHome
                  ? 'DEFAULT HOME: ACTIVE (CHANGE)'
                  : 'SET AS DEFAULT HOME APP'}
              </Text>
            </Pressable>
          </View>

          {/* Hidden Apps */}
          {config.hiddenPackages.length > 0 ? (
            <View style={styles.block}>
              <Text
                style={[
                  styles.label,
                  { color: palette.inkMuted, fontFamily: monoReg },
                ]}
              >
                07 / HIDDEN APPS (TAP TO UNHIDE)
              </Text>
              {config.hiddenPackages.map((pkg) => (
                <Pressable
                  key={pkg}
                  onPress={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      hiddenPackages: prev.hiddenPackages.filter(
                        (p) => p !== pkg,
                      ),
                    }))
                  }
                  style={[
                    styles.fullBtn,
                    {
                      borderColor: palette.border,
                      borderWidth,
                      backgroundColor: palette.surface,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.optionText,
                      { color: palette.ink, fontFamily: monoReg },
                    ]}
                  >
                    UNHIDE: {pkg}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {/* 1-Tap JSON Export / Import */}
          <View style={styles.block}>
            <Text
              style={[
                styles.label,
                { color: palette.inkMuted, fontFamily: monoReg },
              ]}
            >
              PORTABILITY // JSON SCHEMA V1
            </Text>
            <View style={styles.row}>
              <Pressable
                onPress={handleExport}
                style={[
                  styles.optionBtn,
                  {
                    borderColor: palette.border,
                    borderWidth,
                    backgroundColor: palette.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    { color: palette.ink, fontFamily: monoFont },
                  ]}
                >
                  EXPORT JSON
                </Text>
              </Pressable>
              <Pressable
                onPress={handleImport}
                style={[
                  styles.optionBtn,
                  {
                    borderColor: palette.border,
                    borderWidth,
                    backgroundColor: palette.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    { color: palette.ink, fontFamily: monoFont },
                  ]}
                >
                  IMPORT JSON
                </Text>
              </Pressable>
            </View>
            {statusMessage ? (
              <Text
                style={[
                  styles.statusText,
                  { color: accent.hex, fontFamily: monoReg },
                ]}
              >
                {statusMessage}
              </Text>
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 14,
  },
  headerTitle: {
    fontSize: 13,
    letterSpacing: 1.5,
  },
  closeBtn: {
    height: '100%',
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 12,
    letterSpacing: 1.2,
  },
  content: {
    padding: 14,
    gap: 20,
  },
  block: {
    gap: 8,
  },
  label: {
    fontSize: 11,
    letterSpacing: 1.2,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  optionBtn: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
    paddingHorizontal: 6,
  },
  fullBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
    paddingHorizontal: 12,
  },
  optionText: {
    fontSize: 11,
    letterSpacing: 1.1,
  },
  statusText: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  groupInput: {
    flex: 1,
    height: 44,
    paddingHorizontal: 10,
    fontSize: 11,
    letterSpacing: 1,
    borderRadius: RADIUS_ZERO,
  },
  addGroupBtn: {
    height: 44,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
  groupRow: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS_ZERO,
  },
  groupNameTouch: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  inlineGroupInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 10,
    fontSize: 11,
    letterSpacing: 1,
  },
  smallCtrlBtn: {
    width: 38,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
