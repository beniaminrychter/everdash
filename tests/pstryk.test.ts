import assert from 'node:assert/strict';
import test from 'node:test';
import { validateDashboard } from '@everdash/contracts/config/validate';
import { isWidget, resolveDashboard } from '@everdash/dashboard/features/dashboard/data/discovery';
import {
  classifySlotTier,
  mapEnergy,
  selectCardSlots,
} from '@everdash/dashboard/features/energy/data/readings';
import { configuredEntityIds } from '../apps/server/src/home-assistant/policy';
import {
  applyPstrykPreset,
  discoverPstrykPresets,
  extractPstrykPrefix,
  hasPstrykOverrides,
} from '../apps/admin/src/features/editor/pstrykDiscovery';
import type { EntityOption } from '../apps/admin/src/lib/api';
import type { Entity } from '@everdash/dashboard/shared/home-assistant/entities';

function entity(entityId: string, state: string, attributes: Record<string, unknown> = {}): Entity {
  return {
    attributes,
    entity_id: entityId,
    state,
  };
}

function catalogOption(
  entityId: string,
  name: string,
  extra: Partial<EntityOption> = {},
): EntityOption {
  return {
    available: true,
    deviceClass: null,
    domain: entityId.split('.')[0] ?? 'sensor',
    entityId,
    icon: null,
    name,
    state: '1.69',
    unit: 'PLN/kWh',
    ...extra,
  };
}

test('validates extended PstrykConfig with size, rows, and ha_Pstryk optional sensors', () => {
  const valid = validateDashboard({
    schemaVersion: 1,
    views: [
      {
        id: 'home',
        title: 'Home',
        cards: [
          {
            type: 'pstryk',
            name: 'Pstryk Energy',
            entity: 'sensor.pstryk_current_buy_price',
            sellPrice: 'sensor.pstryk_current_sell_price',
            nextPrice: 'sensor.pstryk_buy_price_next_hour',
            schedule: 'sensor.pstryk_json_buy',
            sellSchedule: 'sensor.pstryk_json_sell',
            monthlyAvg: 'sensor.pstryk_buy_monthly_average',
            dailyBalance: 'sensor.pstryk_daily_financial_balance',
            monthlyBalance: 'sensor.pstryk_monthly_financial_balance',
            usage: 'sensor.shelly_power',
            size: 'full',
            rows: 1,
          },
        ],
      },
    ],
  });

  assert.equal(valid.ok, true);
  if (!valid.ok) {
    return;
  }

  const resolved = resolveDashboard(valid.config, []);
  const card = resolved.views[0]!.cards[0]!;
  assert.equal(isWidget(card), true);

  const policyIds = configuredEntityIds(valid.config);
  for (const id of [
    'sensor.pstryk_current_buy_price',
    'sensor.pstryk_current_sell_price',
    'sensor.pstryk_buy_price_next_hour',
    'sensor.pstryk_json_buy',
    'sensor.pstryk_json_sell',
    'sensor.pstryk_buy_monthly_average',
    'sensor.pstryk_daily_financial_balance',
    'sensor.pstryk_monthly_financial_balance',
    'sensor.shelly_power',
  ]) {
    assert.ok(resolved.observationIds.includes(id), `resolved observations includes ${id}`);
    assert.ok(policyIds.has(id), `server policy allows ${id}`);
  }

  const invalid = validateDashboard({
    schemaVersion: 1,
    views: [
      {
        id: 'home',
        title: 'Home',
        cards: [
          {
            type: 'pstryk',
            entity: 'sensor.pstryk_current_buy_price',
            sellSchedule: 'binary_sensor.wrong_domain',
            monthlyAvg: 'light.wrong_domain',
            size: 'giant',
            rows: 3,
          },
        ],
      },
    ],
  });

  assert.equal(invalid.ok, false);
  if (invalid.ok) {
    return;
  }

  const paths = new Set(invalid.issues.map((issue) => issue.path));
  assert.ok(paths.has('views[0].cards[0].sellSchedule'));
  assert.ok(paths.has('views[0].cards[0].monthlyAvg'));
  assert.ok(paths.has('views[0].cards[0].size'));
  assert.ok(paths.has('views[0].cards[0].rows'));
});

