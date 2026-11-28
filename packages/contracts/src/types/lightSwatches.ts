export interface SavedLightSwatch {
  kind: 'color' | 'color_temp';
  color: string;
  kelvin?: number;
}

export const MAX_SAVED_LIGHT_SWATCHES = 12;

export const DEFAULT_LIGHT_SWATCHES: readonly SavedLightSwatch[] = [
  { color: '#ffb33f', kind: 'color' },
  { color: '#f4e9cf', kind: 'color' },
  { color: '#ff7c79', kind: 'color' },
  { color: '#a17af5', kind: 'color' },
  { color: '#5aaff5', kind: 'color' },
  { color: '#62dcb1', kind: 'color' },
];

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function sameSavedLightSwatch(
  first: Readonly<SavedLightSwatch>,
  second: Readonly<SavedLightSwatch>,
): boolean {
  if (first.kind !== second.kind) {
    return false;
  }

  if (first.kind === 'color_temp') {
    return (
      first.kelvin !== undefined &&
      second.kelvin !== undefined &&
      Math.abs(first.kelvin - second.kelvin) <= 50
    );
  }

  return first.color.toLowerCase() === second.color.toLowerCase();
}

/**
 * Validates and normalizes a list of saved light swatches.
 * Returns `null` when the payload is malformed so the server can reject invalid input.
 */
export function normalizeSavedLightSwatches(input: unknown): SavedLightSwatch[] | null {
  if (!Array.isArray(input) || input.length > MAX_SAVED_LIGHT_SWATCHES) {
    return null;
  }

  const normalized: SavedLightSwatch[] = [];

  for (const item of input) {
    if (!isRecord(item)) {
      return null;
    }

    if (item.kind !== 'color' && item.kind !== 'color_temp') {
      return null;
    }

    if (typeof item.color !== 'string' || !HEX_COLOR.test(item.color)) {
      return null;
    }

    const color = item.color.toLowerCase();
    let entry: SavedLightSwatch;

    if (item.kind === 'color_temp') {
      if (
        typeof item.kelvin !== 'number' ||
        !Number.isFinite(item.kelvin) ||
        item.kelvin < 1000 ||
        item.kelvin > 20000
      ) {
        return null;
      }

      entry = {
        color,
        kelvin: Math.round(item.kelvin),
        kind: 'color_temp',
      };
    } else {
      if (item.kelvin !== undefined) {
        return null;
      }

      entry = {
        color,
        kind: 'color',
      };
    }

    if (!normalized.some((existing) => sameSavedLightSwatch(existing, entry))) {
      normalized.push(entry);
    }
  }

  return normalized;
}
