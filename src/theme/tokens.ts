import { Platform } from 'react-native';
import type { AccentId, PaletteId } from '../state/schema';

export interface PaletteTokens {
  id: PaletteId;
  name: string;
  canvas: string;
  surface: string;
  surfacePressed: string;
  ink: string;
  inkMuted: string;
  border: string;
  defaultBorderWidth: number;
  statusBarStyle: 'light' | 'dark';
}

export interface AccentTokens {
  id: AccentId;
  name: string;
  hex: string;
  onAccent: string;
}

export const PALETTES: Record<PaletteId, PaletteTokens> = {
  'concrete-dark': {
    id: 'concrete-dark',
    name: 'CONCRETE DARK',
    canvas: '#121212',
    surface: '#1A1A1A',
    surfacePressed: '#252525',
    ink: '#EAE8E3',
    inkMuted: '#8C8A84',
    border: '#2E2E2E',
    defaultBorderWidth: 1,
    statusBarStyle: 'light',
  },
  'bauhaus-paper': {
    id: 'bauhaus-paper',
    name: 'BAUHAUS PAPER',
    canvas: '#F2EFE9',
    surface: '#EAE6DD',
    surfacePressed: '#DDD8CC',
    ink: '#141414',
    inkMuted: '#5C5A54',
    border: '#141414',
    defaultBorderWidth: 1.5,
    statusBarStyle: 'dark',
  },
};

export const ACCENTS: Record<AccentId, AccentTokens> = {
  'bauhaus-red': {
    id: 'bauhaus-red',
    name: 'BAUHAUS RED',
    hex: '#D9381E',
    onAccent: '#F2EFE9',
  },
  'signal-yellow': {
    id: 'signal-yellow',
    name: 'SIGNAL YELLOW',
    hex: '#E6B800',
    onAccent: '#141414',
  },
  'cobalt-blue': {
    id: 'cobalt-blue',
    name: 'COBALT BLUE',
    hex: '#1A4B8C',
    onAccent: '#F2EFE9',
  },
};

export const RADIUS_ZERO = 0;

export const FONTS = {
  displayBold: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
  monoSemiBold: 'IBMPlexMono_600SemiBold',
  monoRegular: 'IBMPlexMono_400Regular',
  fallbackDisplay: Platform.select({
    android: 'sans-serif-medium',
    ios: 'Helvetica Neue',
    default: 'sans-serif',
  }),
  fallbackMono: Platform.select({
    android: 'monospace',
    ios: 'Menlo',
    default: 'monospace',
  }),
} as const;

export const TYPE_SCALE = {
  clockHero: 44,
  clockDate: 12,
  groupIndex: 11,
  tileLabelLarge: 18,
  tileLabelMedium: 15,
  tileLabelCompact: 13,
  monoStat: 22,
  monoSmall: 11,
  drawerRow: 17,
  pauseHeadline: 30,
} as const;

export function resolveBorderWidth(
  palette: PaletteTokens,
  configuredDp: 1 | 2,
): number {
  if (palette.id === 'bauhaus-paper' && configuredDp === 1) {
    return 1.5;
  }
  return configuredDp;
}
