import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  hexToRgb,
  hexToSpectrumPoint,
  kelvinToHex,
  kelvinToRgb,
  kelvinToTemperaturePosition,
  rgbToHex,
  spectrumPointToHex,
  temperatureGradient,
  temperaturePositionToKelvin,
} from '@everdash/dashboard/features/accessories/data/colorPicker';
import {
  DEFAULT_LIGHT_SWATCHES,
  MAX_SAVED_LIGHT_SWATCHES,
} from '@everdash/contracts/types/lightSwatches';
import {
  MAX_SAVED_SWATCHES,
  SAVED_SWATCHES_KEY,
  addSavedSwatch,
  readSavedSwatches,
  removeSavedSwatch,
  writeSavedSwatches,
} from '@everdash/dashboard/features/accessories/data/swatches';
import { buildApp } from '../apps/server/src/app';
import { LightSwatchesRepository } from '../apps/server/src/config/light-swatches';
import { ConfigRepository } from '../apps/server/src/config/repository';

test('color spectrum maps center to white and edges to saturated hues with accurate round-trip', () => {
  assert.equal(spectrumPointToHex(0.5, 0.5, 2), '#ffffff');

  const topBlue = hexToRgb(spectrumPointToHex(0.5, 0.02, 2));
  assert.ok(
    topBlue.b > 200 && topBlue.r < 60 && topBlue.g < 60,
    `Expected blue, got ${rgbToHex(topBlue)}`,
  );

  const bottomYellow = hexToRgb(spectrumPointToHex(0.5, 0.98, 2));
  assert.ok(
    bottomYellow.r > 200 && bottomYellow.g > 200 && bottomYellow.b < 60,
    `Expected yellow, got ${rgbToHex(bottomYellow)}`,
  );

  for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff7c79', '#5db6ff', '#ffffff']) {
    const point = hexToSpectrumPoint(hex, 2);
    const roundTrip = hexToRgb(spectrumPointToHex(point.nx, point.ny, 2));
    const original = hexToRgb(hex);

    assert.ok(Math.abs(roundTrip.r - original.r) <= 4, `${hex} red mismatch`);
    assert.ok(Math.abs(roundTrip.g - original.g) <= 4, `${hex} green mismatch`);
    assert.ok(Math.abs(roundTrip.b - original.b) <= 4, `${hex} blue mismatch`);
  }
});

test('color temperature math maps warm to cool kelvin smoothly and inverts cleanly', () => {
  const warm = kelvinToRgb(2000);
  const cool = kelvinToRgb(6500);

  assert.ok(warm.r > warm.g && warm.g > warm.b, '2000K should be warm amber');
  assert.ok(cool.r > 235 && cool.g > 235 && cool.b > 240, '6500K should be cool white');
  assert.match(kelvinToHex(3200), /^#[0-9a-f]{6}$/);

  assert.equal(temperaturePositionToKelvin(0, 2200, 6500), 2200);
  assert.equal(temperaturePositionToKelvin(1, 2200, 6500), 6500);
  assert.equal(kelvinToTemperaturePosition(2200, 2200, 6500), 0);
  assert.equal(kelvinToTemperaturePosition(6500, 2200, 6500), 1);

  const gradient = temperatureGradient(2000, 6500);
  assert.ok(gradient.startsWith('linear-gradient(to right, '));
});

test('saved swatches place newly saved colors first, deduplicate, remove, and respect the cap', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };

  assert.deepEqual(readSavedSwatches(storage), DEFAULT_LIGHT_SWATCHES);

  let list = addSavedSwatch([], { color: '#ef3b23', kind: 'color' });
  list = addSavedSwatch(list, { color: '#1188ff', kind: 'color' });
  assert.deepEqual(list, [
    { color: '#1188ff', kind: 'color' },
    { color: '#ef3b23', kind: 'color' },
  ]);

  // Re-saving an existing color promotes it to first without duplicating it.
  list = addSavedSwatch(list, { color: '#EF3B23', kind: 'color' });
  assert.deepEqual(list, [
    { color: '#ef3b23', kind: 'color' },
    { color: '#1188ff', kind: 'color' },
  ]);

  list = removeSavedSwatch(list, { color: '#ef3b23', kind: 'color' });
  assert.deepEqual(list, [{ color: '#1188ff', kind: 'color' }]);

  for (let index = 0; index < MAX_SAVED_SWATCHES + 3; index++) {
    const channel = (index * 15).toString(16).padStart(2, '0');
    list = addSavedSwatch(list, { color: `#${channel}80ff`, kind: 'color' });
  }
  assert.equal(list.length, MAX_SAVED_LIGHT_SWATCHES);
  assert.equal(
    list[0]!.color,
    `#${((MAX_SAVED_SWATCHES + 2) * 15).toString(16).padStart(2, '0')}80ff`,
  );

  assert.equal(writeSavedSwatches(storage, list), true);
  assert.deepEqual(readSavedSwatches(storage), list);

  // Removing every swatch persists an empty list rather than bringing defaults back.
  assert.equal(writeSavedSwatches(storage, []), true);
  assert.deepEqual(readSavedSwatches(storage), []);

  store.set(SAVED_SWATCHES_KEY, '{not-json');
  assert.deepEqual(readSavedSwatches(storage), DEFAULT_LIGHT_SWATCHES);
});