test('mapEnergy parses ha_Pstryk JSON buy/sell schedules, today/tomorrow splits, averages, and balances', () => {
  const tz = 'Europe/Warsaw';
  const now = Date.parse('2026-11-30T11:20:00+01:00');
  const buy = entity('sensor.pstryk_current_buy_price', '1.69', {
    'Best prices': [{ start: '2026-11-30T03:00:00+01:00', price: 1.09 }],
    unit_of_measurement: 'PLN/kWh',
  });
  const sell = entity('sensor.pstryk_current_sell_price', '0.21', {
    unit_of_measurement: 'PLN/kWh',
  });
  // Dedicated JSON schedule sensors in ha_Pstryk may omit unit_of_measurement.
  const jsonBuy = entity('sensor.pstryk_json_buy', 'OK', {
    prices_today: [
      { time: '2026-11-30T03:00:00+01:00', price: 1.09 },
      { time: '2026-11-30T11:00:00+01:00', price: 1.69 },
      { time: '2026-11-30T12:00:00+01:00', price: 1.77 },
      { time: '2026-11-30T20:00:00+01:00', price: 2.23 },
    ],
    prices_tomorrow: [
      { time: '2026-12-01T12:00:00+01:00', price: 0.84 },
      { time: '2026-12-01T18:00:00+01:00', price: 2.18 },
    ],
  });
  const jsonSell = entity('sensor.pstryk_json_sell', 'OK', {
    prices_today: [
      { time: '2026-11-30T11:00:00+01:00', price: 0.21 },
      { time: '2026-11-30T18:00:00+01:00', price: 0.78 },
    ],
  });
  const monthlyAvg = entity('sensor.pstryk_buy_monthly_average', '1.58', {
    unit_of_measurement: 'PLN/kWh',
  });
  const dailyBalance = entity('sensor.pstryk_daily_financial_balance', '4.2', {
    unit_of_measurement: 'PLN',
  });
  const monthlyBalance = entity('sensor.pstryk_monthly_financial_balance', '-142.5', {
    unit_of_measurement: 'PLN',
  });

  const reading = mapEnergy(buy, sell, undefined, now, jsonBuy, tz, {
    dailyBalanceEntity: dailyBalance,
    monthlyAvgEntity: monthlyAvg,
    monthlyBalanceEntity: monthlyBalance,
    sellScheduleEntity: jsonSell,
  });

  assert.equal(reading.buy, 1.69);
  assert.equal(reading.sell, 0.21);
  assert.equal(reading.next, 1.77);
  assert.equal(reading.todaySlots.length, 4);
  assert.equal(reading.tomorrowSlots.length, 2);
  assert.equal(reading.sellTodaySlots.length, 2);
  assert.equal(reading.monthlyAvg, 1.58);
  assert.deepEqual(reading.dailyBalance, { currency: 'PLN', value: 4.2 });
  assert.deepEqual(reading.monthlyBalance, { currency: 'PLN', value: -142.5 });
  assert.equal(reading.todayMinimum, 1.09);
  assert.equal(reading.todayMaximum, 2.23);

  const range = { maximum: 2.23, minimum: 1.09 };
  assert.equal(
    classifySlotTier(reading.todaySlots[0]!, range, 'buy', reading.bestBuyTimes),
    'cheap',
  );
  assert.equal(
    classifySlotTier(reading.todaySlots[1]!, range, 'buy', reading.bestBuyTimes),
    'standard',
  );
  assert.equal(
    classifySlotTier(reading.todaySlots[3]!, range, 'buy', reading.bestBuyTimes),
    'expensive',
  );

  // Higher sell price is favorable ('cheap' tier green), lower sell price is 'expensive' (coral).
  const sellRange = { maximum: 0.78, minimum: 0.21 };
  assert.equal(classifySlotTier(reading.sellTodaySlots[1]!, sellRange, 'sell'), 'cheap');
  assert.equal(classifySlotTier(reading.sellTodaySlots[0]!, sellRange, 'sell'), 'expensive');

  // Card slot window centers around current hour.
  const fullDay = Array.from({ length: 24 }, (_, hour) => {
    const time = Date.parse('2026-11-30T00:00:00+01:00') + hour * 3_600_000;

    return { end: time + 3_600_000, price: 1 + hour * 0.05, time };
  });
  const selected = selectCardSlots(fullDay, fullDay, now, 15);
  assert.equal(selected.length, 15);
  assert.equal(selected[0]!.time, Date.parse('2026-11-30T06:00:00+01:00'));
  assert.equal(selected[selected.length - 1]!.time, Date.parse('2026-11-30T20:00:00+01:00'));
});

