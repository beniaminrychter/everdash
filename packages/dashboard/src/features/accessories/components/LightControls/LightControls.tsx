import { useI18n, translateText } from '@everdash/ui/i18n/index';
import type { Device } from '@everdash/contracts/types/index';
import type { IconName } from '@everdash/ui/ui/Icon/Icon';
import { kelvinToHex, normalizeHex } from '../../data/colorPicker';
import {
  QUICK_COLOR_SWATCHES,
  QUICK_TEMPERATURE_SWATCHES,
  filterSwatchesForLight,
} from '../../data/swatches';
import type { SavedSwatch } from '../../data/swatches';
import { BrightnessSlider } from '../BrightnessSlider/BrightnessSlider';
import styles from './LightControls.module.css';

interface LightControlsProps {
  device: Readonly<Device>;
  savedSwatches?: readonly SavedSwatch[];
  onToggle: () => void;
  onBrightness: (value: number) => void;
  onColor: (value: string) => void;
  onColorTemp?: (kelvin: number) => void;
  onOpenColorPicker?: () => void;
  disabled?: boolean;
}

const EMPTY_SWATCHES: readonly SavedSwatch[] = [];

export function LightControls({
  device,
  savedSwatches = EMPTY_SWATCHES,
  onToggle,
  onBrightness,
  onColor,
  onColorTemp,
  onOpenColorPicker,
  disabled = false,
}: LightControlsProps) {
  const { t } = useI18n();
  const dimmable = device.dimmable !== false;
  const brightness = device.on ? (dimmable ? device.brightness : 100) : 0;
  const unavailable =
    disabled || Boolean(device.availability && device.availability !== 'available');
  const supportsColorControls = device.colorCapable || Boolean(device.colorTempCapable);
  const currentHex = normalizeHex(device.color);
  const minKelvin = device.minColorTempKelvin ?? 2000;
  const maxKelvin = device.maxColorTempKelvin ?? 6500;

  const visibleSaved = filterSwatchesForLight(savedSwatches, device.colorCapable);
  const fallbackTempPresets =
    !device.colorCapable && visibleSaved.length === 0
      ? QUICK_TEMPERATURE_SWATCHES.filter(
          (swatch) => swatch.kelvin >= minKelvin - 150 && swatch.kelvin <= maxKelvin + 150,
        )
      : [];

  const matchesSwatch = device.colorCapable
    ? visibleSaved.some((swatch) => normalizeHex(swatch.color) === currentHex)
    : visibleSaved.some(
        (swatch) =>
          device.colorTempKelvin !== undefined &&
          swatch.kelvin !== undefined &&
          Math.abs(swatch.kelvin - device.colorTempKelvin) <= 150,
      ) ||
      fallbackTempPresets.some(
        (swatch) =>
          device.colorTempKelvin !== undefined &&
          Math.abs(swatch.kelvin - device.colorTempKelvin) <= 150,
      );

  const savedLabel = (swatch: SavedSwatch): string => {
    if (device.colorCapable) {
      const preset = QUICK_COLOR_SWATCHES.find(
        (item) => normalizeHex(item.color) === normalizeHex(swatch.color),
      );

      if (preset) {
        return translateText(preset.name, t);
      }
    } else if (swatch.kelvin !== undefined) {
      const preset = QUICK_TEMPERATURE_SWATCHES.find(
        (item) => Math.abs(item.kelvin - swatch.kelvin!) <= 150,
      );

      if (preset) {
        return translateText(preset.name, t);
      }
    }

    if (swatch.kind === 'color_temp' && swatch.kelvin !== undefined) {
      return `${swatch.kelvin} K`;
    }

    return swatch.color;
  };

  return (
    <>
      <output class={styles.level} id="brightness-value" for="brightness">
        {brightness > 0 ? `${brightness}%` : t('Off')}
      </output>
      <BrightnessSlider
        value={brightness}
        color={currentHex}
        icon={device.icon as IconName}
        label={t('Brightness')}
        powerLabel={t('{name} power', { name: device.name })}
        on={device.on}
        disabled={unavailable}
        // A light that cannot dim is on or off: dragging past the bottom edge only toggles it.
        onChange={dimmable ? onBrightness : (value) => value > 0 !== device.on && onToggle()}
        onToggle={onToggle}
      />
      {supportsColorControls && (
        <div class={styles.colors} data-testid="light-swatches">
          {visibleSaved.map((swatch, index) => {
            const selected =
              swatch.kind === 'color_temp' && swatch.kelvin !== undefined && !device.colorCapable
                ? device.colorTempKelvin !== undefined &&
                  Math.abs(device.colorTempKelvin - swatch.kelvin) <= 150
                : currentHex === normalizeHex(swatch.color);

            return (
              <button
                type="button"
                key={`saved-${swatch.kind}-${swatch.color}-${index}`}
                disabled={unavailable}
                class={styles.colorDot}
                style={{ '--swatch': swatch.color }}
                data-saved-swatch="true"
                aria-label={savedLabel(swatch)}
                aria-pressed={selected}
                onClick={() => {
                  if (
                    swatch.kind === 'color_temp' &&
                    swatch.kelvin !== undefined &&
                    device.colorTempCapable
                  ) {
                    onColorTemp?.(swatch.kelvin);
                  } else {
                    onColor(swatch.color);
                  }
                }}
              />
            );
          })}
          {fallbackTempPresets.map((swatch) => {
            const clamped = Math.max(minKelvin, Math.min(maxKelvin, swatch.kelvin));
            const color = kelvinToHex(clamped);
            const selected =
              device.colorTempKelvin !== undefined &&
              Math.abs(device.colorTempKelvin - clamped) <= 150;

            return (
              <button
                type="button"
                key={swatch.kelvin}
                disabled={unavailable}
                class={styles.colorDot}
                style={{ '--swatch': color }}
                aria-label={translateText(swatch.name, t)}
                aria-pressed={selected}
                onClick={() => onColorTemp?.(clamped)}
              />
            );
          })}
          {onOpenColorPicker && (
            <button
              type="button"
              id="custom-color"
              disabled={unavailable}
              class={`${styles.colorDot} ${styles.customDot}`}
              style={{ '--swatch': currentHex }}
              data-selected={!matchesSwatch}
              aria-label={t('Custom light color')}
              onClick={onOpenColorPicker}
            >
              <span class={styles.customCurrent} />
            </button>
          )}
        </div>
      )}
    </>
  );
}
