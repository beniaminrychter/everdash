import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, resolve, sep } from 'node:path';

const adminRoot = resolve('dist-admin');
const config = {
  schemaVersion: 1,
  views: [{ id: 'home', title: 'Home', cards: [], badges: [] }],
};
let savedConfig = structuredClone(config);
let saveCount = 0;
let previewCount = 0;
let deviceCommandCount = 0;
let discoverCount = 0;
let authSessionState = {
  authenticated: true,
  connection: 'connected',
  homeAssistantOrigin: 'http://192.168.1.10:8123',
};
let discoveredInstances = [
  {
    origin: 'http://192.168.1.10:8123',
    origins: [
      'http://192.168.1.10:8123',
      'http://homeassistant.local:8123',
      'https://home.example.com',
    ],
    source: 'mdns',
    name: 'Main Home',
    version: '2026.1.0',
  },
  { origin: 'http://192.168.1.25:8123', source: 'network' },
];
let adminRegistrationCode = '123456';
let adminDevices = [
  {
    id: 'device11111111111111111111111111',
    name: '',
    ip: '192.168.1.42',
    deviceType: 'iPad',
    screenSize: '768 × 1024',
    registeredAt: 1700000000000,
    lastSeenAt: 1700000000000,
  },
  {
    id: 'device22222222222222222222222222',
    name: 'Hallway iPhone',
    ip: '192.168.1.55',
    deviceType: 'iPhone',
    screenSize: '390 × 844',
    registeredAt: 1700000001000,
    lastSeenAt: 1700000001000,
  },
];
// The first save is rejected as a revision conflict, so the draft must survive it.
let conflictsLeft = 1;
// Serves a stored dashboard whose card has no entity, as a recovery load would.
let serveInvalidConfig = false;
const invalidConfig = {
  schemaVersion: 1,
  views: [{ id: 'home', title: 'Home', cards: [{ type: 'light' }], badges: [] }],
};
// A dashboard with sections, one of them empty, for the section and drag-and-drop checks.
const sectionConfig = {
  schemaVersion: 1,
  views: [
    {
      id: 'home',
      title: 'Home',
      cards: [
        { type: 'value', entity: 'sensor.lounge_temperature', name: 'Hall temp' },
        { type: 'climate', entity: 'climate.living_room' },
      ],
      sections: [
        {
          id: 'kitchen',
          title: 'Kitchen',
          cards: [{ type: 'value', entity: 'sensor.lounge_temperature', name: 'Lounge' }],
        },
        { id: 'garden', title: 'Garden', cards: [] },
      ],
      badges: [],
    },
  ],
};
const contentTypes = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const sendJson = (status, value) => {
    response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(value));
  };
  try {
    if (url.pathname === '/favicon.ico') {
      response.writeHead(204).end();
      return;
    }
    if (url.pathname === '/api/manage/config' && request.method === 'GET') {
      sendJson(200, {
        revision: 'revision-1',
        config: serveInvalidConfig ? invalidConfig : savedConfig,
        previousAvailable: false,
        configured: true,
      });
      return;
    }
    if (url.pathname === '/api/manage/config' && request.method === 'PUT') {
      let body = '';
      for await (const chunk of request) {
        body += chunk;
      }
      if (conflictsLeft > 0) {
        conflictsLeft -= 1;
        sendJson(409, {
          code: 'CONFIG_CONFLICT',
          message: 'The dashboard changed on the server.',
        });
        return;
      }
      savedConfig = JSON.parse(body).config;
      saveCount += 1;
      sendJson(200, { revision: `revision-${saveCount + 1}`, config: savedConfig });
      return;
    }
    if (url.pathname === '/api/manage/auth/session') {
      sendJson(200, authSessionState);
      return;
    }
    if (url.pathname === '/api/manage/auth/discover' && request.method === 'POST') {
      discoverCount += 1;
      sendJson(200, { instances: discoveredInstances });
      return;
    }
    if (url.pathname === '/api/manage/entities') {
      const domain = url.searchParams.get('domain');
      const entities = [
        {
          entityId: 'climate.living_room',
          name: 'Living Room Climate',
          domain: 'climate',
          state: 'Available',
          available: true,
          unit: '°C',
          deviceClass: null,
          icon: null,
        },
        {
          entityId: 'light.kitchen',
          name: 'Kitchen Lights',
          domain: 'light',
          state: 'Available',
          available: true,
          unit: null,
          deviceClass: null,
          icon: null,
        },
        {
          entityId: 'sensor.lounge_temperature',
          name: 'Lounge Temperature',
          domain: 'sensor',
          state: 'Available',
          available: true,
          unit: '°C',
          deviceClass: 'temperature',
          icon: null,
        },
        {
          entityId: 'weather.home',
          name: 'Home Weather',
          domain: 'weather',
          state: 'Available',
          available: true,
          unit: null,
          deviceClass: null,
          icon: null,
        },
      ].filter((entity) => !domain || domain.split(',').includes(entity.domain));
      sendJson(200, { entities, total: entities.length });
      return;
    }
    if (url.pathname === '/api/manage/access') {
      sendJson(200, { status: 'registration_required' });
      return;
    }
    if (url.pathname === '/api/manage/devices' && request.method === 'GET') {
      sendJson(200, {
        registrationCode: adminRegistrationCode,
        codeCreatedAt: 1700000000000,
        devices: adminDevices,
      });
      return;
    }
    if (url.pathname === '/api/manage/devices/addresses' && request.method === 'GET') {
      sendJson(200, {
        local: { url: 'http://192.168.1.10:8095/', reachable: true },
        external: {
          url: 'http://your-smart-home.example:8095/',
          reachable: false,
          reasonCode: 'connection_refused',
        },
      });
      return;
    }
    if (url.pathname === '/api/manage/devices/code' && request.method === 'POST') {
      adminRegistrationCode = '918273';
      sendJson(200, { registrationCode: adminRegistrationCode, codeCreatedAt: 1700000001000 });
      return;
    }
    if (url.pathname.startsWith('/api/manage/devices/') && request.method === 'PATCH') {
      const id = url.pathname.slice('/api/manage/devices/'.length);
      let body = '';
      for await (const chunk of request) {
        body += chunk;
      }
      const { name } = JSON.parse(body);
      const target = adminDevices.find((device) => device.id === id);
      if (!target) {
        sendJson(404, { code: 'DEVICE_NOT_FOUND' });
        return;
      }
      target.name = name.trim();
      sendJson(200, { device: target });
      return;
    }
    if (url.pathname.startsWith('/api/manage/devices/') && request.method === 'DELETE') {
      const id = url.pathname.slice('/api/manage/devices/'.length);
      adminDevices = adminDevices.filter((device) => device.id !== id);
      sendJson(200, { ok: true });
      return;
    }
    if (url.pathname === '/api/manage/preview' && request.method === 'POST') {
      let body = '';
      for await (const chunk of request) {
        body += chunk;
      }
      previewCount += 1;
      sendJson(200, {
        config: JSON.parse(body).config,
        states: [
          {
            entity_id: 'climate.living_room',
            state: 'heat',
            attributes: {
              friendly_name: 'Living Room Climate',
              temperature: 20,
              current_temperature: 19,
              min_temp: 16,
              max_temp: 30,
              target_temp_step: 0.5,
              hvac_modes: ['off', 'heat'],
              fan_modes: ['low', 'high'],
              fan_mode: 'low',
              supported_features: 1,
            },
          },
          {
            entity_id: 'sensor.lounge_temperature',
            state: '19.6',
            attributes: { friendly_name: 'Lounge Temperature', unit_of_measurement: '°C' },
          },
          {
            entity_id: 'weather.home',
            state: 'sunny',
            attributes: {
              friendly_name: 'Home Weather',
              temperature: 6.3,
              temperature_unit: '°C',
              humidity: 76,
              wind_speed: 6.1,
              wind_speed_unit: 'km/h',
              wind_bearing: 135,
              pressure: 994,
              pressure_unit: 'hPa',
              supported_features: 3,
            },
          },
        ],
        forecasts: {},
      });
      return;
    }
    if (url.pathname.startsWith('/api/ha/services')) {
      deviceCommandCount += 1;
      sendJson(200, {});
      return;
    }
    const root = adminRoot;
    const relative = url.pathname.slice(1);
    const path = resolve(root, relative || 'index.html');
    if (path !== root && !path.startsWith(`${root}${sep}`)) {
      response.writeHead(404).end();
      return;
    }
    const body = await readFile(path);
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(path)] ?? 'application/octet-stream',
    });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});

await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
const address = server.address();
assert.ok(address && typeof address !== 'string');
const baseUrl = `http://127.0.0.1:${address.port}/`;
const browser = await chromium.launch({
  channel: process.env.MY_HOME_BROWSER_CHANNEL || 'chrome',
  headless: true,
});
const pageErrors = [];
const consoleErrors = [];

function cardTotal(document) {
  return document.views.reduce((total, view) => total + (view.cards ?? []).length, 0);
}

async function openPage(viewport) {
  const opened = await browser.newPage({ viewport });
  opened.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  opened.on('pageerror', (error) => pageErrors.push(error.message));
  await opened.addInitScript(() => {
    Object.defineProperty(window.crypto, 'randomUUID', { configurable: true, value: undefined });
  });
  await opened.goto(baseUrl);

  return opened;
}

/** The middle of a Playwright bounding box. */
const center = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/** The card's cell in the canvas, found by its select layer ("Select <name>"). */
const cardCell = (target, name) =>
  target.locator('[data-editor-card]').filter({
    has: target.getByRole('button', { name: `Select ${name}`, exact: true }),
  });

/** Hovering a card shows its pencil and ⋮ buttons; they are found by aria-label. */
async function hoverCard(target, name) {
  await target.getByRole('button', { name: `Select ${name}`, exact: true }).hover();
}

async function openCardMenu(target, name) {
  await hoverCard(target, name);
  await target.getByRole('button', { name: `More actions for ${name}`, exact: true }).click();
}

/** Picks one entry of a card's or section's ⋮ menu. */
async function chooseMenuItem(target, name, item) {
  await openCardMenu(target, name);
  await target.getByRole('menuitem', { name: item, exact: true }).click();
}

/** Starts a new card of the given kind: + Card, then the type in the picker. */
async function addCard(target, kind) {
  await target.getByRole('button', { name: '+ Card' }).click();
  await target
    .getByRole('dialog', { name: 'Add card' })
    .getByRole('button', { name: new RegExp(`^${kind}`) })
    .click();
}

