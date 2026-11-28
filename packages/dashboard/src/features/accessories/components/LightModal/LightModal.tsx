import { useEffect, useRef, useState } from 'preact/hooks';
import { useI18n } from '@everdash/ui/i18n/index';
import type { Device } from '@everdash/contracts/types/index';
import { Modal } from '@everdash/ui/ui/Modal/Modal';
import { lightSwatchesApi } from '../../data/lightSwatchesApi';
import {
  addSavedSwatch,
  readSavedSwatches,
  removeSavedSwatch,
  writeSavedSwatches,
} from '../../data/swatches';
import type { SavedSwatch } from '../../data/swatches';
import { useInactivityTimeout } from '../../hooks/useInactivityTimeout';
import { LightControls } from '../LightControls/LightControls';
import { LightColorPicker } from '../LightColorPicker/LightColorPicker';

export const LIGHT_MODAL_INACTIVITY_MS = 30_000;

interface PickerSnapshot {
  on: boolean;
  brightness: number;
  color: string;
  colorTempKelvin?: number;
  colorMode?: 'color' | 'color_temp';
  dirty: boolean;
}

interface LightModalProps {
  device: Readonly<Device>;
  disabled?: boolean;
  onToggle: () => void;
  onBrightness: (value: number) => void;
  onColor: (value: string) => void;
  onColorTemp: (kelvin: number) => void;
  onRestore: (state: {
    on?: boolean;
    brightness?: number;
    color?: string;
    colorTempKelvin?: number;
  }) => void;
  onClose: () => void;
}

function readCachedSwatches(): SavedSwatch[] {
  try {
    return readSavedSwatches(window.localStorage);
  } catch {
    return [];
  }
}

function cacheSwatches(swatches: readonly SavedSwatch[]) {
  try {
    writeSavedSwatches(window.localStorage, swatches);
  } catch {
    // Ignore storage write failures in private browsing.
  }
}

export function LightModal({
  device,
  disabled = false,
  onToggle,
  onBrightness,
  onColor,
  onColorTemp,
  onRestore,
  onClose,
}: LightModalProps) {
  const { t } = useI18n();
  const [view, setView] = useState<'dimmer' | 'picker'>('dimmer');
  const [savedSwatches, setSavedSwatches] = useState<SavedSwatch[]>(readCachedSwatches);
  const savedSwatchesRef = useRef<SavedSwatch[]>(savedSwatches);
  const snapshotRef = useRef<PickerSnapshot | null>(null);
  const swatchVersionRef = useRef(0);

  useEffect(() => {
    savedSwatchesRef.current = savedSwatches;
  }, [savedSwatches]);

  useInactivityTimeout(true, LIGHT_MODAL_INACTIVITY_MS, onClose);

  useEffect(() => {
    setView('dimmer');
    snapshotRef.current = null;
  }, [device.id]);

  // Sync household-wide favorite swatches from the server whenever the modal opens or comes online.
  useEffect(() => {
    if (disabled) {
      return;
    }

    let cancelled = false;
    const version = swatchVersionRef.current;

    void lightSwatchesApi
      .get()
      .then((serverSwatches) => {
        if (cancelled || swatchVersionRef.current !== version) {
          return;
        }

        savedSwatchesRef.current = serverSwatches;
        setSavedSwatches(serverSwatches);
        cacheSwatches(serverSwatches);
      })
      .catch(() => {
        // Keep the locally cached swatches when the server cannot be reached.
      });

    return () => {
      cancelled = true;
    };
  }, [disabled, device.id]);

  const persistSwatches = (transform: (previous: readonly SavedSwatch[]) => SavedSwatch[]) => {
    const version = ++swatchVersionRef.current;
    const nextSwatches = transform(savedSwatchesRef.current);
    savedSwatchesRef.current = nextSwatches;
    setSavedSwatches(nextSwatches);
    cacheSwatches(nextSwatches);

    if (disabled) {
      return;
    }

    void lightSwatchesApi
      .save(nextSwatches)
      .then((confirmed) => {
        if (swatchVersionRef.current !== version) {
          return;
        }

        savedSwatchesRef.current = confirmed;
        setSavedSwatches(confirmed);
        cacheSwatches(confirmed);
      })
      .catch(() => {
        // Leave optimistic cache intact; next open or save retries against the server.
      });
  };

  const openColorPicker = () => {
    snapshotRef.current = {
      brightness: device.brightness,
      color: device.color,
      colorMode: device.colorMode,
      colorTempKelvin: device.colorTempKelvin,
      dirty: false,
      on: device.on,
    };
    setView('picker');
  };

  const handlePickerColor = (hex: string) => {
    if (snapshotRef.current) {
      snapshotRef.current.dirty = true;
    }

    onColor(hex);
  };

  const handlePickerColorTemp = (kelvin: number) => {
    if (snapshotRef.current) {
      snapshotRef.current.dirty = true;
    }

    onColorTemp(kelvin);
  };

  const handlePickerBrightness = (value: number) => {
    if (snapshotRef.current) {
      snapshotRef.current.dirty = true;
    }

    onBrightness(value);
  };

  const handlePickerCancel = () => {
    const initial = snapshotRef.current;
    snapshotRef.current = null;
    setView('dimmer');

    if (!initial || !initial.dirty) {
      return;
    }

    if (!initial.on) {
      onRestore({ on: false });
      return;
    }

    if (
      initial.colorMode === 'color_temp' &&
      initial.colorTempKelvin !== undefined &&
      device.colorTempCapable
    ) {
      onRestore({
        brightness: device.dimmable !== false ? initial.brightness : undefined,
        colorTempKelvin: initial.colorTempKelvin,
      });
      return;
    }

    if (device.colorCapable) {
      onRestore({
        brightness: device.dimmable !== false ? initial.brightness : undefined,
        color: initial.color,
      });
      return;
    }

    if (device.dimmable !== false) {
      onRestore({ brightness: initial.brightness });
    }
  };

  const handlePickerConfirm = () => {
    snapshotRef.current = null;
    setView('dimmer');
  };

  const handleAddSwatch = (swatch: SavedSwatch) => {
    persistSwatches((previous) => addSavedSwatch(previous, swatch));
  };

  const handleRemoveSwatch = (swatch: SavedSwatch) => {
    persistSwatches((previous) => removeSavedSwatch(previous, swatch));
  };

  return (
    <Modal
      title={view === 'picker' ? t('Light color') : device.name}
      eyebrow={view === 'picker' ? undefined : device.room}
      closeLabel={t('Close settings')}
      hideHeader={view === 'picker'}
      onClose={onClose}
    >
      {view === 'picker' ? (
        <LightColorPicker
          device={device}
          savedSwatches={savedSwatches}
          disabled={disabled}
          onColor={handlePickerColor}
          onColorTemp={handlePickerColorTemp}
          onBrightness={handlePickerBrightness}
          onAddSwatch={handleAddSwatch}
          onRemoveSwatch={handleRemoveSwatch}
          onCancel={handlePickerCancel}
          onConfirm={handlePickerConfirm}
        />
      ) : (
        <LightControls
          device={device}
          savedSwatches={savedSwatches}
          disabled={disabled}
          onToggle={onToggle}
          onBrightness={onBrightness}
          onColor={onColor}
          onColorTemp={onColorTemp}
          onOpenColorPicker={openColorPicker}
        />
      )}
    </Modal>
  );
}
