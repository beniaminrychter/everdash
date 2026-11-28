import {
  DEFAULT_LIGHT_SWATCHES,
  MAX_SAVED_LIGHT_SWATCHES,
  normalizeSavedLightSwatches,
  sameSavedLightSwatch,
} from '@everdash/contracts/types/lightSwatches';
import type { SavedLightSwatch } from '@everdash/contracts/types/lightSwatches';
import { kelvinToHex, normalizeHex } from './colorPicker';

export interface ColorSwatch {
  kind: 'color';
  name: string;
  color: string;
}

export interface TemperatureSwatch {
  kind: 'color_temp';
  name: string;
  kelvin: number;
  color: string;
}

export type LightSwatch = ColorSwatch | TemperatureSwatch;
export type SavedSwatch = SavedLightSwatch;

export const QUICK_COLOR_SWATCHES: readonly ColorSwatch[] = [
  { color: '#ffb33f', kind: 'color', name: 'Warm white' },
  { color: '#f4e9cf', kind: 'color', name: 'Soft white' },
  { color: '#ff7c79', kind: 'color', name: 'Coral' },
  { color: '#a17af5', kind: 'color', name: 'Lavender' },
  { color: '#5aaff5', kind: 'color', name: 'Ocean' },
  { color: '#62dcb1', kind: 'color', name: 'Mint' },
];

export const QUICK_TEMPERATURE_SWATCHES: readonly TemperatureSwatch[] = [
  { color: kelvinToHex(2000), kelvin: 2000, kind: 'color_temp', name: 'Candlelight' },
  { color: kelvinToHex(2700), kelvin: 2700, kind: 'color_temp', name: 'Warm white' },
  { color: kelvinToHex(3400), kelvin: 3400, kind: 'color_temp', name: 'Soft white' },
  { color: kelvinToHex(4200), kelvin: 4200, kind: 'color_temp', name: 'Neutral white' },
  { color: kelvinToHex(5200), kelvin: 5200, kind: 'color_temp', name: 'Daylight' },
  { color: kelvinToHex(6500), kelvin: 6500, kind: 'color_temp', name: 'Cool white' },
];

/** Curated 6x3 grid for the Swatch tab of the full color picker. */
export const PALETTE_COLOR_SWATCHES: readonly string[] = [
  '#ffb33f',
  '#ffd8a8',
  '#fff4e0',
  '#f4f8ff',
  '#dcebff',
  '#bfd8ff',
  '#ef3b23',
  '#ff6b35',
  '#ff9f1c',
  '#ffd60a',
  '#70e000',
  '#2ec4b6',
  '#ff4d8d',
  '#ff7c79',
  '#c77dff',
  '#7b61ff',
  '#3a86ff',
  '#00bbf9',
];

export const PALETTE_TEMPERATURE_KELVINS: readonly number[] = [
  2000, 2300, 2700, 3000, 3400, 3800, 4200, 4600, 5000, 5500, 6000, 6500,
];

export const SAVED_SWATCHES_KEY = 'everdash:light-swatches:v1';
export const MAX_SAVED_SWATCHES = MAX_SAVED_LIGHT_SWATCHES;

export function sameSavedSwatch(first: SavedSwatch, second: SavedSwatch): boolean {
  return sameSavedLightSwatch(first, second);
}

export function filterSwatchesForLight(
  swatches: readonly SavedSwatch[],
  colorCapable: boolean,
): SavedSwatch[] {
  return swatches.filter((item) => colorCapable || item.kind === 'color_temp');
}

export function defaultSavedSwatches(): SavedSwatch[] {
  return DEFAULT_LIGHT_SWATCHES.map((item) => ({ ...item }));
}

export function readSavedSwatches(
  storage: Pick<Storage, 'getItem'> | null | undefined,
): SavedSwatch[] {
  if (!storage) {
    return defaultSavedSwatches();
  }

  try {
    const raw = storage.getItem(SAVED_SWATCHES_KEY);

    if (!raw) {
      return defaultSavedSwatches();
    }

    const parsed: unknown = JSON.parse(raw);

    return normalizeSavedLightSwatches(parsed) ?? defaultSavedSwatches();
  } catch {
    return defaultSavedSwatches();
  }
}

export function writeSavedSwatches(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  swatches: readonly SavedSwatch[],
): boolean {
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(SAVED_SWATCHES_KEY, JSON.stringify(swatches.slice(0, MAX_SAVED_SWATCHES)));
    return true;
  } catch {
    return false;
  }
}

/**
 * Adds a favorite swatch at the front of the list so newly saved colors appear first.
 * Re-saving an existing color promotes it to the front without duplicating it.
 */
export function addSavedSwatch(
  existing: readonly SavedSwatch[],
  entry: SavedSwatch,
): SavedSwatch[] {
  const normalized: SavedSwatch =
    entry.kind === 'color_temp' && entry.kelvin !== undefined
      ? {
          color: kelvinToHex(entry.kelvin),
          kelvin: Math.round(entry.kelvin),
          kind: 'color_temp',
        }
      : {
          color: normalizeHex(entry.color),
          kind: 'color',
        };

  const withoutDuplicate = existing.filter((item) => !sameSavedLightSwatch(item, normalized));

  return [normalized, ...withoutDuplicate].slice(0, MAX_SAVED_SWATCHES);
}

export function removeSavedSwatch(
  existing: readonly SavedSwatch[],
  entry: SavedSwatch,
): SavedSwatch[] {
  return existing.filter((item) => !sameSavedLightSwatch(item, entry));
}
