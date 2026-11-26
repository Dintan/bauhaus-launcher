export type PaletteId = 'concrete-dark' | 'bauhaus-paper';
export type AccentId = 'bauhaus-red' | 'signal-yellow' | 'cobalt-blue';
export type TileSpan = '1x1' | '2x1' | '2x2';
export type SuperTileType = 'clock' | 'battery' | 'ration-counter';

export interface AppTile {
  kind: 'app';
  id: string;
  packageName: string;
  labelOverride?: string;
  span: TileSpan;
}

export interface SuperTile {
  kind: 'supertile';
  id: string;
  type: SuperTileType;
  span: TileSpan;
}

export type GridTile = AppTile | SuperTile;

export interface TileGroup {
  id: string;
  indexLabel: string; // e.g., "01 / CORE"
  tiles: GridTile[];
}

export interface LauncherConfig {
  version: 1;
  palette: PaletteId;
  accent: AccentId;
  borderWidthDp: 1 | 2;
  clock24h: boolean;
  pauseDurationMs: number;
  autoLaunchSingleMatch?: boolean;
  groups: TileGroup[];
  hiddenPackages: string[];
  rationedPackages: string[];
  customAliases: Record<string, string>;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[] };

const VALID_PALETTES = new Set<PaletteId>(['concrete-dark', 'bauhaus-paper']);
const VALID_ACCENTS = new Set<AccentId>([
  'bauhaus-red',
  'signal-yellow',
  'cobalt-blue',
]);
const VALID_SPANS = new Set<TileSpan>(['1x1', '2x1', '2x2']);
const VALID_SUPERTILES = new Set<SuperTileType>([
  'clock',
  'battery',
  'ration-counter',
]);