/**
 * Drags with the mouse the way a person does: press, several small moves so the drag starts and
 * the pointer crosses the cards in between, then release.
 */
async function dragTo(target, from, to, { release = true } = {}) {
  await target.mouse.move(from.x, from.y);
  await target.mouse.down();
  await target.mouse.move(from.x + 8, from.y + 8, { steps: 3 });
  await target.mouse.move(to.x, to.y, { steps: 14 });
  // SortableJS animates the neighbours for 150ms; wait for the placeholder to settle.
  await target.waitForTimeout(260);

  if (release) {
    await target.mouse.up();
  }
}

/**
 * The same rule as the tablet (data/gridLayout.ts): a quarter is as wide as an accessory tile, so
 * four to a row from 800px, three from 620px, then a half and then the full row.
 */
const expectedQuarter = (row) => (row >= 800 ? 4 : row >= 620 ? 3 : row >= 576 ? 'half' : 'full');

/** The card names of one area, in the order the canvas draws them. */
const areaNames = (target, area) =>
  target
    .locator(`[data-editor-area="${area}"] [data-editor-card] [data-editor-select][aria-pressed]`)
    .evaluateAll((layers) =>
      layers.map((layer) => layer.getAttribute('aria-label').replace(/^Select /, '')),
    );

// Browsers report modern CSS colors (oklch) unchanged, so a canvas converts them to sRGB.
async function contrastOf(locator) {
  return locator.evaluate((element) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    // The browser evaluation must contain these helpers for serialization.
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const toRgb = (color) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);

      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const luminance = (color) => {
      const [red, green, blue] = toRgb(color).map((value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return red * 0.2126 + green * 0.7152 + blue * 0.0722;
    };
    const style = getComputedStyle(element);
    const values = [luminance(style.color), luminance(style.backgroundColor)].sort((a, b) => b - a);

    return (values[0] + 0.05) / (values[1] + 0.05);
  });
}

