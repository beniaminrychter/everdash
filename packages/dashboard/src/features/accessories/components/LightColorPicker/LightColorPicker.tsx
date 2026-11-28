import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useI18n } from '@everdash/ui/i18n/index';
import type { Device } from '@everdash/contracts/types/index';
import { Icon } from '@everdash/ui/ui/Icon/Icon';
import {
  DEFAULT_KELVIN,
  DEFAULT_MAX_KELVIN,
  DEFAULT_MIN_KELVIN,
  hexToRgb,
  hexToSpectrumPoint,
  kelvinToHex,
  kelvinToTemperaturePosition,
  normalizeHex,
  rgbToHsv,
  spectrumPointToHex,
  spectrumPointToRgb,
  temperatureGradient,
  temperaturePositionToKelvin,
} from '../../data/colorPicker';
import {
  PALETTE_COLOR_SWATCHES,
  PALETTE_TEMPERATURE_KELVINS,
  filterSwatchesForLight,
  sameSavedSwatch,
} from '../../data/swatches';
import type { SavedSwatch } from '../../data/swatches';
import styles from './LightColorPicker.module.css';

type PickerTab = 'color' | 'temperature' | 'swatch';

interface LightColorPickerProps {
  device: Readonly<Device>;
  savedSwatches: readonly SavedSwatch[];
  disabled?: boolean;
  onColor: (hex: string) => void;
  onColorTemp: (kelvin: number) => void;
  onBrightness: (value: number) => void;
  onAddSwatch: (swatch: SavedSwatch) => void;
  onRemoveSwatch?: (swatch: SavedSwatch) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

const CANVAS_WIDTH = 280;
const CANVAS_HEIGHT = 140;
const KEY_STEP = 1;
const PAGE_STEP = 10;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function LightColorPicker({
  device,
  savedSwatches,
  disabled = false,
  onColor,
  onColorTemp,
  onBrightness,
  onAddSwatch,
  onRemoveSwatch,
  onCancel,
  onConfirm,
}: LightColorPickerProps) {
  const { t } = useI18n();
  const minKelvin = device.minColorTempKelvin ?? DEFAULT_MIN_KELVIN;
  const maxKelvin = device.maxColorTempKelvin ?? DEFAULT_MAX_KELVIN;
  const dimmable = device.dimmable !== false;
  const unavailable =
    disabled || Boolean(device.availability && device.availability !== 'available');

  const initialTab: PickerTab =
    !device.colorCapable && device.colorTempCapable
      ? 'temperature'
      : device.colorMode === 'color_temp'
        ? 'temperature'
        : 'color';

  const [tab, setTab] = useState<PickerTab>(initialTab);
  const [kelvin, setKelvin] = useState<number>(() =>
    clamp(device.colorTempKelvin ?? DEFAULT_KELVIN, minKelvin, maxKelvin),
  );
  const [thumbPoint, setThumbPoint] = useState(() =>
    hexToSpectrumPoint(device.color, CANVAS_WIDTH / CANVAS_HEIGHT),
  );
  const draggingSpectrum = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spectrumRef = useRef<HTMLDivElement>(null);
  const tempRef = useRef<HTMLDivElement>(null);
  const brightnessRef = useRef<HTMLDivElement>(null);
  const cleanupDragRef = useRef<(() => void) | null>(null);

  const onColorRef = useRef(onColor);
  const onColorTempRef = useRef(onColorTemp);
  const onBrightnessRef = useRef(onBrightness);

  useEffect(() => {
    onColorRef.current = onColor;
    onColorTempRef.current = onColorTemp;
    onBrightnessRef.current = onBrightness;
  }, [onColor, onColorTemp, onBrightness]);

  useEffect(
    () => () => {
      cleanupDragRef.current?.();
    },
    [],
  );

  // Keep thumb synced when the color changes outside a direct drag (e.g. swatch tap).
  useEffect(() => {
    if (!draggingSpectrum.current) {
      setThumbPoint(hexToSpectrumPoint(device.color, CANVAS_WIDTH / CANVAS_HEIGHT));
    }
  }, [device.color]);

  useEffect(() => {
    if (device.colorTempKelvin !== undefined) {
      setKelvin(clamp(device.colorTempKelvin, minKelvin, maxKelvin));
    }
  }, [device.colorTempKelvin, minKelvin, maxKelvin]);

  // Draw the radial-in-rectangle color spectrum onto the canvas whenever the Color tab is visible.
  useEffect(() => {
    if (tab !== 'color') {
      return;
    }

    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const context = canvas.getContext('2d');

    if (!context) {
      return;
    }

    const image = context.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
    const { data } = image;
    const aspect = CANVAS_WIDTH / CANVAS_HEIGHT;

    for (let y = 0; y < CANVAS_HEIGHT; y++) {
      const ny = y / (CANVAS_HEIGHT - 1);

      for (let x = 0; x < CANVAS_WIDTH; x++) {
        const nx = x / (CANVAS_WIDTH - 1);
        const rgb = spectrumPointToRgb(nx, ny, aspect);
        const offset = (y * CANVAS_WIDTH + x) * 4;
        data[offset] = rgb.r;
        data[offset + 1] = rgb.g;
        data[offset + 2] = rgb.b;
        data[offset + 3] = 255;
      }
    }

    context.putImageData(image, 0, 0);
  }, [tab]);

  const brightness = device.on ? (dimmable ? device.brightness : 100) : 0;
  const activeMode: 'color' | 'color_temp' =
    !device.colorCapable && device.colorTempCapable
      ? 'color_temp'
      : device.colorMode === 'color_temp' || tab === 'temperature'
        ? device.colorTempCapable && device.colorMode === 'color_temp'
          ? 'color_temp'
          : 'color'
        : 'color';

  const activeColor =
    activeMode === 'color_temp' ? kelvinToHex(kelvin) : normalizeHex(device.color);

  const currentSwatch: SavedSwatch =
    device.colorTempCapable && (device.colorMode === 'color_temp' || tab === 'temperature')
      ? { color: kelvinToHex(kelvin), kelvin, kind: 'color_temp' }
      : { color: normalizeHex(device.color), kind: 'color' };

  const tempGradient = useMemo(
    () => temperatureGradient(minKelvin, maxKelvin),
    [minKelvin, maxKelvin],
  );

  const tempSwatches = useMemo(
    () =>
      PALETTE_TEMPERATURE_KELVINS.filter(
        (value) => value >= minKelvin - 150 && value <= maxKelvin + 150,
      ).map((value) => clamp(value, minKelvin, maxKelvin)),
    [minKelvin, maxKelvin],
  );

  const applyTemperature = (nextKelvin: number) => {
    const clamped = clamp(Math.round(nextKelvin), minKelvin, maxKelvin);
    setKelvin(clamped);

    if (device.colorTempCapable) {
      onColorTempRef.current(clamped);
    } else if (device.colorCapable) {
      onColorRef.current(kelvinToHex(clamped));
    }
  };

  const startMouseDrag = (
    onMove: (clientX: number, clientY: number) => void,
    onEnd?: () => void,
  ) => {
    cleanupDragRef.current?.();

    const handleMove = (event: MouseEvent) => {
      onMove(event.clientX, event.clientY);
    };

    const stop = () => {
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', stop);
      cleanupDragRef.current = null;
      onEnd?.();
    };

    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', stop);
    cleanupDragRef.current = stop;
  };

  const pickSpectrumAt = (clientX: number, clientY: number) => {
    const rect = spectrumRef.current?.getBoundingClientRect();

    if (!rect || rect.width === 0 || rect.height === 0) {
      return;
    }

    const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((clientY - rect.top) / rect.height, 0, 1);
    const hex = spectrumPointToHex(nx, ny, CANVAS_WIDTH / CANVAS_HEIGHT);
    setThumbPoint({ nx, ny });
    onColorRef.current(hex);
  };

  const handleSpectrumMouseDown = (event: MouseEvent) => {
    if (unavailable || event.button !== 0) {
      return;
    }

    event.preventDefault();
    spectrumRef.current?.focus();
    draggingSpectrum.current = true;
    pickSpectrumAt(event.clientX, event.clientY);
    startMouseDrag(pickSpectrumAt, () => {
      draggingSpectrum.current = false;
    });
  };

  const handleSpectrumTouch = (event: TouchEvent) => {
    const touch = event.touches[0];

    if (unavailable || !touch) {
      return;
    }

    event.preventDefault();
    draggingSpectrum.current = true;
    pickSpectrumAt(touch.clientX, touch.clientY);
  };

  const handleSpectrumTouchEnd = (event: TouchEvent) => {
    event.preventDefault();
    draggingSpectrum.current = false;
  };

  const handleSpectrumKeyDown = (event: KeyboardEvent) => {
    if (unavailable) {
      return;
    }

    const step = event.shiftKey ? 0.1 : 0.04;
    let { nx, ny } = thumbPoint;

    if (event.key === 'ArrowLeft') {
      nx = clamp(nx - step, 0, 1);
    } else if (event.key === 'ArrowRight') {
      nx = clamp(nx + step, 0, 1);
    } else if (event.key === 'ArrowUp') {
      ny = clamp(ny - step, 0, 1);
    } else if (event.key === 'ArrowDown') {
      ny = clamp(ny + step, 0, 1);
    } else {
      return;
    }

    event.preventDefault();
    setThumbPoint({ nx, ny });
    onColorRef.current(spectrumPointToHex(nx, ny, CANVAS_WIDTH / CANVAS_HEIGHT));
  };

  const pickTemperatureAt = (clientX: number) => {
    const rect = tempRef.current?.getBoundingClientRect();

    if (!rect || rect.width === 0) {
      return;
    }

    const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
    applyTemperature(temperaturePositionToKelvin(nx, minKelvin, maxKelvin));
  };

  const handleTempMouseDown = (event: MouseEvent) => {
    if (unavailable || event.button !== 0) {
      return;
    }

    event.preventDefault();
    tempRef.current?.focus();
    pickTemperatureAt(event.clientX);
    startMouseDrag((x) => pickTemperatureAt(x));
  };

  const handleTempTouch = (event: TouchEvent) => {
    const touch = event.touches[0];

    if (unavailable || !touch) {
      return;
    }

    event.preventDefault();
    pickTemperatureAt(touch.clientX);
  };

  const handleTempKeyDown = (event: KeyboardEvent) => {
    if (unavailable) {
      return;
    }

    const range = maxKelvin - minKelvin;
    const fine = Math.max(50, Math.round(range / 40));
    const coarse = Math.max(250, Math.round(range / 10));
    let next: number | undefined;

    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      next = kelvin - fine;
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      next = kelvin + fine;
    } else if (event.key === 'PageDown') {
      next = kelvin - coarse;
    } else if (event.key === 'PageUp') {
      next = kelvin + coarse;
    } else if (event.key === 'Home') {
      next = minKelvin;
    } else if (event.key === 'End') {
      next = maxKelvin;
    }

    if (next === undefined) {
      return;
    }

    event.preventDefault();
    applyTemperature(next);
  };