export const DEFAULT_LAUNCHER_CONFIG: LauncherConfig = {
  version: 1,
  palette: 'concrete-dark',
  accent: 'bauhaus-red',
  borderWidthDp: 1,
  clock24h: true,
  pauseDurationMs: 3500,
  autoLaunchSingleMatch: false,
  groups: [
    {
      id: 'grp-telemetry',
      indexLabel: '00 / TELEMETRY',
      tiles: [
        { id: 'st-clock', kind: 'supertile', type: 'clock', span: '2x2' },
        { id: 'st-battery', kind: 'supertile', type: 'battery', span: '2x1' },
        {
          id: 'st-ration',
          kind: 'supertile',
          type: 'ration-counter',
          span: '2x1',
        },
      ],
    },
    {
      id: 'grp-daily',
      indexLabel: '01 / DAILY',
      tiles: [
        {
          id: 'app-phone',
          kind: 'app',
          packageName: 'com.google.android.dialer',
          labelOverride: 'PHONE',
          span: '2x1',
        },
        {
          id: 'app-whatsapp',
          kind: 'app',
          packageName: 'com.whatsapp',
          labelOverride: 'WHATSAPP',
          span: '2x1',
        },
        {
          id: 'app-maps',
          kind: 'app',
          packageName: 'com.google.android.apps.maps',
          labelOverride: 'MAPS',
          span: '2x1',
        },
        {
          id: 'app-messages',
          kind: 'app',
          packageName: 'com.google.android.apps.messaging',
          labelOverride: 'SMS',
          span: '1x1',
        },
        {
          id: 'app-camera',
          kind: 'app',
          packageName: 'com.android.camera2',
          labelOverride: 'CAM',
          span: '1x1',
        },
      ],
    },
    {
      id: 'grp-bank-work',
      indexLabel: '02 / BANK & WORK',
      tiles: [
        {
          id: 'app-bbva',
          kind: 'app',
          packageName: 'com.bbva.bbvacontigo',
          labelOverride: 'BBVA MX',
          span: '2x1',
        },
        {
          id: 'app-gmail',
          kind: 'app',
          packageName: 'com.google.android.gm',
          labelOverride: 'MAIL',
          span: '1x1',
        },
        {
          id: 'app-calendar',
          kind: 'app',
          packageName: 'com.google.android.calendar',
          labelOverride: 'CAL',
          span: '1x1',
        },
      ],
    },
  ],
  hiddenPackages: [],
  rationedPackages: [
    'com.instagram.android',
    'com.twitter.android',
    'com.reddit.frontpage',
    'com.google.android.youtube',
  ],
  customAliases: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateLauncherConfig(
  input: unknown,
): ValidationResult<LauncherConfig> {
  const errors: string[] = [];

  if (!isRecord(input)) {
    return { ok: false, errors: ['Config root must be a JSON object.'] };
  }

  if (input.version !== 1) {
    errors.push('Config "version" must be 1.');
  }

  if (
    typeof input.palette !== 'string' ||
    !VALID_PALETTES.has(input.palette as PaletteId)
  ) {
    errors.push(
      'Config "palette" must be "concrete-dark" or "bauhaus-paper".',
    );
  }

  if (
    typeof input.accent !== 'string' ||
    !VALID_ACCENTS.has(input.accent as AccentId)
  ) {
    errors.push(
      'Config "accent" must be "bauhaus-red", "signal-yellow", or "cobalt-blue".',
    );
  }

  if (input.borderWidthDp !== 1 && input.borderWidthDp !== 2) {
    errors.push('Config "borderWidthDp" must be 1 or 2.');
  }

  if (typeof input.clock24h !== 'boolean') {
    errors.push('Config "clock24h" must be a boolean.');
  }

  if (
    typeof input.pauseDurationMs !== 'number' ||
    !Number.isFinite(input.pauseDurationMs) ||
    input.pauseDurationMs < 1000 ||
    input.pauseDurationMs > 15000
  ) {
    errors.push(
      'Config "pauseDurationMs" must be a number between 1000 and 15000.',
    );
  }

  if (
    input.autoLaunchSingleMatch !== undefined &&
    typeof input.autoLaunchSingleMatch !== 'boolean'
  ) {
    errors.push('Config "autoLaunchSingleMatch" must be a boolean if set.');
  }

  const parsedGroups: TileGroup[] = [];
  if (!Array.isArray(input.groups)) {
    errors.push('Config "groups" must be an array.');
  } else {
    input.groups.forEach((rawGroup, gIdx) => {
      if (!isRecord(rawGroup)) {
        errors.push(`groups[${gIdx}] must be an object.`);
        return;
      }
      if (!isNonEmptyString(rawGroup.id)) {
        errors.push(`groups[${gIdx}].id must be a non-empty string.`);
      }
      if (!isNonEmptyString(rawGroup.indexLabel)) {
        errors.push(`groups[${gIdx}].indexLabel must be a non-empty string.`);
      }
      if (!Array.isArray(rawGroup.tiles)) {
        errors.push(`groups[${gIdx}].tiles must be an array.`);
        return;
      }

      const parsedTiles: GridTile[] = [];
      rawGroup.tiles.forEach((rawTile, tIdx) => {
        const prefix = `groups[${gIdx}].tiles[${tIdx}]`;
        if (!isRecord(rawTile)) {
          errors.push(`${prefix} must be an object.`);
          return;
        }
        if (!isNonEmptyString(rawTile.id)) {
          errors.push(`${prefix}.id must be a non-empty string.`);
        }
        if (
          typeof rawTile.span !== 'string' ||
          !VALID_SPANS.has(rawTile.span as TileSpan)
        ) {
          errors.push(`${prefix}.span must be "1x1", "2x1", or "2x2".`);
        }

        if (rawTile.kind === 'app') {
          if (!isNonEmptyString(rawTile.packageName)) {
            errors.push(`${prefix}.packageName must be a non-empty string.`);
          }
          if (
            rawTile.labelOverride !== undefined &&
            typeof rawTile.labelOverride !== 'string'
          ) {
            errors.push(`${prefix}.labelOverride must be a string if present.`);
          }
          parsedTiles.push({
            kind: 'app',
            id: String(rawTile.id ?? ''),
            packageName: String(rawTile.packageName ?? ''),
            labelOverride:
              typeof rawTile.labelOverride === 'string' &&
              rawTile.labelOverride.trim().length > 0
                ? rawTile.labelOverride.trim()
                : undefined,
            span: rawTile.span as TileSpan,
          });
        } else if (rawTile.kind === 'supertile') {
          if (
            typeof rawTile.type !== 'string' ||
            !VALID_SUPERTILES.has(rawTile.type as SuperTileType)
          ) {
            errors.push(
              `${prefix}.type must be "clock", "battery", or "ration-counter".`,
            );
          }
          parsedTiles.push({
            kind: 'supertile',
            id: String(rawTile.id ?? ''),
            type: rawTile.type as SuperTileType,
            span: rawTile.span as TileSpan,
          });
        } else {
          errors.push(`${prefix}.kind must be "app" or "supertile".`);
        }
      });

      parsedGroups.push({
        id: String(rawGroup.id ?? ''),
        indexLabel: String(rawGroup.indexLabel ?? '').trim(),
        tiles: parsedTiles,
      });
    });
  }

  const parseStringArray = (field: string, value: unknown): string[] => {
    if (!Array.isArray(value)) {
      errors.push(`Config "${field}" must be an array of strings.`);
      return [];
    }
    const out: string[] = [];
    const seen = new Set<string>();
    value.forEach((item, idx) => {
      if (!isNonEmptyString(item)) {
        errors.push(`Config "${field}[${idx}]" must be a non-empty string.`);
        return;
      }
      if (!seen.has(item)) {
        seen.add(item);
        out.push(item);
      }
    });
    return out;
  };

  const hiddenPackages = parseStringArray(
    'hiddenPackages',
    input.hiddenPackages,
  );
  const rationedPackages = parseStringArray(
    'rationedPackages',
    input.rationedPackages,
  );

  const customAliases: Record<string, string> = {};
  if (!isRecord(input.customAliases)) {
    errors.push('Config "customAliases" must be an object map.');
  } else {
    for (const [pkg, alias] of Object.entries(input.customAliases)) {
      if (!isNonEmptyString(pkg) || !isNonEmptyString(alias)) {
        errors.push(
          `Config "customAliases[${pkg}]" must map non-empty strings.`,
        );
      } else {
        customAliases[pkg] = alias.trim();
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      version: 1,
      palette: input.palette as PaletteId,
      accent: input.accent as AccentId,
      borderWidthDp: input.borderWidthDp as 1 | 2,
      clock24h: input.clock24h as boolean,
      pauseDurationMs: Math.round(input.pauseDurationMs as number),
      autoLaunchSingleMatch: Boolean(input.autoLaunchSingleMatch),
      groups: parsedGroups,
      hiddenPackages,
      rationedPackages,
      customAliases,
    },
  };
}
