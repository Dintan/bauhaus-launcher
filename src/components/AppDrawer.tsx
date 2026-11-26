import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  type InstalledApp,
  triggerClockTickHaptic,
} from '../../modules/app-launcher/src';
import {
  type AccentTokens,
  FONTS,
  type PaletteTokens,
  RADIUS_ZERO,
  TYPE_SCALE,
} from '../theme/tokens';

const ALPHABET = '#ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface DrawerItem {
  packageName: string;
  displayLabel: string;
  letter: string;
  isRationed: boolean;
}

interface AppDrawerProps {
  visible: boolean;
  apps: InstalledApp[];
  hiddenPackages: Set<string>;
  rationedPackages: Set<string>;
  customAliases: Record<string, string>;
  autoLaunchSingleMatch: boolean;
  palette: PaletteTokens;
  accent: AccentTokens;
  borderWidth: number;
  fontsLoaded: boolean;
  onClose: () => void;
  onLaunchApp: (packageName: string, label: string) => void;
  onLongPressApp: (app: InstalledApp, displayLabel: string) => void;
}

function getBucketLetter(label: string): string {
  const ch = label.trim().charAt(0).toUpperCase();
  if (ch >= 'A' && ch <= 'Z') return ch;
  return '#';
}

export const AppDrawer: React.FC<AppDrawerProps> = ({
  visible,
  apps,
  hiddenPackages,
  rationedPackages,
  customAliases,
  autoLaunchSingleMatch,
  palette,
  accent,
  borderWidth,
  fontsLoaded,
  onClose,
  onLaunchApp,
  onLongPressApp,
}) => {
  const [query, setQuery] = useState('');
  const [activeLetter, setActiveLetter] = useState<string | null>(null);
  const listRef = useRef<FlashListRef<DrawerItem> | null>(null);
  const railHeightRef = useRef<number>(1);
  const lastLetterRef = useRef<string | null>(null);

  const displayMedium = fontsLoaded
    ? FONTS.displayMedium
    : FONTS.fallbackDisplay;
  const monoFont = fontsLoaded ? FONTS.monoSemiBold : FONTS.fallbackMono;
  const monoReg = fontsLoaded ? FONTS.monoRegular : FONTS.fallbackMono;

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setActiveLetter(null);
      lastLetterRef.current = null;
    }
  }, [visible]);

  const items = useMemo<DrawerItem[]>(() => {
    const q = query.trim().toLowerCase();
    const visibleApps = apps
      .filter((app) => !hiddenPackages.has(app.packageName))
      .map((app) => {
        const displayLabel = customAliases[app.packageName] ?? app.label;
        return {
          packageName: app.packageName,
          displayLabel,
          letter: getBucketLetter(displayLabel),
          isRationed: rationedPackages.has(app.packageName),
        };
      })
      .sort((a, b) => a.displayLabel.localeCompare(b.displayLabel));

    if (!q) return visibleApps;

    return visibleApps.filter(
      (item) =>
        item.displayLabel.toLowerCase().includes(q) ||
        item.packageName.toLowerCase().includes(q),
    );
  }, [apps, hiddenPackages, rationedPackages, customAliases, query]);

  // Optional auto-launch when typing narrows down to exactly 1 match
  useEffect(() => {
    if (
      visible &&
      autoLaunchSingleMatch &&
      query.trim().length > 0 &&
      items.length === 1
    ) {
      const target = items[0];
      setQuery('');
      onClose();
      onLaunchApp(target.packageName, target.displayLabel);
    }
  }, [visible, autoLaunchSingleMatch, query, items, onClose, onLaunchApp]);

  const letterToIndex = useMemo(() => {
    const map = new Map<string, number>();
    items.forEach((item, idx) => {
      if (!map.has(item.letter)) {
        map.set(item.letter, idx);
      }
    });
    return map;
  }, [items]);

  const jumpToLetter = (letter: string) => {
    if (lastLetterRef.current !== letter) {
      lastLetterRef.current = letter;
      setActiveLetter(letter);
      triggerClockTickHaptic();
    }
    const idx = letterToIndex.get(letter);
    if (idx !== undefined && listRef.current) {
      listRef.current.scrollToIndex({ index: idx, animated: false });
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const y = evt.nativeEvent.locationY;
          const ratio = Math.max(
            0,
            Math.min(0.999, y / Math.max(1, railHeightRef.current)),
          );
          const idx = Math.floor(ratio * ALPHABET.length);
          jumpToLetter(ALPHABET[idx]);
        },
        onPanResponderMove: (evt) => {
          const y = evt.nativeEvent.locationY;
          const ratio = Math.max(
            0,
            Math.min(0.999, y / Math.max(1, railHeightRef.current)),
          );
          const idx = Math.floor(ratio * ALPHABET.length);
          jumpToLetter(ALPHABET[idx]);
        },
        onPanResponderRelease: () => {
          setActiveLetter(null);
          lastLetterRef.current = null;
        },
        onPanResponderTerminate: () => {
          setActiveLetter(null);
          lastLetterRef.current = null;
        },
      }),
    [letterToIndex],
  );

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
        {/* Persistent Top Search Bar */}
        <View
          style={[
            styles.searchBar,
            {
              borderBottomWidth: borderWidth,
              borderColor: palette.border,
              backgroundColor: palette.surface,
            },
          ]}
        >
          <Text
            style={[
              styles.searchPrefix,
              { color: palette.inkMuted, fontFamily: monoFont },
            ]}
          >
            &gt;
          </Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="SEARCH APPS..."
            placeholderTextColor={palette.inkMuted}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => {
              if (items.length > 0) {
                const first = items[0];
                onClose();
                onLaunchApp(first.packageName, first.displayLabel);
              }
            }}
            style={[
              styles.searchInput,
              { color: palette.ink, fontFamily: monoFont },
            ]}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              style={[
                styles.headerBtn,
                { borderLeftWidth: borderWidth, borderColor: palette.border },
              ]}
            >
              <Text
                style={[
                  styles.headerBtnText,
                  { color: palette.inkMuted, fontFamily: monoFont },
                ]}
              >
                CLR
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={onClose}
            style={[
              styles.headerBtn,
              { borderLeftWidth: borderWidth, borderColor: palette.border },
            ]}
          >
            <Text
              style={[
                styles.headerBtnText,
                { color: palette.ink, fontFamily: monoFont },
              ]}
            >
              CLOSE
            </Text>
          </Pressable>
        </View>

        {/* List + Right-Edge A-Z Rail */}
        <View style={styles.body}>
          <View style={styles.listPane}>
            <FlashList
              ref={listRef}
              data={items}
              keyExtractor={(item) => item.packageName}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item, index }) => {
                const prev = index > 0 ? items[index - 1] : null;
                const showLetter = !prev || prev.letter !== item.letter;
                return (
                  <Pressable
                    onPress={() => {
                      onClose();
                      onLaunchApp(item.packageName, item.displayLabel);
                    }}
                    onLongPress={() =>
                      onLongPressApp(
                        {
                          packageName: item.packageName,
                          label: item.displayLabel,
                        },
                        item.displayLabel,
                      )
                    }
                    style={({ pressed }) => [
                      styles.appRow,
                      {
                        borderBottomWidth: borderWidth,
                        borderColor: palette.border,
                        backgroundColor: pressed
                          ? palette.surfacePressed
                          : palette.canvas,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.letterGutter,
                        {
                          color: showLetter ? accent.hex : 'transparent',
                          fontFamily: monoFont,
                        },
                      ]}
                    >
                      {item.letter}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.appRowLabel,
                        { color: palette.ink, fontFamily: displayMedium },
                      ]}
                    >
                      {item.displayLabel}
                    </Text>
                    {item.isRationed ? (
                      <Text
                        style={[
                          styles.rationTag,
                          {
                            color: accent.hex,
                            borderColor: accent.hex,
                            borderWidth: 1,
                            fontFamily: monoReg,
                          },
                        ]}
                      >
                        RATION
                      </Text>
                    ) : null}
                  </Pressable>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <Text
                    style={[
                      styles.emptyText,
                      { color: palette.inkMuted, fontFamily: monoReg },
                    ]}
                  >
                    NO MATCHING APPS
                  </Text>
                </View>
              }
            />
          </View>

          {/* Right-Edge Monospace A-Z Rail */}
          <View
            onLayout={(e) => {
              railHeightRef.current = e.nativeEvent.layout.height;
            }}
            {...panResponder.panHandlers}
            style={[
              styles.alphaRail,
              {
                borderLeftWidth: borderWidth,
                borderColor: palette.border,
                backgroundColor: palette.surface,
              },
            ]}
          >
            {ALPHABET.map((letter) => {
              const hasItems = letterToIndex.has(letter);
              const isActive = activeLetter === letter;
              return (
                <View
                  key={letter}
                  style={[
                    styles.alphaCell,
                    isActive ? { backgroundColor: accent.hex } : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.alphaChar,
                      {
                        color: isActive
                          ? accent.onAccent
                          : hasItems
                            ? palette.ink
                            : palette.inkMuted,
                        opacity: hasItems || isActive ? 1 : 0.35,
                        fontFamily: monoFont,
                      },
                    ]}
                  >
                    {letter}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    borderRadius: RADIUS_ZERO,
  },
  searchPrefix: {
    paddingLeft: 14,
    paddingRight: 8,
    fontSize: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    letterSpacing: 0.6,
    paddingVertical: 10,
  },
  headerBtn: {
    height: '100%',
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBtnText: {
    fontSize: 11,
    letterSpacing: 1.2,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
  },
  listPane: {
    flex: 1,
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingRight: 12,
  },
  letterGutter: {
    width: 34,
    textAlign: 'center',
    fontSize: 12,
    letterSpacing: 0.5,
  },
  appRowLabel: {
    flex: 1,
    fontSize: TYPE_SCALE.drawerRow,
    letterSpacing: 0.2,
  },
  rationTag: {
    fontSize: 9,
    letterSpacing: 1,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: RADIUS_ZERO,
  },
  alphaRail: {
    width: 28,
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  alphaCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS_ZERO,
  },
  alphaChar: {
    fontSize: 10,
  },
  emptyBox: {
    padding: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    letterSpacing: 1.2,
  },
});