  const pickBrightnessAt = (clientX: number) => {
    const rect = brightnessRef.current?.getBoundingClientRect();

    if (!rect || rect.width === 0) {
      return;
    }

    const percent = clamp(Math.round(((clientX - rect.left) / rect.width) * 100), 0, 100);
    onBrightnessRef.current(percent);
  };

  const handleBrightnessMouseDown = (event: MouseEvent) => {
    if (unavailable || event.button !== 0) {
      return;
    }

    event.preventDefault();
    brightnessRef.current?.focus();
    pickBrightnessAt(event.clientX);
    startMouseDrag((x) => pickBrightnessAt(x));
  };

  const handleBrightnessTouch = (event: TouchEvent) => {
    const touch = event.touches[0];

    if (unavailable || !touch) {
      return;
    }

    event.preventDefault();
    pickBrightnessAt(touch.clientX);
  };

  const handleBrightnessKeyDown = (event: KeyboardEvent) => {
    if (unavailable) {
      return;
    }

    let next: number | undefined;

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      next = clamp(brightness + KEY_STEP, 0, 100);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      next = clamp(brightness - KEY_STEP, 0, 100);
    } else if (event.key === 'PageUp') {
      next = clamp(brightness + PAGE_STEP, 0, 100);
    } else if (event.key === 'PageDown') {
      next = clamp(brightness - PAGE_STEP, 0, 100);
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = 100;
    }

