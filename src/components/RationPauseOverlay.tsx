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
import { triggerClockTickHaptic } from '../../modules/app-launcher/src';
import {
  type AccentTokens,
  FONTS,
  RADIUS_ZERO,
  TYPE_SCALE,
} from '../theme/tokens';

const OVERRIDE_HOLD_MS = 10000;

interface RationPauseOverlayProps {
  visible: boolean;
  appLabel: string;
  todayLaunchCount: number;
  dailyLimit?: number;
  isHardLocked: boolean;
  lockReason?: string;
  resetInLabel?: string;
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
  dailyLimit,
  isHardLocked,
  lockReason,
  resetInLabel,
  durationMs,
  accent,
  fontsLoaded,
  onCancel,
  onProceed,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [holdingOverride, setHoldingOverride] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const overrideProgress = useRef(new Animated.Value(0)).current;
  const overrideAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  const displayBold = fontsLoaded ? FONTS.displayBold : FONTS.fallbackDisplay;
  const monoFont = fontsLoaded ? FONTS.monoSemiBold : FONTS.fallbackMono;
  const monoReg = fontsLoaded ? FONTS.monoRegular : FONTS.fallbackMono;

  useEffect(() => {
    if (!visible) {
      progress.stopAnimation();
      progress.setValue(0);
      overrideAnimRef.current?.stop();
      overrideProgress.setValue(0);
      setUnlocked(false);
      setHoldingOverride(false);
      return;
    }

    overrideAnimRef.current?.stop();
    overrideProgress.setValue(0);
    setHoldingOverride(false);

    if (isHardLocked) {
      setUnlocked(false);
      progress.setValue(1);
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
  }, [visible, isHardLocked, durationMs, progress, overrideProgress]);

  const handleOverridePressIn = () => {
    setHoldingOverride(true);
    triggerClockTickHaptic();
    overrideProgress.setValue(0);
    const anim = Animated.timing(overrideProgress, {
      toValue: 1,
      duration: OVERRIDE_HOLD_MS,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    overrideAnimRef.current = anim;
    anim.start(({ finished }) => {
      if (finished) {
        triggerClockTickHaptic();
        setHoldingOverride(false);
        onProceed();
      }
    });
  };

  const handleOverridePressOut = () => {
    overrideAnimRef.current?.stop();
    overrideAnimRef.current = null;
    overrideProgress.setValue(0);
    setHoldingOverride(false);
  };

  const barWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const overrideBarWidth = overrideProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const quotaReadout =
    dailyLimit !== undefined
      ? `TODAY: ${String(todayLaunchCount).padStart(2, '0')}/${String(dailyLimit).padStart(2, '0')}`
      : `TODAY: ${String(todayLaunchCount).padStart(2, '0')}`;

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
            {isHardLocked
              ? 'HARD LOCK // 00:00 RESET'
              : `RATION GATE // ${(durationMs / 1000).toFixed(1)}S`}
          </Text>
          <Text
            style={[
              styles.metaText,
              { color: accent.onAccent, fontFamily: monoReg },
            ]}
          >
            {isHardLocked && resetInLabel ? `IN ${resetInLabel}` : quotaReadout}
          </Text>
        </View>

        <View style={styles.centerBlock}>
          <Text
            style={[
              styles.prompt,
              { color: accent.onAccent, fontFamily: displayBold },
            ]}
          >
            {isHardLocked
              ? `${appLabel.toUpperCase()} LOCKED`
              : `OPEN ${appLabel.toUpperCase()}?`}
          </Text>

          {isHardLocked ? (
            <>
              <View
                style={[
                  styles.lockBadge,
                  { borderColor: accent.onAccent },
                ]}
              >
                <Text
                  style={[
                    styles.lockReasonText,
                    { color: accent.onAccent, fontFamily: monoFont },
                  ]}
                >
                  {lockReason ?? quotaReadout}
                </Text>
                {resetInLabel ? (
                  <Text
                    style={[
                      styles.subtext,
                      { color: accent.onAccent, fontFamily: monoReg },
                    ]}
                  >
                    RESETS AT LOCAL 00:00 (IN {resetInLabel})
                  </Text>
                ) : null}
              </View>

              <View
                style={[
                  styles.barTrack,
                  {
                    borderColor: accent.onAccent,
                    opacity: holdingOverride ? 1 : 0.45,
                  },
                ]}
              >
                <Animated.View
                  style={[
                    styles.barFill,
                    {
                      width: overrideBarWidth,
                      backgroundColor: accent.onAccent,
                    },
                  ]}
                />
              </View>
            </>
          ) : (
            <>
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
            </>
          )}
        </View>

        {isHardLocked ? (
          <View style={styles.lockActions}>
            <Pressable
              onPress={onCancel}
              style={[
                styles.fullActionBtn,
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
                CLOSE
              </Text>
            </Pressable>

            <Pressable
              onPressIn={handleOverridePressIn}
              onPressOut={handleOverridePressOut}
              style={[
                styles.fullActionBtn,
                {
                  borderColor: accent.onAccent,
                  backgroundColor: 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.overrideText,
                  { color: accent.onAccent, fontFamily: monoFont },
                ]}
              >
                {holdingOverride
                  ? 'KEEP HOLDING (10S)...'
                  : 'HOLD 10S FOR EMERGENCY +1'}
              </Text>
            </Pressable>
          </View>
        ) : (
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
        )}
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
  lockBadge: {
    borderWidth: 2,
    padding: 14,
    gap: 6,
    borderRadius: RADIUS_ZERO,
  },
  lockReasonText: {
    fontSize: 13,
    letterSpacing: 1.2,
    fontVariant: ['tabular-nums'],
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
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  lockActions: {
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    height: 54,
    borderWidth: 2,
    borderRadius: RADIUS_ZERO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullActionBtn: {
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
  overrideText: {
    fontSize: 11,
    letterSpacing: 1.3,
  },
});
