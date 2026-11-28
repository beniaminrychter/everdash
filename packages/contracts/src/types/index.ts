export {
  DEFAULT_LIGHT_SWATCHES,
  MAX_SAVED_LIGHT_SWATCHES,
  normalizeSavedLightSwatches,
  sameSavedLightSwatch,
} from './lightSwatches';
export type { SavedLightSwatch } from './lightSwatches';

export interface Device {
  id: string;
  name: string;
  room: string;
  type: 'light' | 'outlet' | 'toggle';
  icon: string;
  on: boolean;
  brightness: number;
  lastBrightness: number;
  color: string;
  colorCapable: boolean;
  colorTempCapable?: boolean;
  colorTempKelvin?: number;
  minColorTempKelvin?: number;
  maxColorTempKelvin?: number;
  colorMode?: 'color' | 'color_temp';
  availability?: 'loading' | 'available' | 'unavailable' | 'missing' | 'error';
  dimmable?: boolean;
  pending?: boolean;
}