    if (next === undefined) {
      return;
    }

    event.preventDefault();
    onBrightnessRef.current(next);
  };

  const handleSelectSaved = (swatch: SavedSwatch) => {
    if (unavailable) {
      return;
    }

    if (swatch.kind === 'color_temp' && swatch.kelvin !== undefined && device.colorTempCapable) {
      applyTemperature(swatch.kelvin);
      return;
    }

    onColor(swatch.color);
  };

  const tabs: { id: PickerTab; label: string }[] = [];

  if (device.colorCapable) {
    tabs.push({ id: 'color', label: t('Color') });
  }

  if (device.colorCapable || device.colorTempCapable) {
    tabs.push({ id: 'temperature', label: t('Temperature') });
  }

  tabs.push({ id: 'swatch', label: t('Swatch') });

  const tempPosition = kelvinToTemperaturePosition(kelvin, minKelvin, maxKelvin);
  const currentHue = Math.round(rgbToHsv(hexToRgb(device.color)).h);
  const visibleSaved = filterSwatchesForLight(savedSwatches, device.colorCapable);
  const activeSaved = visibleSaved.find((swatch) => sameSavedSwatch(swatch, currentSwatch));

  return (
    <div class={styles.picker} data-testid="light-color-picker">
      <div class={styles.header}>
        <button
          type="button"
          class={styles.cancelButton}
          aria-label={t('Cancel')}
          onClick={onCancel}
        >
          <Icon name="close" className={styles.headerIcon} />
        </button>
        <h2 class={styles.title}>{t('Light color')}</h2>
        <button
          type="button"
          class={styles.confirmButton}
          aria-label={t('Done')}
          onClick={onConfirm}
        >
          <Icon name="check" className={styles.headerIcon} />
        </button>
      </div>

      <div class={styles.panel}>
        <div class={styles.segmented} role="tablist" aria-label={t('Light color')}>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              class={`${styles.segment} ${tab === item.id ? styles.segmentActive : ''}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'color' && device.colorCapable && (
          <div
            ref={spectrumRef}
            class={styles.spectrumPad}
            // Custom 2D color spectrum pad uses mouse/touch drag for Safari 12 compatibility.
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="slider"
            tabIndex={unavailable ? -1 : 0}
            aria-label={t('Color spectrum')}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={currentHue}
            aria-valuetext={normalizeHex(device.color)}
            aria-disabled={unavailable}
            data-testid="color-spectrum-pad"
            onMouseDown={handleSpectrumMouseDown}
            onTouchStart={handleSpectrumTouch}
            onTouchMove={handleSpectrumTouch}
            onTouchEnd={handleSpectrumTouchEnd}
            onTouchCancel={handleSpectrumTouchEnd}
            onKeyDown={handleSpectrumKeyDown}
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              class={styles.spectrumCanvas}
            />
            <span
              class={styles.thumb}
              style={{
                background: normalizeHex(device.color),
                left: `${thumbPoint.nx * 100}%`,
                top: `${thumbPoint.ny * 100}%`,
              }}
            />
          </div>
        )}

        {tab === 'temperature' && (
          <div
            ref={tempRef}
            class={styles.temperaturePad}
            style={{ background: tempGradient }}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="slider"
            tabIndex={unavailable ? -1 : 0}
            aria-label={t('Color temperature')}
            aria-orientation="horizontal"
            aria-valuemin={minKelvin}
            aria-valuemax={maxKelvin}
            aria-valuenow={kelvin}
            aria-valuetext={`${kelvin} K`}
            aria-disabled={unavailable}
            data-testid="color-temperature-pad"
            onMouseDown={handleTempMouseDown}
            onTouchStart={handleTempTouch}
            onTouchMove={handleTempTouch}
            onTouchEnd={(event) => event.preventDefault()}
            onTouchCancel={(event) => event.preventDefault()}
            onKeyDown={handleTempKeyDown}
          >
            <span
              class={styles.thumb}
              style={{
                background: kelvinToHex(kelvin),
                left: `${tempPosition * 100}%`,
                top: '50%',
              }}
            />
            <span class={styles.kelvinBadge} data-testid="color-temperature-value">
              {kelvin} K
            </span>
          </div>
        )}

        {tab === 'swatch' && (
          <div class={styles.swatchGrid} data-testid="color-swatch-grid">
            {device.colorCapable
              ? PALETTE_COLOR_SWATCHES.map((hex) => {
                  const selected = normalizeHex(device.color) === hex;

                  return (
                    <button
                      key={hex}
                      type="button"
                      disabled={unavailable}
                      class={`${styles.swatchTile} ${selected ? styles.swatchTileActive : ''}`}
                      style={{ background: hex }}
                      aria-label={hex}
                      aria-pressed={selected}
                      onClick={() => onColor(hex)}
                    />
                  );
                })
              : tempSwatches.map((value) => {
                  const hex = kelvinToHex(value);
                  const selected = Math.abs(kelvin - value) <= 100;

                  return (
                    <button
                      key={value}
                      type="button"
                      disabled={unavailable}
                      class={`${styles.swatchTile} ${styles.tempSwatchTile} ${selected ? styles.swatchTileActive : ''}`}
                      style={{ background: hex }}
                      aria-label={`${value} K`}
                      aria-pressed={selected}
                      onClick={() => applyTemperature(value)}
                    />
                  );
                })}
          </div>
        )}
      </div>

      <div class={`${styles.panel} ${styles.bottomPanel}`}>
        {dimmable && (
          <>
            <span class={styles.sectionLabel}>{t('Brightness')}</span>
            <div class={styles.brightnessRow}>
              <div
                ref={brightnessRef}
                class={styles.brightnessTrack}
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                role="slider"
                tabIndex={unavailable ? -1 : 0}
                aria-label={t('Brightness')}
                aria-orientation="horizontal"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={brightness}
                aria-valuetext={`${brightness}%`}
                aria-disabled={unavailable}
                data-testid="picker-brightness"
                onMouseDown={handleBrightnessMouseDown}
                onTouchStart={handleBrightnessTouch}
                onTouchMove={handleBrightnessTouch}
                onTouchEnd={(event) => event.preventDefault()}
                onTouchCancel={(event) => event.preventDefault()}
                onKeyDown={handleBrightnessKeyDown}
              >
                <div
                  class={styles.brightnessFill}
                  style={{
                    background: activeColor,
                    width: `${brightness}%`,
                  }}
                />
              </div>
              <output class={styles.brightnessBadge} data-testid="picker-brightness-value">
                {brightness > 0 ? `${brightness}%` : t('Off')}
              </output>
            </div>
            <hr class={styles.divider} />
          </>
        )}

        <div class={styles.savedRow}>
          <span
            class={styles.previewBox}
            style={{ background: activeColor }}
            aria-hidden="true"
            data-testid="picker-color-preview"
          />
          <div class={styles.savedList}>
            {visibleSaved.map((swatch, index) => {
              const selected = sameSavedSwatch(swatch, currentSwatch);
              const label =
                swatch.kind === 'color_temp' && swatch.kelvin !== undefined
                  ? `${swatch.kelvin} K`
                  : swatch.color;

              return (
                <button
                  key={`${swatch.kind}-${swatch.color}-${index}`}
                  type="button"
                  disabled={unavailable}
                  class={`${styles.savedDot} ${selected ? styles.savedDotActive : ''}`}
                  style={{ background: swatch.color }}
                  aria-label={label}
                  aria-pressed={selected}
                  onClick={() => handleSelectSaved(swatch)}
                />
              );
            })}
            <button
              type="button"
              disabled={unavailable}
              class={styles.addSwatchButton}
              aria-label={t('Add swatch')}
              data-testid="add-color-swatch"
              onClick={() => onAddSwatch(currentSwatch)}
            >
              +
            </button>
            {activeSaved && onRemoveSwatch && (
              <button
                type="button"
                disabled={unavailable}
                class={styles.removeSwatchButton}
                aria-label={t('Remove swatch')}
                data-testid="remove-color-swatch"
                onClick={() => onRemoveSwatch(activeSaved)}
              >
                <Icon name="trash" className={styles.swatchActionIcon} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
