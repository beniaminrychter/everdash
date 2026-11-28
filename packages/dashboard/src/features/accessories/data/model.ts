import type { Device } from '@everdash/contracts/types/index';
import type { ServiceCommand } from '@everdash/contracts/home-assistant/contracts';
import type { IconName } from '@everdash/ui/ui/Icon/Icon';
import { defaultAccent } from '../../../shared/color/tint';
import { DEFAULT_MAX_KELVIN, DEFAULT_MIN_KELVIN, kelvinToHex } from './colorPicker';

export type CardConfig = {
  name: string;
  room: string;
  icon: IconName;
} & (
  | { type: 'light'; entityId: `light.${string}` }
  | { type: 'outlet'; entityId: `switch.${string}` }
  | { type: 'toggle'; entityId: `input_boolean.${string}` | `switch.${string}` }
);

export interface PageConfig {
  pollIntervalMs: number;
  cards: readonly CardConfig[];
}

export interface LiveDevice extends Device {
  availability: 'loading' | 'available' | 'unavailable' | 'missing' | 'error';
  dimmable: boolean;
  pending: boolean;
}

export interface DesiredState {
  on?: boolean;
  brightness?: number;
  color?: string;
  colorTempKelvin?: number;
}

const RGB_COLOR_MODES = new Set(['hs', 'xy', 'rgb', 'rgbw', 'rgbww']);

export function createDevice(card: CardConfig): LiveDevice {
  return {
    availability: 'loading',
    brightness: 0,
    color: card.type === 'light' ? '#ffb33f' : defaultAccent,
    colorCapable: false,
    colorTempCapable: false,
    dimmable: false,
    icon: card.icon,
    id: card.entityId,
    lastBrightness: 100,
    name: card.name,
    on: false,
    pending: false,
    room: card.room,
    type: card.type,
  };
}

/** Accent colour for an accessory tile: RGB lights keep their bulb colour; all others share the default accent. */
export function deviceAccent(device: Pick<Device, 'color' | 'colorCapable'>): string {
  return device.colorCapable ? device.color : defaultAccent;
}