test('server persists shared light swatches across restarts and allows removing defaults', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'everdash-swatches-'));
  let isTablet = true;
  const createServer = () =>
    buildApp({
      access: { isAdmin: () => false, isTablet: () => isTablet },
      config: new ConfigRepository({ directory }),
      expectedOrigin: () => 'http://localhost',
      homeAssistant: {
        callService: async () => null,
        getState: async () => ({}),
        getStates: async () => [],
      },
      lightSwatches: new LightSwatchesRepository({ directory }),
    });

  const firstApp = await createServer();
  try {
    const initial = await firstApp.inject('/api/light-swatches');
    assert.equal(initial.statusCode, 200);
    assert.deepEqual(initial.json(), { swatches: DEFAULT_LIGHT_SWATCHES });

    // Mutation without required origin/header is rejected.
    const denied = await firstApp.inject({
      method: 'PUT',
      payload: { swatches: [{ color: '#22aa55', kind: 'color' }] },
      url: '/api/light-swatches',
    });
    assert.equal(denied.statusCode, 403);

    // Invalid payload is rejected with 400.
    const invalid = await firstApp.inject({
      headers: { origin: 'http://localhost', 'x-everdash-request': '1' },
      method: 'PUT',
      payload: { swatches: [{ color: 'not-a-hex', kind: 'color' }] },
      url: '/api/light-swatches',
    });
    assert.equal(invalid.statusCode, 400);

    // Valid favorite swatches (with default swatches removed) are saved in order.
    const saved = await firstApp.inject({
      headers: { origin: 'http://localhost', 'x-everdash-request': '1' },
      method: 'PUT',
      payload: {
        swatches: [
          { color: '#22AA55', kind: 'color' },
          { color: '#ffb46b', kelvin: 2700, kind: 'color_temp' },
        ],
      },
      url: '/api/light-swatches',
    });
    assert.equal(saved.statusCode, 200);
    assert.deepEqual(saved.json(), {
      swatches: [
        { color: '#22aa55', kind: 'color' },
        { color: '#ffb46b', kelvin: 2700, kind: 'color_temp' },
      ],
    });

    // Unauthorized tablets cannot read or write shared swatches.
    isTablet = false;
    assert.equal((await firstApp.inject('/api/light-swatches')).statusCode, 401);
    isTablet = true;
  } finally {
    await firstApp.close();
  }

  // A fresh server instance reading the same data directory exposes the saved swatches without re-adding defaults.
  const secondApp = await createServer();
  try {
    const reloaded = await secondApp.inject('/api/light-swatches');
    assert.equal(reloaded.statusCode, 200);
    assert.deepEqual(reloaded.json(), {
      swatches: [
        { color: '#22aa55', kind: 'color' },
        { color: '#ffb46b', kelvin: 2700, kind: 'color_temp' },
      ],
    });
  } finally {
    await secondApp.close();
    await rm(directory, { force: true, recursive: true });
  }
});
