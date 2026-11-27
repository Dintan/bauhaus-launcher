import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BatteryState } from '../../modules/app-launcher/src';
import type { SuperTile } from '../state/schema';
import type { RationSummary } from '../state/storage';
import {
  type AccentTokens,
  FONTS,
  type PaletteTokens,
  RADIUS_ZERO,
  TYPE_SCALE,
} from '../theme/tokens';

const MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

interface SuperTileProps {
  tile: SuperTile;
  now: Date;
  clock24h: boolean;
  battery: BatteryState;
  rationSummary: RationSummary;
  palette: PaletteTokens;
  accent: AccentTokens;
  borderWidth: number;
  fontsLoaded: boolean;
  onPressClock: () => void;
  onPressRation: () => void;
  onLongPress: () => void;
}

function formatClock(date: Date, clock24h: boolean): {
  time: string;
  meridiem?: string;
  dateLine: string;
} {
  const rawHours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const dayNum = String(date.getDate()).padStart(2, '0');
  const month = MONTHS[date.getMonth()];
  const weekday = DAYS[date.getDay()];
  const dateLine = `${dayNum} ${month} // ${weekday}`;

  if (clock24h) {
    return {
      time: `${String(rawHours).padStart(2, '0')}:${minutes}`,
      dateLine,
    };
  }
  const meridiem = rawHours >= 12 ? 'PM' : 'AM';
  const h12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  return {
    time: `${String(h12).padStart(2, '0')}:${minutes}`,
    meridiem,
    dateLine,
  };
}

export const SuperTileView: React.FC<SuperTileProps> = ({
  tile,
  now,
  clock24h,
  battery,
  rationSummary,
  palette,
  accent,
  borderWidth,
  fontsLoaded,
  onPressClock,
  onPressRation,
  onLongPress,
}) => {
  const monoFont = fontsLoaded ? FONTS.monoSemiBold : FONTS.fallbackMono;
  const monoReg = fontsLoaded ? FONTS.monoRegular : FONTS.fallbackMono;

  if (tile.type === 'clock') {
    const { time, meridiem, dateLine } = formatClock(now, clock24h);
    const isBlock = tile.span === '2x2';

    return (
      <Pressable
        delayLongPress={320}
        onPress={onPressClock}
        onLongPress={onLongPress}
        style={({ pressed }) => [
          styles.tileFill,
          {
            backgroundColor: pressed ? palette.surfacePressed : palette.surface,
            justifyContent: 'space-between',
          },
        ]}
      >
        <View style={styles.topRow}>
          <Text
            style={[
              styles.microLabel,
              { color: palette.inkMuted, fontFamily: monoReg },
            ]}
          >
            CLK
          </Text>
          {meridiem ? (
            <Text
              style={[
                styles.microLabel,
                { color: palette.inkMuted, fontFamily: monoFont },
              ]}
            >
              {meridiem}
            </Text>
          ) : null}
        </View>

        <View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              styles.clockDigits,
              {
                color: palette.ink,
                fontFamily: monoFont,
                fontSize: isBlock ? TYPE_SCALE.clockHero : 28,
              },
            ]}
          >
            {time}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.dateLabel,
              { color: palette.inkMuted, fontFamily: monoReg },
            ]}
          >
            {dateLine}
          </Text>
        </View>
      </Pressable>
    );
  }

  if (tile.type === 'battery') {
    const pct = Math.max(0, Math.min(100, battery.level));
    const isCritical = pct <= 20 && !battery.isCharging;
    const fillColor = isCritical || battery.isCharging ? accent.hex : palette.ink;
    const statusTag = battery.isCharging
      ? 'CHG'
      : isCritical
        ? 'LOW'
        : 'PWR';

    return (
      <Pressable
        delayLongPress={320}
        onLongPress={onLongPress}
        style={({ pressed }) => [
          styles.tileFill,
          {
            backgroundColor: pressed ? palette.surfacePressed : palette.surface,
            justifyContent: 'space-between',
          },
        ]}
      >
        <View style={styles.topRow}>
          <Text
            style={[
              styles.microLabel,
              {
                color: isCritical ? accent.hex : palette.inkMuted,
                fontFamily: monoFont,
              },
            ]}
          >
            {statusTag}
          </Text>
          <Text
            style={[
              styles.statValue,
              {
                color: isCritical ? accent.hex : palette.ink,
                fontFamily: monoFont,
              },
            ]}
          >
            {pct}%
          </Text>
        </View>

        <View
          style={[
            styles.barTrack,
            {
              borderColor: palette.border,
              borderWidth,
              backgroundColor: palette.canvas,
            },
          ]}
        >
          <View
            style={[
              styles.barFill,
              {
                width: `${pct}%`,
                backgroundColor: fillColor,
              },
            ]}
          />
        </View>
      </Pressable>
    );
  }

  // ration-counter
  const elevated = rationSummary.todayCount >= 5;
  return (
    <Pressable
      delayLongPress={320}
      onPress={onPressRation}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.tileFill,
        {
          backgroundColor: pressed ? palette.surfacePressed : palette.surface,
          justifyContent: 'space-between',
        },
      ]}
    >
      <View style={styles.topRow}>
        <Text
          style={[
            styles.microLabel,
            { color: palette.inkMuted, fontFamily: monoReg },
          ]}
        >
          RATION
        </Text>
        <Text
          style={[
            styles.microLabel,
            { color: palette.inkMuted, fontFamily: monoReg },
          ]}
        >
          7D:{rationSummary.weekCount}
        </Text>
      </View>

      <View style={styles.rationRow}>
        <Text
          style={[
            styles.rationCount,
            {
              color: elevated ? accent.hex : palette.ink,
              fontFamily: monoFont,
            },
          ]}
        >
          {String(rationSummary.todayCount).padStart(2, '0')}
        </Text>
        <Text
          style={[
            styles.microLabel,
            { color: palette.inkMuted, fontFamily: monoReg },
          ]}
        >
          TODAY
        </Text>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  tileFill: {
    flex: 1,
    padding: 10,
    borderRadius: RADIUS_ZERO,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  microLabel: {
    fontSize: TYPE_SCALE.monoSmall,
    letterSpacing: 1.1,
    fontVariant: ['tabular-nums'],
  },
  clockDigits: {
    letterSpacing: -1.5,
    lineHeight: 46,
    fontVariant: ['tabular-nums'],
  },
  dateLabel: {
    fontSize: TYPE_SCALE.clockDate,
    letterSpacing: 1,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  statValue: {
    fontSize: TYPE_SCALE.monoStat,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    height: 12,
    width: '100%',
    borderRadius: RADIUS_ZERO,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: RADIUS_ZERO,
  },
  rationRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  rationCount: {
    fontSize: TYPE_SCALE.monoStat,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
});