/** Whether a light supports dimming, color, or color temperature and should open the detail modal. */
export function hasLightControls(
  device: Pick<Device, 'type' | 'dimmable' | 'colorCapable' | 'colorTempCapable'>,
): boolean {
  if (device.type !== 'light') {
    return false;
  }

  return device.dimmable !== false || device.colorCapable || Boolean(device.colorTempCapable);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function positiveFinite(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

function miredToKelvin(mireds: number | undefined): number | undefined {
  return mireds ? Math.round(1_000_000 / mireds) : undefined;
}

export function mapState(previous: LiveDevice, value: unknown): LiveDevice {
  if (
    !isRecord(value) ||
    value.entity_id !== previous.id ||
    typeof value.state !== 'string' ||
    !isRecord(value.attributes)
  ) {
    throw new Error('Invalid Home Assistant entity response.');
  }
  const { attributes } = value;
  const modes = Array.isArray(attributes.supported_color_modes)
    ? attributes.supported_color_modes
    : [];
  const legacyFeatures =
    typeof attributes.supported_features === 'number' ? attributes.supported_features : 0;
  const isLight = previous.type === 'light';
  const colorCapable =
    isLight &&
    (modes.length
      ? modes.some((mode) => RGB_COLOR_MODES.has(mode as string))
      : Boolean(legacyFeatures & 16));
  const colorTempCapable =
    isLight && (modes.length ? modes.includes('color_temp') : Boolean(legacyFeatures & 2));
  const brightness =
    typeof attributes.brightness === 'number' && Number.isFinite(attributes.brightness)
      ? Math.max(0, Math.min(100, Math.round((attributes.brightness / 255) * 100)))
      : previous.lastBrightness;
  const rgb = attributes.rgb_color;
  const validRgb =
    Array.isArray(rgb) &&
    rgb.length === 3 &&
    rgb.every(
      (channel) =>
        typeof channel === 'number' && Number.isFinite(channel) && channel >= 0 && channel <= 255,
    );
  const rawMinKelvin =
    positiveFinite(attributes.min_color_temp_kelvin) ??
    miredToKelvin(positiveFinite(attributes.max_mireds));
  const rawMaxKelvin =
    positiveFinite(attributes.max_color_temp_kelvin) ??
    miredToKelvin(positiveFinite(attributes.min_mireds));
  const minColorTempKelvin =
    rawMinKelvin !== undefined
      ? Math.round(rawMinKelvin)
      : colorTempCapable
        ? (previous.minColorTempKelvin ?? DEFAULT_MIN_KELVIN)
        : previous.minColorTempKelvin;
  const maxColorTempKelvin =
    rawMaxKelvin !== undefined
      ? Math.round(rawMaxKelvin)
      : colorTempCapable
        ? (previous.maxColorTempKelvin ?? DEFAULT_MAX_KELVIN)
        : previous.maxColorTempKelvin;
  const rawKelvin =
    positiveFinite(attributes.color_temp_kelvin) ??
    miredToKelvin(positiveFinite(attributes.color_temp));
  const colorTempKelvin =
    rawKelvin !== undefined ? Math.round(rawKelvin) : previous.colorTempKelvin;
  const activeMode =
    attributes.color_mode === 'color_temp'
      ? 'color_temp'
      : typeof attributes.color_mode === 'string' && RGB_COLOR_MODES.has(attributes.color_mode)
        ? 'color'
        : colorTempCapable && !colorCapable
          ? 'color_temp'
          : previous.colorMode;
  const nextColor = validRgb
    ? '#' +
      rgb
        .map((channel) =>
          Math.round(channel as number)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    : colorTempKelvin !== undefined && activeMode === 'color_temp'
      ? kelvinToHex(colorTempKelvin)
      : previous.color;

  return {
    ...previous,
    availability: value.state === 'on' || value.state === 'off' ? 'available' : 'unavailable',
    brightness: value.state === 'on' ? brightness : 0,
    color: nextColor,
    colorCapable,
    colorMode: activeMode,
    colorTempCapable,
    colorTempKelvin,
    dimmable:
      isLight &&
      (modes.length
        ? modes.some((mode) => mode !== 'onoff' && mode !== 'unknown')
        : Boolean(legacyFeatures & 1)),
    lastBrightness: brightness > 0 ? brightness : previous.lastBrightness,
    maxColorTempKelvin,
    minColorTempKelvin,
    on: value.state === 'on',
    pending: false,
  };
}

function commandDomain(card: CardConfig): ServiceCommand['domain'] {
  if (card.type === 'light') {
    return 'light';
  }

  if (card.type === 'toggle' && card.entityId.startsWith('input_boolean.')) {
    return 'input_boolean';
  }

  return 'switch';
}

export function createCommand(card: CardConfig, desired: DesiredState): ServiceCommand {
  if (
    card.type !== 'light' &&
    (desired.brightness !== undefined ||
      desired.color !== undefined ||
      desired.colorTempKelvin !== undefined)
  ) {
    throw new Error('Only a light supports brightness and color.');
  }
  if (desired.brightness !== undefined && !Number.isFinite(desired.brightness)) {
    throw new Error('Invalid brightness.');
  }
  if (desired.color !== undefined && !/^#[0-9a-f]{6}$/i.test(desired.color)) {
    throw new Error('Invalid color.');
  }
  if (
    desired.colorTempKelvin !== undefined &&
    (!Number.isFinite(desired.colorTempKelvin) ||
      desired.colorTempKelvin < 1000 ||
      desired.colorTempKelvin > 20000)
  ) {
    throw new Error('Invalid color temperature.');
  }
  if (desired.color !== undefined && desired.colorTempKelvin !== undefined) {
    throw new Error('Cannot set both color and color temperature.');
  }
  const off = desired.on === false || desired.brightness === 0;
  const data: ServiceCommand['data'] = { entity_id: card.entityId };
  if (!off && desired.brightness !== undefined) {
    data.brightness_pct = Math.max(1, Math.min(100, Math.round(desired.brightness)));
  }
  if (!off && desired.color) {
    data.rgb_color = [1, 3, 5].map((start) => parseInt(desired.color!.slice(start, start + 2), 16));
  }
  if (!off && desired.colorTempKelvin !== undefined) {
    data.color_temp_kelvin = Math.round(desired.colorTempKelvin);
  }
  return {
    data,
    domain: commandDomain(card),
    service: off ? 'turn_off' : 'turn_on',
  };
}