test('discovers balgerion/ha_Pstryk sensors and applies explicit entity IDs while preserving custom power meter', () => {
  assert.equal(extractPstrykPrefix('sensor.pstryk_current_buy_price'), 'pstryk');
  assert.equal(extractPstrykPrefix('sensor.home_pstryk_current_buy_price'), 'home_pstryk');
  assert.equal(extractPstrykPrefix('sensor.kitchen_temperature'), undefined);

  const sensors = [
    catalogOption('sensor.pstryk_current_buy_price', 'Pstryk Current Buy Price'),
    catalogOption('sensor.pstryk_current_sell_price', 'Pstryk Current Sell Price'),
    catalogOption('sensor.pstryk_buy_price_next_hour', 'Pstryk Buy Price Next Hour'),
    catalogOption('sensor.pstryk_json_buy', 'Pstryk JSON Buy', { unit: null }),
    catalogOption('sensor.pstryk_json_sell', 'Pstryk JSON Sell', { unit: null }),
    catalogOption('sensor.pstryk_buy_monthly_average', 'Pstryk Buy Monthly Average'),
    catalogOption('sensor.pstryk_daily_financial_balance', 'Pstryk Daily Financial Balance', {
      unit: 'PLN',
    }),
    catalogOption('sensor.pstryk_monthly_financial_balance', 'Pstryk Monthly Financial Balance', {
      unit: 'PLN',
    }),
    catalogOption('sensor.unrelated_buy_price', 'Unrelated Buy Price'),
  ];

  const presets = discoverPstrykPresets(sensors);
  assert.equal(presets.length, 1);
  assert.equal(presets[0]!.name, 'Pstryk Energy');
  assert.equal(presets[0]!.entity, 'sensor.pstryk_current_buy_price');
  assert.equal(presets[0]!.sellPrice, 'sensor.pstryk_current_sell_price');
  assert.equal(presets[0]!.nextPrice, 'sensor.pstryk_buy_price_next_hour');
  assert.equal(presets[0]!.schedule, 'sensor.pstryk_json_buy');
  assert.equal(presets[0]!.sellSchedule, 'sensor.pstryk_json_sell');
  assert.equal(presets[0]!.monthlyAvg, 'sensor.pstryk_buy_monthly_average');
  assert.equal(presets[0]!.dailyBalance, 'sensor.pstryk_daily_financial_balance');
  assert.equal(presets[0]!.monthlyBalance, 'sensor.pstryk_monthly_financial_balance');
  assert.equal(presets[0]!.matchedCount, 8);

  const applied = applyPstrykPreset(
    { entity: '' as `sensor.${string}`, type: 'pstryk', usage: 'sensor.shelly_power' },
    presets[0]!,
  );
  assert.equal(applied.name, 'Pstryk Energy');
  assert.equal(applied.entity, 'sensor.pstryk_current_buy_price');
  assert.equal(applied.usage, 'sensor.shelly_power');
  assert.equal(hasPstrykOverrides(applied, presets[0]), false);

  const customized = { ...applied, sellPrice: 'sensor.custom_sell' as const };
  assert.equal(hasPstrykOverrides(customized, presets[0]), true);
});
