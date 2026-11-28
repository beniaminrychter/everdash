export const DEFAULT_MIN_KELVIN = 2000;
export const DEFAULT_MAX_KELVIN = 6500;
export const DEFAULT_KELVIN = 3200;

/** Normalized radius (in pad-height units) at which the radial spectrum reaches full saturation. */
const SATURATION_RADIUS = 0.42;
/** Hue angle offset so Blue sits at top, Yellow at bottom, Green at right, Red at bottom-left. */
const HUE_OFFSET_DEG = 150;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Hsv {
  /** Hue in [0, 360). */
  h: number;
  /** Saturation in [0, 1]. */
  s: number;
  /** Value in [0, 1]. */
  v: number;
}

export interface Point {
  /** Horizontal position in [0, 1]. */
  nx: number;
  /** Vertical position in [0, 1]. */
  ny: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizeHex(value: string, fallback = '#ffb33f'): string {
  return HEX_COLOR.test(value) ? value.toLowerCase() : fallback;
}

export function hexToRgb(hex: string): Rgb {
  const safe = normalizeHex(hex);

  return {
    b: Number.parseInt(safe.slice(5, 7), 16),
    g: Number.parseInt(safe.slice(3, 5), 16),
    r: Number.parseInt(safe.slice(1, 3), 16),
  };
}

function toHexChannel(value: number): string {
  return clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0');
}

export function rgbToHex({ r, g, b }: Rgb): string {
  return `#${toHexChannel(r)}${toHexChannel(g)}${toHexChannel(b)}`;
}

export function hsvToRgb(h: number, s: number, v = 1): Rgb {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 1);
  const val = clamp(v, 0, 1);
  const chroma = val * sat;
  const sector = hue / 60;
  const second = chroma * (1 - Math.abs((sector % 2) - 1));
  const match = val - chroma;

  let r = 0;
  let g = 0;
  let b = 0;

  if (sector < 1) {
    r = chroma;
    g = second;
  } else if (sector < 2) {
    r = second;
    g = chroma;
  } else if (sector < 3) {
    g = chroma;
    b = second;
  } else if (sector < 4) {
    g = second;
    b = chroma;
  } else if (sector < 5) {
    r = second;
    b = chroma;
  } else {
    r = chroma;
    b = second;
  }

  return {
    b: Math.round((b + match) * 255),
    g: Math.round((g + match) * 255),
    r: Math.round((r + match) * 255),
  };
}

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;

  if (delta > 0) {
    if (max === rn) {
      h = 60 * (((gn - bn) / delta) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / delta + 2);
    } else {
      h = 60 * ((rn - gn) / delta + 4);
    }
  }

  if (h < 0) {
    h += 360;
  }

  return {
    h,
    s: max === 0 ? 0 : delta / max,
    v: max,
  };
}

/**
 * Maps a normalized point on the rectangular radial spectrum pad to an RGB color.
 * White sits at the center; saturation grows radially and hue wraps around the perimeter.
 */
export function spectrumPointToRgb(nx: number, ny: number, aspect = 2): Rgb {
  const safeAspect = aspect > 0 ? aspect : 2;
  const ux = (clamp(nx, 0, 1) - 0.5) * safeAspect;
  const uy = clamp(ny, 0, 1) - 0.5;
  const distance = Math.hypot(ux, uy);
  const angleDeg = (Math.atan2(uy, ux) * 180) / Math.PI;
  const hue = (((HUE_OFFSET_DEG - angleDeg) % 360) + 360) % 360;
  const saturation = clamp(distance / SATURATION_RADIUS, 0, 1);

  return hsvToRgb(hue, saturation, 1);
}

export function spectrumPointToHex(nx: number, ny: number, aspect = 2): string {
  return rgbToHex(spectrumPointToRgb(nx, ny, aspect));
}

export function hexToSpectrumPoint(hex: string, aspect = 2): Point {
  const safeAspect = aspect > 0 ? aspect : 2;
  const { h, s } = rgbToHsv(hexToRgb(hex));
  const angleRad = ((HUE_OFFSET_DEG - h) * Math.PI) / 180;
  const distance = clamp(s, 0, 1) * SATURATION_RADIUS;

  return {
    nx: clamp(0.5 + (Math.cos(angleRad) * distance) / safeAspect, 0.04, 0.96),
    ny: clamp(0.5 + Math.sin(angleRad) * distance, 0.06, 0.94),
  };
}

/**
 * Approximates a display RGB color for a correlated color temperature in Kelvin.
 * Based on Tanner Helland's blackbody curve, clamped to readable warm-to-cool whites.
 */
export function kelvinToRgb(kelvin: number): Rgb {
  const temp = clamp(kelvin, 1500, 12000) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * (temp - 60) ** -0.1332047592;
    g = 288.1221695283 * (temp - 60) ** -0.0755148492;
    b = 255;
  }

  return {
    b: clamp(Math.round(b), 0, 255),
    g: clamp(Math.round(g), 0, 255),
    r: clamp(Math.round(r), 0, 255),
  };
}

export function kelvinToHex(kelvin: number): string {
  return rgbToHex(kelvinToRgb(kelvin));
}

export function temperaturePositionToKelvin(
  nx: number,
  minKelvin = DEFAULT_MIN_KELVIN,
  maxKelvin = DEFAULT_MAX_KELVIN,
): number {
  const low = Math.min(minKelvin, maxKelvin);
  const high = Math.max(minKelvin, maxKelvin);

  return Math.round(low + clamp(nx, 0, 1) * (high - low));
}

export function kelvinToTemperaturePosition(
  kelvin: number,
  minKelvin = DEFAULT_MIN_KELVIN,
  maxKelvin = DEFAULT_MAX_KELVIN,
): number {
  const low = Math.min(minKelvin, maxKelvin);
  const high = Math.max(minKelvin, maxKelvin);

  if (high === low) {
    return 0.5;
  }

  return clamp((kelvin - low) / (high - low), 0, 1);
}

export function temperatureGradient(
  minKelvin = DEFAULT_MIN_KELVIN,
  maxKelvin = DEFAULT_MAX_KELVIN,
): string {
  const stops: string[] = [];
  const steps = 6;

  for (let index = 0; index <= steps; index++) {
    const ratio = index / steps;
    const kelvin = temperaturePositionToKelvin(ratio, minKelvin, maxKelvin);
    stops.push(`${kelvinToHex(kelvin)} ${Math.round(ratio * 100)}%`);
  }

  return `linear-gradient(to right, ${stops.join(', ')})`;
}