try {
  const phone = await openPage({ width: 320, height: 568 });
  const phoneSave = phone.getByRole('button', { name: 'Save', exact: true });
  const phoneView = phone.getByRole('tab', { name: 'Home', exact: true });
  const phoneTabBox = await phoneView.boundingBox();
  const phoneSaveBox = await phoneSave.boundingBox();
  assert.ok(
    phoneTabBox && phoneSaveBox && phoneTabBox.y + phoneTabBox.height <= phoneSaveBox.y,
    'Phone view tabs sit above the save controls',
  );
  const phoneAddBadge = phone
    .locator('[data-canvas-island]')
    .getByRole('button', { name: '+ Badge', exact: true });
  await expect(phoneAddBadge).toBeInViewport();
  await phoneAddBadge.click();
  await expect(phone.getByLabel('Temperature sensor')).toBeVisible();
  await phone.getByRole('button', { name: 'Cancel', exact: true }).click();
  await phone.getByRole('button', { name: 'Open sidebar' }).click();
  await phone.getByRole('button', { name: 'JSON import / export', exact: true }).click();
  await expect(phone.getByRole('dialog', { name: 'Sidebar' })).toHaveCount(0);
  const phoneDiff = phone.getByRole('tab', { name: 'Diff', exact: true });
  const [diffTabBox, editorBox] = await Promise.all([
    phoneDiff.boundingBox(),
    phone.locator('[data-json-editor]').boundingBox(),
  ]);
  assert.ok(
    diffTabBox && editorBox && diffTabBox.y + diffTabBox.height <= editorBox.y,
    'Editor and Diff sit above the JSON editor',
  );
  await phoneDiff.click();
  await expect(phone.getByRole('tabpanel')).toContainText('No unsaved changes');
  await phone.getByRole('button', { name: 'Validate & apply' }).scrollIntoViewIfNeeded();
  await expect(phone.getByRole('button', { name: 'Validate & apply' })).toBeInViewport();
  await phone.getByRole('button', { name: 'Open sidebar' }).click();
  await phone.getByRole('button', { name: 'Dashboard settings', exact: true }).click();
  await expect(phone.getByLabel('Home timezone')).toBeInViewport();
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 320);
  await phone.close();

  const page = await openPage({ width: 1440, height: 1000 });
  const sidebar = (name) => page.getByRole('button', { name, exact: true });
  const saveButton = page.getByRole('button', { name: 'Save', exact: true });
  const viewTab = (name) => page.getByRole('tab', { name, exact: true });

  await expect(page.getByRole('heading', { name: 'Editor' })).toBeAttached();
  await expect(sidebar('Editor')).toBeVisible();
  await expect(page.getByText('Loading the tablet renderer…')).toHaveCount(0);
  await expect(page.getByRole('status', { name: 'Loading preview' })).toHaveCount(0);

  await sidebar('Devices').click();
  await expect(page.getByRole('heading', { name: 'Devices' })).toBeVisible();
  await expect(page.getByText('Register a device', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Local network address', { exact: true })).toHaveValue(
    'http://192.168.1.10:8095/',
  );
  await expect(page.getByText('Reachable', { exact: true })).toBeVisible();
  await expect(page.getByLabel('External address', { exact: true })).toHaveValue(
    'http://your-smart-home.example:8095/',
  );
  await expect(page.getByText('Not reachable', { exact: true })).toBeVisible();
  await expect(page.getByText(/External tunnels and reverse proxies/)).toBeVisible();
  await expect(page.getByLabel('Registration code', { exact: true })).toHaveText('123 456');
  await page.getByRole('button', { name: 'Regenerate', exact: true }).click();
  await expect(page.getByLabel('Registration code', { exact: true })).toHaveText('918 273');
  await expect(page.getByText('192.168.1.42', { exact: true })).toBeVisible();
  await expect(page.getByText('iPad', { exact: true })).toBeVisible();
  await expect(page.getByText('768 × 1024', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Rename iPad' }).click();
  await page.getByLabel('Device name', { exact: true }).fill('Wall iPad');
  await page.getByRole('button', { name: 'Save name', exact: true }).click();
  await expect(page.getByText('Wall iPad', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove Wall iPad' }).click();
  await expect(page.getByRole('heading', { name: 'Remove device?' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('Wall iPad', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Hallway iPhone', { exact: true })).toBeVisible();

  const discoversBeforeHaTab = discoverCount;
  await sidebar('Home Assistant').click();
  await expect(page.getByRole('heading', { name: 'Home Assistant' })).toBeVisible();
  await expect(page.getByText('Network discovery', { exact: true })).toBeVisible();
  await expect.poll(() => discoverCount).toBe(discoversBeforeHaTab + 1);
  await expect(page.getByText('Main Home', { exact: true })).toBeVisible();
  await expect(page.getByText('Current', { exact: true })).toBeVisible();
  await expect(page.getByText('http://192.168.1.25:8123', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'URL for Main Home' }).click();
  await page.getByRole('option', { name: 'https://home.example.com', exact: true }).click();
  await expect(page.getByText('Current', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Connect…', exact: true }).first().click();
  const urlSwitchDialog = page.getByRole('alertdialog', {
    name: 'Switch Home Assistant instance?',
  });
  await expect(urlSwitchDialog).toContainText('https://home.example.com');
  await urlSwitchDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(urlSwitchDialog).toHaveCount(0);
  await page.getByRole('combobox', { name: 'URL for Main Home' }).click();
  await page.getByRole('option', { name: 'http://192.168.1.10:8123', exact: true }).click();
  await expect(page.getByText('Current', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Rescan', exact: true }).click();
  await expect.poll(() => discoverCount).toBe(discoversBeforeHaTab + 2);
  await page.getByRole('button', { name: 'Connect…', exact: true }).click();
  const switchDialog = page.getByRole('alertdialog', {
    name: 'Switch Home Assistant instance?',
  });
  await expect(switchDialog).toBeVisible();
  await switchDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(switchDialog).toHaveCount(0);

  await sidebar('Editor').click();

  const viewportFrame = page.locator('[data-preview-viewport]');
  const canvasRoot = page.locator('[data-canvas-island] main');
  await expect(viewportFrame).toHaveAttribute('data-preview-viewport', 'default');
  await expect(page.getByRole('button', { name: 'Portrait', exact: true })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Preview viewport' }).click();
  await page.getByRole('option', { name: /Hallway iPhone/ }).click();
  await expect(viewportFrame).toHaveAttribute(
    'data-preview-viewport',
    'device22222222222222222222222222',
  );
  await expect(viewportFrame).toHaveAttribute('data-preview-orientation', 'portrait');
  await expect(page.locator('[data-preview-size]')).toHaveText('390 × 844');
  await expect(page.getByRole('combobox', { name: 'Preview zoom' })).toHaveText('Fit');
  const fitBox = await viewportFrame.boundingBox();
  const scrollPane = page
    .locator('[data-preview-viewport]')
    .locator('xpath=ancestor::div[contains(@class, "overflow-y-auto")][1]');
  const scrollPaneFitBox = await scrollPane.boundingBox();
  assert.ok(fitBox && scrollPaneFitBox);
  assert.ok(fitBox.height <= scrollPaneFitBox.height);
  assert.ok(fitBox.width <= scrollPaneFitBox.width);
  assert.equal(
    await scrollPane.evaluate((element) => element.scrollHeight <= element.clientHeight),
    true,
  );
  await expect(canvasRoot).toHaveAttribute('data-bp-699', '');
  await expect(canvasRoot).toHaveAttribute('data-bp-599', '');
  await page.getByRole('combobox', { name: 'Preview zoom' }).click();
  await page.getByRole('option', { name: '100%', exact: true }).click();
  assert.equal(Math.round((await viewportFrame.boundingBox()).width), 390);
  assert.equal(Math.round((await viewportFrame.boundingBox()).height), 844);
  const viewportBox = await page.getByRole('combobox', { name: 'Preview viewport' }).boundingBox();
  const addCardBox = await page.getByRole('button', { name: '+ Card' }).boundingBox();
  assert.ok(viewportBox && addCardBox && Math.abs(viewportBox.y - addCardBox.y) <= 6);
  const toolbarTopBeforeScroll = addCardBox.y;
  await scrollPane.evaluate((element) => {
    element.scrollTop = 120;
  });
  const addCardBoxAfterScroll = await page.getByRole('button', { name: '+ Card' }).boundingBox();
  assert.ok(
    addCardBoxAfterScroll && Math.abs(addCardBoxAfterScroll.y - toolbarTopBeforeScroll) <= 1,
  );
  await page.setViewportSize({ width: 1280, height: 1000 });
  const viewportBox1280 = await page
    .getByRole('combobox', { name: 'Preview viewport' })
    .boundingBox();
  const addCardBox1280 = await page.getByRole('button', { name: '+ Card' }).boundingBox();
  assert.ok(
    viewportBox1280 && addCardBox1280 && Math.abs(viewportBox1280.y - addCardBox1280.y) <= 6,
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Portrait', exact: true }).click();
  await expect(viewportFrame).toHaveAttribute('data-preview-orientation', 'landscape');
  await expect(page.locator('[data-preview-size]')).toHaveText('844 × 390');
  await expect(canvasRoot).not.toHaveAttribute('data-bp-699');
  assert.equal(Math.round((await viewportFrame.boundingBox()).width), 844);
  assert.equal(Math.round((await viewportFrame.boundingBox()).height), 390);
  assert.equal(
    await viewportFrame.evaluate((element) => getComputedStyle(element).overflowY),
    'auto',
  );
  await page.getByRole('combobox', { name: 'Preview zoom' }).click();
  await page.getByRole('option', { name: '50%', exact: true }).click();
  assert.equal(Math.round((await viewportFrame.boundingBox()).width), 422);
  assert.equal(await viewportFrame.evaluate((element) => element.clientWidth), 844);
  await page.getByRole('combobox', { name: 'Preview zoom' }).click();
  await page.getByRole('option', { name: '75%', exact: true }).click();
  assert.equal(Math.round((await viewportFrame.boundingBox()).width), 633);
  await page.getByRole('combobox', { name: 'Preview zoom' }).click();
  await page.getByRole('option', { name: 'Fit to screen', exact: true }).click();
  await page.getByRole('combobox', { name: 'Preview viewport' }).click();
  await page.getByRole('option', { name: 'Default', exact: true }).click();
  await expect(viewportFrame).toHaveAttribute('data-preview-viewport', 'default');
  await expect(page.getByRole('button', { name: /Portrait|Landscape/ })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Preview zoom' })).toHaveCount(0);

  await page.getByRole('button', { name: '+ View' }).click();
  await expect(viewTab('New view')).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'View options' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'View options' })).toBeFocused();
  await page.getByRole('button', { name: 'View options' }).click();
  await expect(page.getByRole('menuitem', { name: 'Move earlier' })).toBeEnabled();
  await expect(page.getByRole('menuitem', { name: 'Move later' })).toBeDisabled();
  await page.getByRole('menuitem', { name: 'Move earlier' }).click();
  await expect(viewTab('New view')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab').first()).toHaveText('New view');
  await expect(page.getByRole('button', { name: 'View options' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await page.getByRole('button', { name: 'View options' }).click();
  await expect(page.getByRole('menuitem', { name: 'Move earlier' })).toBeDisabled();
  await expect(page.getByRole('menuitem', { name: 'Move later' })).toBeEnabled();
  await page.getByRole('menuitem', { name: 'Move later' }).click();
  await expect(page.getByRole('button', { name: 'View options' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await expect(page.getByLabel('View name')).toBeFocused();
  await page.getByLabel('View name').fill('');
  await expect(page.getByText('Give the view a name.')).toBeVisible();
  await expect(page.getByText('This dashboard has problems')).toHaveCount(0);
  await expect(canvasRoot).toBeVisible();
  // The rename is a dialog: the page behind it is inert until Done.
  await page.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(saveButton).toBeDisabled();
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await page.getByLabel('View name').fill('Guest room');
  await page.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
  await expect(viewTab('Guest room')).toBeVisible();

  await expect(saveButton).toBeEnabled();
  const primaryContrast = await contrastOf(saveButton);
  assert.ok(primaryContrast >= 4.5, `primary contrast ${primaryContrast} must be at least 4.5`);
  await expect(page.getByRole('button', { name: 'Discard', exact: true })).toHaveCSS(
    'border-top-width',
    '1px',
  );
  await addCard(page, 'Climate');
  // The new card is in the dialog's preview before an entity is chosen.
  await expect(page.locator('[data-canvas-preview]')).toContainText('New climate');
  const entityPicker = page.getByLabel('Home Assistant entity');
  await entityPicker.click();
  await page.getByPlaceholder('Search climate by name or ID').fill('Living Room');
  await expect(page.getByRole('option', { name: /Living Room Climate/ })).toBeVisible();
  await page.getByRole('option', { name: /Living Room Climate/ }).click();
  await page.getByRole('combobox', { name: 'Temperature unit' }).click();
  await page.getByRole('option', { name: /°F/ }).click();
  await expect(page.getByRole('combobox', { name: 'Temperature unit' })).toContainText('°F');
  await page.getByRole('button', { name: 'Add card', exact: true }).click();
  const preview = page;
  await expect(preview.getByRole('button', { name: 'Edit Living Room Climate' })).toBeVisible();
  // The overlay shows on hover: a pencil and a ⋮ menu. With a single card, it cannot move.
  await hoverCard(preview, 'Living Room Climate');
  await expect(
    cardCell(preview, 'Living Room Climate').locator('[data-editor-nodrag]').first(),
  ).toHaveCSS('opacity', '1');
  await preview.getByRole('button', { name: 'More actions for Living Room Climate' }).click();
  await expect(preview.getByRole('menuitem')).toHaveText([
    'Edit',
    'Start on new row',
    'Move earlier',
    'Move later',
    'Duplicate',
    'Delete',
  ]);
  await expect(preview.getByRole('menuitem', { name: 'Move earlier' })).toBeDisabled();
  await expect(preview.getByRole('menuitem', { name: 'Move later' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(preview.getByRole('menu')).toHaveCount(0);
  // The card's own controls are inert in the editor: a click where its + button is selects the card.
  const increase = await preview
    .locator('[data-editor-card] button[aria-label="Increase Living Room Climate temperature"]')
    .boundingBox();
  await page.mouse.click(center(increase).x, center(increase).y);
  assert.equal(deviceCommandCount, 0, 'editor card content must not send device commands');
  // Selecting the card opened its editor; leave it to carry on with the canvas.
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await addCard(page, 'Value');
  await page.getByLabel('Home Assistant entity').click();
  await page.getByPlaceholder('Search sensor or input_number by name or ID').fill('Lounge');
  await page.getByRole('option', { name: /Lounge Temperature/ }).click();
  await expect(page.getByRole('button', { name: 'Tile', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Hero', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Hero', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('Display name').fill('Power meter');
  await expect(page.getByRole('button', { name: 'Auto (from the entity type)' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('Hide unit').check();
  await expect(page.getByLabel('Unit', { exact: true })).toBeDisabled();
  await page.getByLabel('Hide unit').uncheck();
  await page.getByLabel('Unit', { exact: true }).fill('deg');
  await page.getByRole('combobox', { name: 'Decimal places' }).click();
  await page.getByRole('option', { name: '1', exact: true }).click();
  await page.getByRole('button', { name: 'Add card', exact: true }).click();
  await expect(preview.getByRole('button', { name: 'Edit Power meter' })).toBeVisible();
  await addCard(page, 'Switch');
  await expect(page.getByLabel('Home Assistant entity')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await addCard(page, 'Scene');
  await expect(page.getByLabel('Home Assistant entity')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await canvasRoot.getByRole('button', { name: '+ Badge', exact: true }).click();
  await page.getByLabel('Temperature sensor').click();
  await page.getByPlaceholder('Search sensor by name or ID').fill('Lounge');
  await page.getByRole('option', { name: /Lounge Temperature/ }).click();
  await page.getByLabel('Display name').fill('Lounge temp');
  await expect(page.locator('[data-canvas-preview]')).toContainText('Lounge temp');
  await expect(
    page.locator('[data-canvas-preview]').getByRole('button', { name: '+ Badge', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Add badge', exact: true }).click();
  await expect(preview.getByRole('button', { name: 'Edit Lounge temp' })).toBeVisible();
  const loungePill = preview.locator('[data-sensor="sensor.lounge_temperature"]');
  await preview.getByRole('button', { name: 'Edit Lounge temp', exact: true }).hover();
  const loungeMenu = preview.getByRole('button', { name: 'More actions for Lounge temp' });
  await expect(loungeMenu).toBeVisible();
  const loungeBox = await loungePill.boundingBox();
  const loungeMenuBox = await loungeMenu.boundingBox();
  assert.ok(
    loungeMenuBox.y + loungeMenuBox.height / 2 <= loungeBox.y + 4,
    'the menu button sits on the pill corner, not over its value',
  );
  await page.mouse.move(5, 5);

  // A rejected save keeps the draft, shows the error, and a second save succeeds.
  await expect(page.getByText(/unsaved change/)).toBeVisible();
  await expect(saveButton).toBeEnabled();
  await saveButton.click();
  await expect(page.getByRole('alert').filter({ hasText: /newer dashboard/ })).toBeVisible();
  assert.equal(saveCount, 0, 'a conflicting save must not be recorded');
  await expect(page.getByText(/unsaved change/)).toBeVisible();
  await expect(preview.getByRole('button', { name: 'Edit Living Room Climate' })).toBeVisible();
  await expect(saveButton).toBeEnabled();
  await saveButton.click();
  await expect.poll(() => saveCount).toBe(1);
  await expect(page.getByText('All changes saved')).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: /newer dashboard/ })).toHaveCount(0);
  assert.equal(savedConfig.views[1].id.startsWith('view-'), true);
  assert.deepEqual(savedConfig.views[1].cards[0], {
    type: 'climate',
    entity: 'climate.living_room',
    temperatureUnit: '°F',
  });
  assert.deepEqual(savedConfig.views[1].badges[0], {
    type: 'temperature',
    entity: 'sensor.lounge_temperature',
    name: 'Lounge temp',
  });

  await viewTab('Home').click();
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: 'Duplicate' }).click();
  await expect(viewTab('Home copy')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab')).toHaveText(['Home', 'Home copy', 'Guest room']);
  // The view's name is edited in its dialog, opened by Rename.
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await expect(page.getByLabel('View name')).toHaveValue('Home copy');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: 'Delete view' }).click();
  await page
    .getByRole('alertdialog', { name: /Delete “Home copy”/ })
    .getByRole('button', { name: 'Delete view' })
    .click();

  await viewTab('Home').click();
  await page.getByRole('button', { name: 'View options' }).click();
  await page.getByRole('menuitem', { name: 'Delete view' }).click();
  const viewDeleteDialog = page.getByRole('alertdialog', { name: /Delete “Home”/ });
  await expect(viewDeleteDialog).toBeVisible();
  const destructive = viewDeleteDialog.getByRole('button', { name: 'Delete view' });
  const destructiveContrast = await contrastOf(destructive);
  assert.ok(destructiveContrast >= 4.5, `destructive contrast ${destructiveContrast} too low`);
  await destructive.click();
  await expect(viewTab('Guest room')).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'View options' }).click();
  await expect(page.getByRole('menuitem', { name: 'Delete view' })).toBeDisabled();
  await page.keyboard.press('Escape');

  // Dashboard settings join the draft immediately and show up in the JSON page and its Diff view.
  await sidebar('Dashboard settings').click();
  await expect(page.getByRole('heading', { name: 'Dashboard settings' })).toBeVisible();
  await page.getByLabel('Home timezone').fill('Europe/Warsaw');
  await sidebar('JSON import / export').click();
  await page.getByRole('tab', { name: 'Diff' }).click();
  const diffView = page.locator('[data-json-diff]');
  await expect(diffView).toBeVisible();
  await expect(
    diffView.locator('[data-diff-line="added"]').filter({ hasText: 'Europe/Warsaw' }),
  ).toBeVisible();
  await page.getByRole('tab', { name: 'Editor' }).click();
  const dashboardJson = page.getByRole('textbox', { name: 'Dashboard JSON' });
  const jsonEditor = page.locator('[data-json-editor]');
  const jsonActions = page.locator('[data-json-actions]');
  const appHeader = page.locator('header').first();
  await expect(page.getByText('Valid JSON', { exact: true })).toBeVisible();
  assert.equal(JSON.parse(await dashboardJson.inputValue()).timeZone, 'Europe/Warsaw');
  await dashboardJson.fill('{\n  "schemaVersion": 1,\n  "views": [],\n}');
  await expect(page.getByText('The JSON can not be applied')).toBeVisible();
  await expect(page.getByText('1 issue')).toBeVisible();
  const tallConfig = {
    ...savedConfig,
    timeZone: 'Europe/London',
    views: [
      {
        id: 'home',
        title: 'Home',
        badges: [],
        cards: Array.from({ length: 18 }, () => ({ type: 'clock', name: 'Clock' })),
      },
    ],
  };
  await page.setViewportSize({ width: 1440, height: 680 });
  await dashboardJson.fill(JSON.stringify(tallConfig, null, 2));
  await expect(page.getByText('Valid JSON', { exact: true })).toBeVisible();
  const headerBefore = await appHeader.boundingBox();
  const actionsBefore = await jsonActions.boundingBox();
  assert.ok(headerBefore && actionsBefore);
  assert.ok(actionsBefore.y + actionsBefore.height <= 682);
  assert.equal(
    await jsonEditor.evaluate((element) => element.scrollHeight > element.clientHeight),
    true,
  );
  await jsonEditor.evaluate((element) => {
    element.scrollTop = 180;
  });
  const headerAfter = await appHeader.boundingBox();
  const actionsAfter = await jsonActions.boundingBox();
  assert.ok(headerAfter && Math.abs(headerAfter.y - headerBefore.y) <= 1);
  assert.ok(actionsAfter && Math.abs(actionsAfter.y - actionsBefore.y) <= 1);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await dashboardJson.fill(JSON.stringify({ ...savedConfig, timeZone: 'Europe/London' }, null, 2));
  await sidebar('Editor').click();
  const jsonDialog = page.getByRole('alertdialog', { name: 'Unapplied JSON changes' });
  await expect(jsonDialog).toBeVisible();
  await jsonDialog.getByRole('button', { name: 'Validate and apply' }).click();
  await expect(page.getByText('Validated JSON applied')).toBeVisible();
  await viewTab('Guest room').click();

  // Editing happens in a dialog at every width; on a narrow window it fills the screen.
  await page.setViewportSize({ width: 900, height: 768 });
  await hoverCard(preview, 'Living Room Climate');
  await preview.getByRole('button', { name: 'Edit Living Room Climate' }).click();
  const inspector = page.getByRole('dialog');
  await expect(inspector).toBeVisible();
  // The dialog shows the card as the tablet draws it, without the editor's hover chrome.
  await expect(inspector.locator('[data-canvas-preview]')).toContainText('Living Room Climate');
  await expect(inspector.locator('[data-canvas-preview] [data-editor-card]')).toHaveCount(0);
  const displayName = inspector.getByLabel('Display name');
  const originalName = await displayName.inputValue();
  await displayName.fill('Cancelled rename');
  const editingEntity = inspector.getByLabel('Home Assistant entity');
  await editingEntity.click();
  await page.getByPlaceholder('Search climate by name or ID').fill('Living Room');
  await expect(page.getByRole('option', { name: /Living Room Climate/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(editingEntity).toHaveAttribute('aria-expanded', 'false');
  // The popover keeps its dismiss layer until its exit animation ends.
  await expect(page.getByPlaceholder('Search climate by name or ID')).toHaveCount(0);
  await expect(inspector).toBeVisible();
  // Escaping the picker must not reset or remount the inspector's other fields.
  await expect(displayName).toHaveValue('Cancelled rename');
  await displayName.fill(originalName);
  await page.keyboard.press('Escape');
  await expect(inspector).not.toBeVisible();
  await expect(preview.getByRole('button', { name: 'Edit Living Room Climate' })).toBeFocused();
  await expect(preview.getByRole('button', { name: 'Edit Living Room Climate' })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });

  await chooseMenuItem(preview, 'Living Room Climate', 'Delete');
  const deleteDialog = page.getByRole('alertdialog', { name: 'Delete this card?' });
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(preview.getByRole('button', { name: 'Select Living Room Climate' })).toBeVisible();
  await page.screenshot({ path: join(tmpdir(), 'everdash-admin.png'), fullPage: true });
  assert.ok(previewCount > 0, 'preview snapshot endpoint was not called');
  await page.close();

  // A new card is a card of the draft from the moment it is added: it shows in the canvas with
  // a hint, and saving is blocked (with a message) until it is finished or removed.
  const savesBefore = saveCount;
  const pendingPage = await openPage({ width: 1440, height: 1000 });
  await expect(pendingPage.getByRole('tab', { name: 'Guest room' })).toBeVisible();
  await pendingPage.getByRole('button', { name: '+ View' }).click();
  await addCard(pendingPage, 'Climate');
  await expect(pendingPage.getByRole('button', { name: 'Add card', exact: true })).toBeDisabled();
  await expect(pendingPage.locator('[data-canvas-preview]')).toContainText('New climate');
  await expect(
    pendingPage.locator('[data-canvas-island]').getByText('Choose an entity'),
  ).toBeVisible();
  await expect(pendingPage.getByText('Finish or remove the new card before saving.')).toBeVisible();
  // Closing the dialog leaves the new card in the draft, with saving blocked.
  await pendingPage.keyboard.press('Escape');
  await expect(pendingPage.getByRole('dialog')).toHaveCount(0);
  await expect(pendingPage.getByRole('button', { name: 'Select New climate' })).toBeVisible();
  // Clicking the card opens its editor again.
  await pendingPage.getByRole('button', { name: 'Select New climate' }).click();
  await expect(pendingPage.getByRole('dialog')).toBeVisible();
  await pendingPage.keyboard.press('Escape');
  await expect(pendingPage.getByRole('dialog')).toHaveCount(0);
  const pendingSave = pendingPage.getByRole('button', { name: 'Save', exact: true });
  await expect(pendingSave).toBeDisabled();
  // The new card has the same hover chrome as any card; Duplicate is not offered for it.
  await openCardMenu(pendingPage, 'New climate');
  await expect(pendingPage.getByRole('menuitem', { name: 'Duplicate' })).toBeDisabled();
  await expect(pendingPage.getByRole('menuitem', { name: 'Delete' })).toBeEnabled();
  await pendingPage.getByRole('menuitem', { name: 'Delete' }).click();
  // A card that was only just added is removed at once, like Cancel; there is nothing to confirm.
  await expect(pendingPage.getByRole('alertdialog')).toHaveCount(0);
  await expect(pendingPage.getByRole('button', { name: 'Select New climate' })).toHaveCount(0);
  await expect(pendingPage.getByText('Finish or remove the new card')).toHaveCount(0);
  await expect(pendingSave).toBeEnabled();
  assert.equal(saveCount, savesBefore, 'nothing was saved');
  await pendingPage.close();

  // The sidebar follows the window: open on wide windows, an icon rail on narrow ones, and a
  // manual toggle holds until the width next crosses the breakpoint.
  const sidebarPage = await openPage({ width: 1440, height: 900 });
  const sidebarRoot = sidebarPage.locator('[data-slot="sidebar"]');
  await expect(sidebarRoot).toHaveAttribute('data-state', 'expanded');
  await sidebarPage.setViewportSize({ width: 1000, height: 900 });
  await expect(sidebarRoot).toHaveAttribute('data-state', 'collapsed');
  await sidebarPage.getByRole('button', { name: 'Expand sidebar' }).click();
  await expect(sidebarRoot).toHaveAttribute('data-state', 'expanded');
  await sidebarPage.setViewportSize({ width: 900, height: 900 });
  await expect(sidebarRoot).toHaveAttribute('data-state', 'expanded');
  await sidebarPage.setViewportSize({ width: 1440, height: 900 });
  await expect(sidebarRoot).toHaveAttribute('data-state', 'expanded');
  await sidebarPage.setViewportSize({ width: 1000, height: 900 });
  await expect(sidebarRoot).toHaveAttribute('data-state', 'collapsed');
  await sidebarPage.close();

  // A weather card is one or two rows high; two is the default and is not written to the config.
  savedConfig = {
    schemaVersion: 1,
    views: [
      {
        id: 'home',
        title: 'Home',
        cards: [{ type: 'weather', entity: 'weather.home', name: 'Forecast' }],
        badges: [],
      },
    ],
  };
  const rowsPage = await openPage({ width: 1440, height: 900 });
  await rowsPage.getByRole('button', { name: 'Select Forecast', exact: true }).click();
  const rowsField = rowsPage.getByRole('group', { name: 'Rows', exact: true });
  await expect(rowsField.getByRole('button', { name: '2 rows' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await rowsField.getByRole('button', { name: '1 row', exact: true }).click();
  await rowsPage.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
  await rowsPage.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => savedConfig.views[0].cards[0].rows).toBe(1);
  await rowsPage.getByRole('button', { name: 'Select Forecast', exact: true }).click();
  await rowsField.getByRole('button', { name: '2 rows' }).click();
  await rowsPage.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
  await rowsPage.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => 'rows' in savedConfig.views[0].cards[0]).toBe(false);
  await rowsPage.getByRole('combobox', { name: 'Preview viewport' }).click();
  await rowsPage.getByRole('option', { name: /Hallway iPhone/ }).click();
  const weatherCard = rowsPage.locator('[data-card="weather"]');
  const currentBlock = weatherCard.locator('strong', { hasText: '6.3°C' });
  const detailsList = weatherCard.locator('ul');
  const currentBox = await currentBlock.boundingBox();
  const detailsBox = await detailsList.boundingBox();
  assert.ok(
    detailsBox.y >= currentBox.y + currentBox.height - 2,
    'weather details must stack under current conditions on phone-sized previews',
  );
  await rowsPage.getByRole('button', { name: 'Portrait', exact: true }).click();
  // A new section opens its dialog to be named; each one is closed before the next.
  for (let added = 0; added < 3; added += 1) {
    await rowsPage.getByRole('button', { name: '+ Section' }).click();
    await expect(rowsPage.getByRole('dialog')).toBeVisible();
    await rowsPage.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
    await expect(rowsPage.getByRole('dialog')).toHaveCount(0);
  }
  const rowsFrame = rowsPage.locator('[data-preview-viewport]');
  await expect
    .poll(() => rowsFrame.evaluate((element) => element.scrollHeight > element.clientHeight))
    .toBe(true);
  assert.equal(
    await rowsFrame.evaluate((element) => {
      element.scrollTop = 40;
      return element.scrollTop > 0 && element.clientHeight === 390;
    }),
    true,
  );
  await rowsPage.close();

  // The editor dialog: any card type, a preview that follows size and state, and a Cancel that
  // puts everything back.
  savedConfig = {
    schemaVersion: 1,
    views: [
      {
        id: 'home',
        title: 'Home',
        cards: [
          { type: 'weather', entity: 'weather.home', name: 'Forecast' },
          { type: 'light', entity: 'light.kitchen', name: 'Kitchen' },
          { type: 'clock' },
        ],
        badges: [],
      },
    ],
  };
  const dialogPage = await openPage({ width: 1440, height: 1000 });
  const editor = dialogPage.getByRole('dialog');
  const editorSave = dialogPage.getByRole('button', { name: 'Save', exact: true });
  const editorButton = (name) => editor.getByRole('button', { name, exact: true });
  const clockLayer = dialogPage.getByRole('button', { name: 'Select Time and date', exact: true });

  // The preview shows the share of the row the card takes without scaling.
  await dialogPage.getByRole('button', { name: 'Select Forecast', exact: true }).click();
  const forecast = editor.locator('[data-canvas-preview] [data-card="weather"]');
  const previewScroll = editor.locator('[data-preview-scroll]');
  const sizes = editor.getByRole('group', { name: 'Size', exact: true });
  await sizes.getByRole('button', { name: '1/1', exact: true }).click();
  await expect(forecast).toBeVisible();
  // Cards stay at their natural size and scroll inside the preview area when wider than the pane.
  const widthReduction = () =>
    forecast.evaluate((element) => element.offsetWidth - element.getBoundingClientRect().width);
  const horizontalOverflow = () =>
    previewScroll.evaluate((element) => element.scrollWidth - element.clientWidth);
  await expect.poll(widthReduction).toBeCloseTo(0, 0);
  await expect.poll(horizontalOverflow).toBeGreaterThan(20);
  const scrolledLeft = await previewScroll.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;

    return element.scrollLeft;
  });
  expect(scrolledLeft).toBeGreaterThan(20);
  const fullWidth = (await forecast.boundingBox()).width;
  await sizes.getByRole('button', { name: '1/4', exact: true }).click();
  await expect.poll(async () => (await forecast.boundingBox()).width).toBeLessThan(fullWidth / 2);
  await expect.poll(widthReduction).toBeCloseTo(0, 0);
  await expect.poll(horizontalOverflow).toBeLessThanOrEqual(0);
  await editorButton('Cancel').click();
  await expect(editor).toHaveCount(0);
  await expect(editorSave).toBeDisabled();

  // The preview can show the card on, off or unavailable; the page behind is untouched.
  await dialogPage.getByRole('button', { name: 'Select Kitchen', exact: true }).click();
  await expect(editor.getByText('Show as')).toBeVisible();
  await editorButton('Unavailable').click();
  await expect(editor.locator('[data-canvas-preview]')).toContainText(/unavailable/i);
  await editorButton('On').click();
  await expect(editor.locator('[data-canvas-preview]')).not.toContainText(/unavailable/i);
  await editorButton('Live').click();
  // Only the form scrolls, never the icon list inside it.
  const iconList = editor
    .locator('button[data-icon]')
    .first()
    .locator('xpath=ancestor::*[@role="presentation"]');
  expect(await iconList.evaluate((element) => getComputedStyle(element).overflowY)).toBe('visible');

  // Cancel puts back every change made since the dialog opened.
  await editor.getByLabel('Display name').fill('Changed');
  await expect(dialogPage.getByText('Changed').first()).toBeAttached();
  await editorButton('Cancel').click();
  await expect(editor).toHaveCount(0);
  await expect(editorSave).toBeDisabled();
  await dialogPage.getByRole('button', { name: 'Select Kitchen', exact: true }).click();
  await expect(editor.getByLabel('Display name')).toHaveValue('Kitchen');

  // Any card can change type; one that needs an entity cannot be left without one.
  await editor.getByRole('combobox', { name: 'Card type' }).click();
  await dialogPage.getByRole('option', { name: /^Climate/ }).click();
  await expect(editorButton('Done')).toBeDisabled();
  // The card keeps its name and is drawn as a new climate card until an entity is chosen.
  await expect(editor.locator('[data-canvas-preview] [data-card="climate"]')).toBeVisible();
  await editorButton('Cancel').click();
  await expect(editorSave).toBeDisabled();
  await expect(
    dialogPage.getByRole('button', { name: 'Select Kitchen', exact: true }),
  ).toBeVisible();

  // A card without an entity, such as the clock, changes type too.
  await clockLayer.click();
  await expect(editor.getByRole('combobox', { name: 'Card type' })).toBeEnabled();
  await editor.getByRole('combobox', { name: 'Card type' }).click();
  await dialogPage.getByRole('option', { name: /^Light/ }).click();
  await expect(editorButton('Done')).toBeDisabled();
  await editorButton('Cancel').click();
  await expect(editorSave).toBeDisabled();
  await expect(clockLayer).toBeVisible();
  await dialogPage.close();

  // Badges are edited like cards: click to edit, a ⋮ menu, and drag and drop to reorder.
  savedConfig = {
    schemaVersion: 1,
    views: [
      {
        id: 'home',
        title: 'Home',
        cards: [],
        badges: ['Alpha', 'Bravo', 'Charlie'].map((name) => ({
          type: 'temperature',
          entity: 'sensor.lounge_temperature',
          name,
        })),
      },
    ],
  };
  const badgePage = await openPage({ width: 1440, height: 900 });
  const badgeNames = () =>
    badgePage
      .locator('[data-editor-badge] [data-editor-select]')
      .evaluateAll((layers) =>
        layers.map((layer) => layer.getAttribute('aria-label').replace('Edit ', '')),
      );
  const badgeLayer = (name) =>
    badgePage.getByRole('button', { exact: true, name: `Edit ${name}` }).first();
  const openBadgeMenu = async (name) => {
    await badgeLayer(name).hover();
    await badgePage
      .getByRole('button', { exact: true, name: `More actions for ${name}` })
      .first()
      .click();
  };
  const chooseBadgeItem = async (name, item) => {
    await openBadgeMenu(name);
    await badgePage.getByRole('menuitem', { exact: true, name: item }).click();
  };
  await expect.poll(badgeNames).toEqual(['Alpha', 'Bravo', 'Charlie']);
  await badgeLayer('Bravo').click();
  await expect(badgePage.getByLabel('Display name')).toHaveValue('Bravo');
  await badgePage.keyboard.press('Escape');
  await expect(badgePage.getByRole('dialog')).toHaveCount(0);

  await chooseBadgeItem('Alpha', 'Move later');
  await expect.poll(badgeNames).toEqual(['Bravo', 'Alpha', 'Charlie']);
  await openBadgeMenu('Bravo');
  await expect(badgePage.getByRole('menuitem', { name: 'Move earlier' })).toBeDisabled();
  await badgePage.keyboard.press('Escape');

  const charlie = center(await badgeLayer('Charlie').boundingBox());
  const first = await badgeLayer('Bravo').boundingBox();
  await dragTo(badgePage, charlie, { x: first.x + 6, y: first.y + first.height / 2 });
  await expect.poll(badgeNames).toEqual(['Charlie', 'Bravo', 'Alpha']);

  await chooseBadgeItem('Alpha', 'Duplicate');
  await expect.poll(badgeNames).toEqual(['Charlie', 'Bravo', 'Alpha', 'Alpha']);

  await chooseBadgeItem('Bravo', 'Delete');
  const badgeDialog = badgePage.getByRole('alertdialog', { name: 'Delete this badge?' });
  await expect(badgeDialog).toBeVisible();
  await badgeDialog.getByRole('button', { name: 'Delete badge' }).click();
  await expect.poll(badgeNames).toEqual(['Charlie', 'Alpha', 'Alpha']);

  await badgePage.getByRole('button', { name: 'Save', exact: true }).click();
  await expect
    .poll(() => savedConfig.views[0].badges.map((badge) => badge.name))
    .toEqual(['Charlie', 'Alpha', 'Alpha']);
  await badgePage.close();

  // Sections, hover chrome and SortableJS drag and drop.
  const shots = process.env.EVERDASH_SMOKE_SHOTS;
  const screenshot = async (target, name) => {
    if (shots) {
      await target.screenshot({ path: join(shots, name), fullPage: true });
    }
  };
  savedConfig = structuredClone(sectionConfig);
  const cardsSavedBefore = cardTotal(savedConfig);
  // Tall enough that every drop target is on screen, since the pointer cannot leave the viewport.
  const sectionPage = await openPage({ width: 1440, height: 1500 });
  const sectionArea = (id) => sectionPage.locator(`section[aria-labelledby="section-home-${id}"]`);
  const headings = () => sectionPage.locator('h2[id^="section-home-"]').allTextContents();
  const ghost = sectionPage.locator('[class*="_ghost_"]');
  const lifted = sectionPage.locator('[class*="_lifted_"]');
  const selectLayer = (name) =>
    sectionPage.getByRole('button', { name: `Select ${name}`, exact: true });
  const layerCenter = async (name) => center(await selectLayer(name).boundingBox());
  const saveSections = sectionPage.getByRole('button', { name: 'Save', exact: true });
  await expect(selectLayer('Hall temp')).toBeVisible();
  assert.deepEqual(await headings(), ['Kitchen', 'Garden']);
  await expect(sectionArea('garden').getByText(/No cards in this section yet/)).toBeVisible();
  // An empty area is a visible drop zone with a height of its own.
  const gardenList = sectionPage.locator('[data-editor-area="garden"]');
  assert.ok((await gardenList.boundingBox()).height >= 80, 'an empty area keeps a drop zone');
  await screenshot(sectionPage, 'admin-sections.png');
  // A section heading shows a drag handle, a pencil and a ⋮ menu on hover.
  await sectionPage.getByRole('button', { name: 'Select section Garden', exact: true }).hover();
  await expect(
    sectionPage.getByRole('button', { name: 'Drag section Garden', exact: true }),
  ).toBeVisible();
  await expect(
    sectionPage.getByRole('button', { name: 'Edit section Garden', exact: true }),
  ).toBeVisible();
  await screenshot(sectionPage, 'admin-section-hover.png');

  // Hover chrome: a pencil and ⋮ in the card's top right corner, found by aria-label. It is
  // hidden until the card is hovered, focused or selected.
  await sectionPage.mouse.move(700, 20);
  await expect(
    cardCell(sectionPage, 'Hall temp').locator('[data-editor-nodrag]').first(),
  ).toHaveCSS('opacity', '0');
  await hoverCard(sectionPage, 'Hall temp');
  await expect(
    cardCell(sectionPage, 'Hall temp').locator('[data-editor-nodrag]').first(),
  ).toHaveCSS('opacity', '1');
  await expect(
    sectionPage.getByRole('button', { name: 'Edit Hall temp', exact: true }),
  ).toBeVisible();
  const pencil = await sectionPage
    .getByRole('button', { name: 'Edit Hall temp', exact: true })
    .boundingBox();
  const hallBox = await selectLayer('Hall temp').boundingBox();
  assert.ok(pencil.x > hallBox.x + hallBox.width / 2, 'the pencil is on the right of the card');
  assert.ok(pencil.y < hallBox.y + hallBox.height / 3, 'the pencil is at the top of the card');
  await screenshot(sectionPage, 'admin-card-hover.png');

  // The ⋮ menu: keyboard accessible, with Move to section because the view has sections.
  await openCardMenu(sectionPage, 'Hall temp');
  const menuButton = sectionPage.getByRole('button', {
    name: 'More actions for Hall temp',
    exact: true,
  });
  await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
  await expect(sectionPage.getByRole('menuitem')).toHaveText([
    'Edit',
    'Move to section',
    'Start on new row',
    'Move earlier',
    'Move later',
    'Duplicate',
    'Delete',
  ]);
  await expect(sectionPage.getByRole('menuitem', { name: 'Edit', exact: true })).toBeFocused();
  await sectionPage.keyboard.press('ArrowDown');
  await expect(sectionPage.getByRole('menuitem', { name: 'Move to section' })).toBeFocused();
  await sectionPage.keyboard.press('Enter');
  await expect(sectionPage.getByRole('menuitem')).toContainText([
    'Edit',
    'Move to section',
    'No section',
    'Kitchen',
    'Garden',
    'Start on new row',
    'Move earlier',
    'Move later',
    'Duplicate',
    'Delete',
  ]);
  // The card's own section is marked and cannot be picked again.
  await expect(sectionPage.getByRole('menuitem', { name: 'No section' })).toBeDisabled();
  await screenshot(sectionPage, 'admin-card-menu.png');
  await sectionPage.keyboard.press('Escape');
  await expect(sectionPage.getByRole('menu')).toHaveCount(0);
  await expect(menuButton).toBeFocused();
  // A press anywhere outside closes the menu as well.
  await openCardMenu(sectionPage, 'Hall temp');
  await expect(sectionPage.getByRole('menu')).toBeVisible();
  await sectionPage.mouse.click(1000, 60);
  await expect(sectionPage.getByRole('menu')).toHaveCount(0);
  // The menu sits above the cards after it, and is not clipped by the card.
  await openCardMenu(sectionPage, 'Living Room Climate');
  const climateMenu = sectionPage.getByRole('menu');
  const menuBox = await climateMenu.boundingBox();
  const middle = center(menuBox);
  const topmost = await sectionPage.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest('[role="menu"]') !== null,
    middle,
  );
  assert.ok(topmost, 'the open menu must be the topmost layer where it is drawn');
  await sectionPage.keyboard.press('Escape');

  // A click without movement opens the card in its editor dialog.
  await selectLayer('Hall temp').click();
  await expect(sectionPage.getByLabel('Display name')).toHaveValue('Hall temp');
  await sectionPage.keyboard.press('Escape');
  await expect(sectionPage.getByRole('dialog')).toHaveCount(0);

  // Dragging the whole card: a placeholder shows where it will land, the card follows the pointer.
  await dragTo(
    sectionPage,
    await layerCenter('Hall temp'),
    {
      x: (await gardenList.boundingBox()).x + 120,
      y: (await gardenList.boundingBox()).y + 40,
    },
    { release: false },
  );
  await expect(lifted).toHaveCount(1);
  await expect(ghost).toHaveCount(1);
  await expect(sectionArea('garden').getByText('Drop here')).toBeVisible();
  const ghostBox = await ghost.boundingBox();
  const gardenBox = await gardenList.boundingBox();
  assert.ok(
    ghostBox.x >= gardenBox.x - 1 && ghostBox.y >= gardenBox.y - 1,
    'the placeholder is where the card will land',
  );
  assert.ok(ghostBox.width < gardenBox.width / 2, 'the placeholder is card sized');
  await screenshot(sectionPage, 'admin-drag.png');
  await sectionPage.mouse.up();
  await expect(
    sectionArea('garden').getByRole('button', { name: 'Select Hall temp' }),
  ).toBeVisible();
  assert.deepEqual(await areaNames(sectionPage, 'garden'), ['Hall temp']);
  assert.deepEqual(await areaNames(sectionPage, ''), ['Living Room Climate']);
  await expect(ghost).toHaveCount(0);
  await expect(lifted).toHaveCount(0);
  // The drop does not open the editor for the card that moved.
  await expect(sectionPage.getByRole('dialog')).toHaveCount(0);

  // Dropping before a card in another section puts the card ahead of it.
  const lounge = await selectLayer('Lounge').boundingBox();
  await dragTo(sectionPage, await layerCenter('Hall temp'), {
    x: lounge.x + 24,
    y: lounge.y + lounge.height / 2,
  });
  assert.deepEqual(await areaNames(sectionPage, 'kitchen'), ['Hall temp', 'Lounge']);
  assert.deepEqual(await areaNames(sectionPage, 'garden'), []);
  await expect(sectionArea('garden').getByText(/No cards in this section yet/)).toBeVisible();
  await expect(sectionPage.getByRole('dialog')).toHaveCount(0);

  // Reordering inside a list: onto the far side of the neighbour.
  const neighbour = await selectLayer('Lounge').boundingBox();
  await dragTo(sectionPage, await layerCenter('Hall temp'), {
    x: neighbour.x + neighbour.width - 24,
    y: neighbour.y + neighbour.height / 2,
  });
  assert.deepEqual(await areaNames(sectionPage, 'kitchen'), ['Lounge', 'Hall temp']);

  // The menu moves a card to a section, or out of every section, and earlier or later.
  await chooseMenuItem(sectionPage, 'Hall temp', 'Move to section');
  await sectionPage.getByRole('menuitem', { name: 'Garden', exact: true }).click();
  assert.deepEqual(await areaNames(sectionPage, 'garden'), ['Hall temp']);
  await openCardMenu(sectionPage, 'Hall temp');
  await sectionPage.getByRole('menuitem', { name: 'Move to section' }).click();
  await sectionPage.getByRole('menuitem', { name: 'No section' }).click();
  assert.deepEqual(await areaNames(sectionPage, ''), ['Living Room Climate', 'Hall temp']);
  await chooseMenuItem(sectionPage, 'Hall temp', 'Move earlier');
  assert.deepEqual(await areaNames(sectionPage, ''), ['Hall temp', 'Living Room Climate']);
  await chooseMenuItem(sectionPage, 'Hall temp', 'Move later');
  assert.deepEqual(await areaNames(sectionPage, ''), ['Living Room Climate', 'Hall temp']);

  // Duplicate puts a copy right after the card and selects it, without opening the editor.
  await chooseMenuItem(sectionPage, 'Lounge', 'Duplicate');
  assert.deepEqual(await areaNames(sectionPage, 'kitchen'), ['Lounge', 'Lounge']);
  await expect(sectionPage.getByRole('dialog')).toHaveCount(0);
  const lounges = sectionPage.getByRole('button', { name: 'Select Lounge', exact: true });
  await expect(lounges.nth(1)).toHaveAttribute('aria-pressed', 'true');
  // Delete goes through the existing confirmation, which can be cancelled.
  await lounges.nth(1).hover();
  await sectionPage.getByRole('button', { name: 'More actions for Lounge' }).nth(1).click();
  await sectionPage.getByRole('menuitem', { name: 'Delete' }).click();
  const cardDialog = sectionPage.getByRole('alertdialog', { name: 'Delete this card?' });
  await expect(cardDialog).toBeVisible();
  await cardDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(lounges).toHaveCount(2);
  await lounges.nth(1).hover();
  await sectionPage.getByRole('button', { name: 'More actions for Lounge' }).nth(1).click();
  await sectionPage.getByRole('menuitem', { name: 'Delete' }).click();
  await sectionPage.getByRole('alertdialog').getByRole('button', { name: 'Delete card' }).click();
  await expect(lounges).toHaveCount(1);

  // A card started in a section is a card of that section, with the same chrome and drag.
  await sectionPage.getByRole('button', { name: 'Add card to Garden' }).click();
  await expect(sectionPage.getByRole('combobox', { name: 'Section' })).toContainText('Garden');
  await sectionPage.keyboard.press('Escape');
  await expect(sectionPage.getByRole('dialog')).toHaveCount(0);
  await expect(
    sectionArea('garden').getByRole('button', { name: 'Select New light' }),
  ).toBeVisible();
  await expect(
    sectionPage.locator('[data-canvas-island]').getByText('Choose an entity'),
  ).toBeVisible();
  await expect(saveSections).toBeDisabled();
  await expect(sectionPage.getByText('Finish or remove the new card before saving.')).toBeVisible();
  await screenshot(sectionPage, 'admin-pending-card.png');
  // Drag it into Kitchen, ahead of Lounge: it stays selected, and still new.
  const loungeNow = await selectLayer('Lounge').boundingBox();
  await dragTo(sectionPage, await layerCenter('New light'), {
    x: loungeNow.x + 24,
    y: loungeNow.y + loungeNow.height / 2,
  });
  assert.deepEqual(await areaNames(sectionPage, 'kitchen'), ['New light', 'Lounge']);
  assert.deepEqual(await areaNames(sectionPage, 'garden'), []);
  // A click right after a drop is ignored (a guard against the drag's own click), so wait it out.
  await sectionPage.waitForTimeout(300);
  await selectLayer('New light').click();
  await expect(sectionPage.getByRole('combobox', { name: 'Section' })).toContainText('Kitchen');
  await expect(sectionPage.getByRole('button', { name: 'Add card', exact: true })).toBeDisabled();
  await sectionPage.keyboard.press('Escape');
  await expect(sectionPage.getByRole('dialog')).toHaveCount(0);
  await expect(saveSections).toBeDisabled();
  // Acting on other cards never makes it disappear.
  await chooseMenuItem(sectionPage, 'Hall temp', 'Move earlier');
  await chooseMenuItem(sectionPage, 'Lounge', 'Duplicate');
  assert.deepEqual(await areaNames(sectionPage, 'kitchen'), ['New light', 'Lounge', 'Lounge']);
  await sectionPage.getByRole('button', { name: 'Select Lounge', exact: true }).nth(1).hover();
  await sectionPage.getByRole('button', { name: 'More actions for Lounge' }).nth(1).click();
  await sectionPage.getByRole('menuitem', { name: 'Delete' }).click();
  await sectionPage.getByRole('alertdialog').getByRole('button', { name: 'Delete card' }).click();
  assert.deepEqual(await areaNames(sectionPage, 'kitchen'), ['New light', 'Lounge']);
  // Its ⋮ Delete removes it, as Cancel does, without a dialog.
  await chooseMenuItem(sectionPage, 'New light', 'Delete');
  await expect(sectionPage.getByRole('alertdialog')).toHaveCount(0);
  assert.deepEqual(await areaNames(sectionPage, 'kitchen'), ['Lounge']);
  await expect(saveSections).toBeDisabled();
  await expect(sectionPage.getByText('Finish or remove the new card')).toHaveCount(0);
  // The inspector's Cancel removes a new card too.
  await sectionPage.getByRole('button', { name: 'Add card to Garden' }).click();
  await expect(sectionPage.locator('[aria-label="Select New light"]').first()).toBeAttached();
  await sectionPage.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(sectionPage.getByRole('button', { name: 'Select New light' })).toHaveCount(0);
  // And it can be finished: pick an entity, press Add card, and the gate lifts.
  await sectionPage.getByRole('button', { name: 'Add card to Garden' }).click();
  await sectionPage.getByLabel('Home Assistant entity').click();
  await sectionPage.getByPlaceholder('Search light by name or ID').fill('Kitchen');
  await sectionPage.getByRole('option', { name: /Kitchen Lights/ }).click();
  await sectionPage.getByRole('button', { name: 'Add card', exact: true }).click();
  await expect(
    sectionArea('garden').getByRole('button', { name: 'Select light.kitchen' }),
  ).toBeVisible();
  await expect(
    sectionPage.locator('[data-canvas-island]').getByText('Choose an entity'),
  ).toHaveCount(0);

  // Sections: add one, which is named in the inspector, which takes focus.
  await sectionPage.getByRole('button', { name: '+ Section' }).click();
  const sectionName = sectionPage.getByLabel('Section name');
  await expect(sectionName).toBeFocused();
  await expect(sectionName).toHaveValue('New section');
  await sectionName.fill('');
  await expect(sectionPage.getByText('Give the section a name.')).toBeVisible();
  await expect(sectionPage.getByText('This dashboard has problems')).toHaveCount(0);
  await expect(
    sectionPage.locator('button[aria-label="Edit section Untitled section"]'),
  ).toBeVisible();
  await expect(sectionPage.locator('button[aria-label="Select Lounge"]').first()).toBeVisible();
  await sectionName.fill('Evening');
  await expect(sectionPage.locator('button[aria-label="Edit section Evening"]')).toBeVisible();
  assert.deepEqual(await headings(), ['Kitchen', 'Garden', 'Evening']);
  await sectionPage.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
  await expect(sectionPage.getByRole('dialog')).toHaveCount(0);

  // A section heading has a pencil, a drag handle and a ⋮ menu on hover.
  const sectionMenu = async (name, item) => {
    await sectionPage.getByRole('button', { name: `Select section ${name}`, exact: true }).hover();
    await sectionPage
      .getByRole('button', { name: `More actions for section ${name}`, exact: true })
      .click();
    await sectionPage.getByRole('menuitem', { name: item, exact: true }).click();
  };
  await sectionPage.getByRole('button', { name: 'Select section Evening', exact: true }).hover();
  await sectionPage
    .getByRole('button', { name: 'More actions for section Evening', exact: true })
    .click();
  await expect(sectionPage.getByRole('menuitem')).toHaveText([
    'Rename',
    'Move up',
    'Move down',
    'Delete',
  ]);
  await expect(sectionPage.getByRole('menuitem', { name: 'Move down' })).toBeDisabled();
  await screenshot(sectionPage, 'admin-section-menu.png');
  await sectionPage.getByRole('menuitem', { name: 'Move up' }).click();
  assert.deepEqual(await headings(), ['Kitchen', 'Evening', 'Garden']);
  await expect(
    sectionPage.getByRole('button', { name: 'Edit section Kitchen', exact: true }),
  ).toBeVisible();

  // Rename from the menu selects the section and puts the cursor in its name.
  await sectionMenu('Kitchen', 'Rename');
  await expect(sectionName).toBeFocused();
  await expect(sectionName).toHaveValue('Kitchen');
  await sectionPage.keyboard.press('Escape');
  await expect(sectionPage.getByRole('dialog')).toHaveCount(0);

  // Sections are reordered by dragging the handle in the heading.
  await sectionPage.getByRole('button', { name: 'Select section Kitchen', exact: true }).hover();
  const handle = sectionPage.getByRole('button', { name: 'Drag section Kitchen', exact: true });
  const garden = await sectionArea('garden').boundingBox();
  await dragTo(sectionPage, center(await handle.boundingBox()), {
    x: garden.x + 200,
    y: garden.y + garden.height - 10,
  });
  assert.deepEqual(await headings(), ['Evening', 'Garden', 'Kitchen']);
  assert.deepEqual(await areaNames(sectionPage, 'kitchen'), ['Lounge']);

  // Deleting a section with cards asks what to do with them.
  await sectionMenu('Kitchen', 'Delete');
  const sectionDialog = sectionPage.getByRole('alertdialog', { name: 'Delete this section?' });
  await expect(sectionDialog).toBeVisible();
  await expect(
    sectionDialog.getByRole('button', { name: 'Delete section and cards' }),
  ).toBeVisible();
  await sectionDialog.getByRole('button', { name: 'Keep cards' }).click();
  await expect(sectionPage.getByRole('button', { name: 'Edit section Kitchen' })).toHaveCount(0);
  await expect(selectLayer('Lounge')).toBeVisible();
  assert.deepEqual(await headings(), ['Evening', 'Garden']);

  // Save, then check the saved JSON and its round trip through the JSON page.
  await expect(saveSections).toBeEnabled();
  await saveSections.click();
  await expect.poll(() => saveCount).toBeGreaterThan(savesBefore);
  assert.equal(
    savedConfig.views[0].cards.some((card) => card.incomplete),
    false,
  );
  assert.deepEqual(
    savedConfig.views[0].sections.map((section) => [
      section.id.startsWith('section-') ? 'new' : section.id,
      section.title,
      section.cards.map((card) => card.name ?? card.entity),
    ]),
    [
      ['new', 'Evening', []],
      ['garden', 'Garden', ['light.kitchen']],
    ],
  );
  assert.deepEqual(
    savedConfig.views[0].cards.map((card) => card.name ?? card.type),
    ['Hall temp', 'climate', 'Lounge'],
  );
  assert.equal(cardTotal(savedConfig), cardsSavedBefore + 1);
  await sectionPage.getByRole('button', { name: 'JSON import / export', exact: true }).click();
  const sectionJson = sectionPage.getByRole('textbox', { name: 'Dashboard JSON' });
  const exported = JSON.parse(await sectionJson.inputValue());
  assert.deepEqual(exported.views[0].sections, savedConfig.views[0].sections);
  exported.views[0].sections[1].title = 'Terrace';
  await sectionJson.fill(JSON.stringify(exported, null, 2));
  await sectionPage.getByRole('button', { name: 'Editor', exact: true }).click();
  await sectionPage
    .getByRole('alertdialog', { name: 'Unapplied JSON changes' })
    .getByRole('button', { name: 'Validate and apply' })
    .click();
  await expect(sectionPage.getByRole('button', { name: 'Edit section Terrace' })).toBeVisible();
  await sectionPage.close();
  savedConfig = structuredClone(config);

  // Sizes are honest in the preview too: it follows its own width, exactly as the tablet does.
  savedConfig = {
    schemaVersion: 1,
    views: [
      {
        id: 'home',
        title: 'Home',
        badges: [],
        cards: [
          { type: 'clock', name: 'Quarter one' },
          { type: 'clock', name: 'Quarter two' },
          { type: 'clock', name: 'Quarter three' },
          { type: 'clock', name: 'Half one', size: 'half' },
          { type: 'clock', name: 'Half two', size: 'half' },
          { type: 'clock', name: 'Full row', size: 'full' },
        ],
      },
    ],
  };
  const widthPage = await openPage({ width: 1440, height: 1000 });
  await expect(widthPage.getByRole('button', { name: 'Select Full row' })).toBeVisible();
  const clockBoxes = () =>
    widthPage.locator('[data-editor-area=""] [data-editor-card]').evaluateAll((cells) =>
      cells.map((cell) => ({
        y: Math.round(cell.getBoundingClientRect().y),
        w: cell.getBoundingClientRect().width,
      })),
    );
  const seen = new Set();
  for (const width of [1440, 1280, 1100]) {
    await widthPage.setViewportSize({ width, height: 1000 });
    await widthPage.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    const [one, two, three, halfOne, halfTwo, full] = await clockBoxes();
    const row = full.w;
    const rule = expectedQuarter(row);

    seen.add(rule);

    if (typeof rule === 'number') {
      assert.ok(one.y === two.y && two.y === three.y, `${width}: quarters share a row`);
      assert.ok(
        Math.abs(one.w * rule + 16 * (rule - 1) - row) <= 2,
        `${width}: a quarter is 1/${rule} of the row, as wide as a tile`,
      );
      assert.ok(one.w >= 185, `${width}: a quarter is at least 185px wide`);
      assert.ok(halfOne.y === halfTwo.y, `${width}: halves share a row`);
      assert.ok(Math.abs(halfOne.w * 2 + 16 - row) <= 2, `${width}: a half is a half`);
    } else if (rule === 'half') {
      // The quarters became halves, and the halves stay halves, so all five flow two to a row.
      for (const card of [one, two, three, halfOne, halfTwo]) {
        assert.ok(Math.abs(card.w * 2 + 16 - row) <= 2, `${width}: a collapsed quarter is a half`);
      }
    } else {
      assert.ok(Math.abs(one.w - row) <= 2, `${width}: a narrow preview gives each card the row`);
    }
  }
  assert.ok(seen.has(4) || seen.has(3), 'the wide preview shows true quarters');
  await widthPage.setViewportSize({ width: 1440, height: 1000 });
  await widthPage.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await screenshot(widthPage, 'admin-widths.png');
  await widthPage.close();
  savedConfig = structuredClone(config);

  // An invalid stored dashboard lists its problems in the canvas area.
  serveInvalidConfig = true;
  const invalidPage = await openPage({ width: 1440, height: 1000 });
  const canvasAlert = invalidPage
    .getByRole('alert')
    .filter({ hasText: 'This dashboard has problems' });
  await expect(canvasAlert).toBeVisible();
  await expect(canvasAlert.getByRole('listitem').first()).toBeVisible();
  await expect(invalidPage.getByText('Open the dashboard builder')).toHaveCount(0);
  await invalidPage.close();
  serveInvalidConfig = false;

  // First setup SignIn autoscans the home network, auto-fills a single result, and lets the user pick among multiple.
  authSessionState = { authenticated: false, connection: 'unconfigured' };
  discoveredInstances = [
    { origin: 'http://192.168.1.50:8123', source: 'mdns', name: 'Cabin Home' },
  ];
  const setupPage = await openPage({ width: 1280, height: 800 });
  await expect(setupPage.getByText('Discovered on your network', { exact: true })).toBeVisible();
  await expect(setupPage.getByLabel('Home Assistant URL')).toHaveValue('http://192.168.1.50:8123');
  discoveredInstances = [
    {
      origin: 'http://192.168.1.50:8123',
      origins: ['http://192.168.1.50:8123', 'https://cabin.example.com'],
      source: 'mdns',
      name: 'Cabin Home',
    },
    { origin: 'http://192.168.1.80:8123', source: 'network' },
  ];
  await setupPage.getByRole('button', { name: 'Rescan', exact: true }).click();
  await setupPage.getByRole('combobox', { name: 'URL for Cabin Home' }).click();
  await setupPage.getByRole('option', { name: 'https://cabin.example.com', exact: true }).click();
  await expect(setupPage.getByLabel('Home Assistant URL')).toHaveValue('https://cabin.example.com');
  await expect(
    setupPage.getByRole('button', { name: /http:\/\/192\.168\.1\.80:8123/ }),
  ).toBeVisible();
  await setupPage.getByRole('button', { name: /http:\/\/192\.168\.1\.80:8123/ }).click();
  await expect(setupPage.getByLabel('Home Assistant URL')).toHaveValue('http://192.168.1.80:8123');
  await setupPage.close();
  authSessionState = {
    authenticated: true,
    connection: 'connected',
    homeAssistantOrigin: 'http://192.168.1.10:8123',
    language: 'pl',
  };
  const polishPage = await openPage({ width: 1280, height: 800 });
  await expect(polishPage.getByRole('button', { name: '+ Karta', exact: true })).toBeVisible();
  await expect(
    polishPage.locator('[data-canvas-island]').getByRole('button', {
      name: '+ Plakietka',
      exact: true,
    }),
  ).toBeVisible();
  await expect(polishPage.getByRole('button', { name: 'Urządzenia', exact: true })).toBeVisible();
  await polishPage.getByRole('button', { name: 'Urządzenia', exact: true }).click();
  await expect(polishPage.getByText('Zarejestruj urządzenie', { exact: true })).toBeVisible();
  await expect(polishPage.getByLabel('Adres w sieci lokalnej', { exact: true })).toHaveValue(
    'http://192.168.1.10:8095/',
  );
  await expect(polishPage.getByText('Dostępny', { exact: true })).toBeVisible();
  await expect(polishPage.getByLabel('Adres zewnętrzny', { exact: true })).toHaveValue(
    'http://your-smart-home.example:8095/',
  );
  await expect(polishPage.getByText('Niedostępny', { exact: true })).toBeVisible();
  await expect(polishPage.getByText(/Zewnętrzne tunele i serwery proxy/)).toBeVisible();
  // Switching admin language manually in the sidebar immediately updates the UI.
  await polishPage.getByRole('button', { name: 'Język', exact: true }).click();
  await polishPage.getByRole('menuitem', { name: 'English', exact: true }).click();
  await expect(polishPage.getByText('Register a device', { exact: true })).toBeVisible();
  await polishPage.getByRole('button', { name: 'Language', exact: true }).click();
  await polishPage.getByRole('menuitem', { name: 'Auto (Home Assistant)', exact: true }).click();
  await expect(polishPage.getByText('Zarejestruj urządzenie', { exact: true })).toBeVisible();
  await polishPage.close();
  authSessionState = {
    authenticated: true,
    connection: 'connected',
    homeAssistantOrigin: 'http://192.168.1.10:8123',
  };

  // Theme page lets admins toggle Compact card density and Hide view switcher from main screen.
  const themePage = await openPage({ width: 1280, height: 800 });
  await themePage.getByRole('button', { name: 'Theme', exact: true }).click();
  await expect(themePage.getByRole('heading', { name: 'Theme', exact: true })).toBeVisible();
  const compactSwitch = themePage.getByRole('switch', { name: 'Compact', exact: true });
  const hideSwitcherSwitch = themePage.getByRole('switch', {
    name: 'Hide view switcher from main screen',
    exact: true,
  });
  await expect(compactSwitch).toHaveAttribute('aria-checked', 'false');
  await expect(hideSwitcherSwitch).toHaveAttribute('aria-checked', 'false');
  await compactSwitch.click();
  await hideSwitcherSwitch.click();
  await expect(compactSwitch).toHaveAttribute('aria-checked', 'true');
  await expect(hideSwitcherSwitch).toHaveAttribute('aria-checked', 'true');
  await themePage.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => savedConfig.theme).toEqual({ compact: true, hideViewSwitcher: true });
  await compactSwitch.click();
  await hideSwitcherSwitch.click();
  await themePage.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => savedConfig.theme).toBeUndefined();
  await themePage.close();

  // Free layout in Admin editor: toggle Start on new row from the card menu and add a Spacer card.
  savedConfig = {
    schemaVersion: 1,
    views: [
      {
        id: 'home',
        title: 'Home',
        badges: [],
        cards: [
          { type: 'clock', name: 'Half clock', size: 'half' },
          { type: 'clock', name: 'Side clock' },
        ],
      },
    ],
  };
  const layoutPage = await openPage({ width: 1440, height: 1000 });
  await expect(layoutPage.getByRole('button', { name: 'Select Side clock' })).toBeVisible();
  const cardTops = () =>
    layoutPage
      .locator('[data-editor-area=""] [data-editor-card]')
      .evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().y)));
  const [halfBefore, sideBefore] = await cardTops();
  assert.equal(sideBefore, halfBefore, 'Side clock starts next to Half clock');
  await openCardMenu(layoutPage, 'Side clock');
  await layoutPage.getByRole('menuitem', { name: 'Start on new row' }).click();
  await expect
    .poll(async () => {
      const [halfAfter, sideAfter] = await cardTops();
      return sideAfter > halfAfter;
    })
    .toBe(true);
  await addCard(layoutPage, 'Spacer');
  await layoutPage.getByRole('button', { name: 'Add card', exact: true }).click();
  await expect(layoutPage.getByText('Empty space', { exact: true })).toBeVisible();
  await layoutPage.getByRole('button', { name: 'Save', exact: true }).click();
  await expect
    .poll(() => savedConfig.views[0].cards)
    .toEqual([
      { type: 'clock', name: 'Half clock', size: 'half' },
      { type: 'clock', name: 'Side clock', newRow: true },
      { type: 'spacer' },
    ]);
  await layoutPage.close();
  savedConfig = structuredClone(config);

  assert.deepEqual(pageErrors, []);
  // The browser logs the deliberate 409 as a failed resource load.
  assert.deepEqual(
    consoleErrors.filter((message) => !message.includes('409')),
    [],
  );
  process.stdout.write(
    JSON.stringify(
      {
        result: 'PASS',
        checks: [
          'phone header, navigation drawer, JSON tabs and actions, and Settings card',
          'registration code, device metadata, rename, and removal on the Devices page',
          'editor preview device viewport simulation and portrait/landscape toggle',
          'view creation and rename through the inspector',
          'view ordering and boundary move states',
          'view deletion preserves the final view',
          'domain-filtered searchable entity selection',
          'climate unit editing and hover actions',
          'temperature badge selection and menu placement',
          'weather card rows toggle',
          'badges: click to edit, menu move later, drag to reorder, duplicate and delete with confirmation',
          'a rejected save keeps the draft and shows an Alert, then a second save succeeds',
          'Save publishes the schema-v1 draft',
          'a new card is a draggable, deletable card of the canvas and blocks Save until finished',
          'sections: add, rename, reorder (menu and drag handle) and delete (keeping or deleting cards)',
          'SortableJS drag: lifted card, card-sized placeholder, Drop here zones, reorder within and across areas',
          'the card menu: edit, move to section, earlier, later, duplicate, delete; keyboard, Escape and outside click',
          'quarters stay as wide as a tile in the preview while tiles are three or four to a row',
          'sections round-trip through the saved dashboard and the JSON page',
          'an invalid dashboard lists its problems in the canvas area',
          'dashboard settings join the draft and appear in the JSON page',
          'JSON apply shows a toast and preserves its draft until save',
          'nested Escape closes the entity picker first, then the inspector sheet, and restores focus',
          'primary and destructive contrast',
          'card deletion is confirmed and cancellable',
          'shared tablet renderer canvas is isolated from device commands',
        ],
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
