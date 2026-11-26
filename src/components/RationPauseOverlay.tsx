import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  type AccentTokens,
  FONTS,
  RADIUS_ZERO,
  TYPE_SCALE,
} from '../theme/tokens';

interface RationPauseOverlayProps {
  visible: boolean;
  appLabel: string;
  todayLaunchCount: number;
  durationMs: number;
  accent: AccentTokens;
  fontsLoaded: boolean;
  onCancel: () => void;
  onProceed: () => void;
}

export const RationPauseOverlay: React.FC<RationPauseOverlayProps> = ({
  visible,
  appLabel,
  todayLaunchCount,
  durationMs,
  accent,
  fontsLoaded,
  onCancel,
  onProceed,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  const displayBold = fontsLoaded ? FONTS.displayBold : FONTS.fallbackDisplay;
  const monoFont = fontsLoaded ? FONTS.monoSemiBold : FONTS.fallbackMono;
  const monoReg = fontsLoaded ? FONTS.monoRegular : FONTS.fallbackMono;

  useEffect(() => {
    if (!visible) {
      progress.stopAnimation();
      progress.setValue(0);
      setUnlocked(false);
      return;
    }

    setUnlocked(false);
    progress.setValue(0);

    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: durationMs,
      easing: Easing.linear,
      useNativeDriver: false,
    });

    anim.start(({ finished }) => {
      if (finished) {
        setUnlocked(true);
      }
    });

    return () => {
      anim.stop();
    };
  }, [visible, durationMs, progress]);

  const barWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent={false}
    >
      <SafeAreaView
        style={[styles.container, { backgroundColor: accent.hex }]}
        edges={['top', 'bottom']}
      >
        <View style={styles.topMeta}>
          <Text
            style={[
              styles.metaText,
              { color: accent.onAccent, fontFamily: monoFont },
            ]}
          >
            RATION GATE // {(durationMs / 1000).toFixed(1)}S
          </Text>
          <Text
            style={[
              styles.metaText,
              { color: accent.onAccent, fontFamily: monoReg },
            ]}
          >
            TODAY: {String(todayLaunchCount).padStart(2, '0')}
          </Text>
        </View>

        <View style={styles.centerBlock}>
          <Text
            style={[
              styles.prompt,
              { color: accent.onAccent, fontFamily: displayBold },
            ]}
          >
            OPEN {appLabel.toUpperCase()}?
          </Text>

          <View
            style={[
              styles.barTrack,
              {
                borderColor: accent.onAccent,
              },
            ]}
          >
            <Animated.View
              style={[
                styles.barFill,
                {
                  width: barWidth,
                  backgroundColor: accent.onAccent,
                },
              ]}
            />
          </View>

          <Text
            style={[
              styles.subtext,
              { color: accent.onAccent, fontFamily: monoReg },
            ]}
          >
            {unlocked
              ? 'GATE UNLOCKED — PROCEED OR CANCEL'
              : 'WAIT FOR LINEAR COUNTDOWN'}
          </Text>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={onCancel}
            style={[
              styles.actionBtn,
              {
                borderColor: accent.onAccent,
                backgroundColor: accent.onAccent,
              },
            ]}
          >
            <Text
              style={[
                styles.actionText,
                { color: accent.hex, fontFamily: monoFont },
              ]}
            >
              CANCEL
            </Text>
          </Pressable>

          <Pressable
            disabled={!unlocked}
            onPress={onProceed}
            style={[
              styles.actionBtn,
              {
                borderColor: accent.onAccent,
                opacity: unlocked ? 1 : 0.35,
                backgroundColor: 'transparent',
              },
            ]}
          >
            <Text
              style={[
                styles.actionText,
                { color: accent.onAccent, fontFamily: monoFont },
              ]}
            >
              {unlocked ? 'PROCEED' : 'LOCKED'}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
  },
  topMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 12,
    letterSpacing: 1.4,
    fontVariant: ['tabular-nums'],
  },
  centerBlock: {
    gap: 20,
  },
  prompt: {
    fontSize: TYPE_SCALE.pauseHeadline,
    letterSpacing: 0.5,
  },
  barTrack: {
    height: 18,
    width: '100%',
    borderWidth: 2,
    borderRadius: RADIUS_ZERO,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: RADIUS_ZERO,
  },
  subtext: {
    fontSize: 11,
    letterSpacing: 1.2,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    height: 54,
    borderWidth: 2,
    borderRadius: RADIUS_ZERO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 13,
    letterSpacing: 1.5,
  },
});
