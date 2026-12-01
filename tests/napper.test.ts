import assert from 'node:assert/strict';
import test from 'node:test';
import { validateDashboard } from '@everdash/contracts/config/validate';
import { isWidget, resolveDashboard } from '@everdash/dashboard/features/dashboard/data/discovery';
import {
  applyOptimisticAction,
  buildNapperCommand,
  mapNapper,
  primaryAwakeAction,
} from '@everdash/dashboard/features/napper/data/model';
import {
  buildEditLogCommands,
  findActiveLog,
  formatIsoWithOffset,
  groupLogsByDay,
  napperDayKey,
  parseNapperLogs,
} from '@everdash/dashboard/features/napper/data/logs';
import {
  formatCountdown,
  formatDuration,
  formatLogDayLabel,
} from '@everdash/dashboard/features/napper/data/format';
import {
  applyClockParts,
  canStepClockTime,
  extractClockParts,
  isClockHourOutOfRange,
  isClockMinuteOutOfRange,
  isSameClockMinute,
  stepClockTime,
} from '@everdash/dashboard/features/napper/data/wheelTime';
import {
  applyBabyPreset,
  discoverNapperBabies,
  extractBabyQueryStem,
  hasNapperOverrides,
} from '../apps/admin/src/features/editor/napperDiscovery';
import type { EntityOption } from '../apps/admin/src/lib/api';
import { createTranslator } from '@everdash/ui/i18n/index';
import type { Entity } from '@everdash/dashboard/shared/home-assistant/entities';

function entity(
  entityId: string,
  state: string,
  attributes: Record<string, unknown> = {},
  lastChanged = '2026-11-29T13:00:00Z',
): Entity {
  return {
    entity_id: entityId,
    state,
    attributes,
    last_changed: lastChanged,
  };
}

test('validates napper card configuration and rejects quarter size or wrong domains', () => {
  const valid = validateDashboard({
    schemaVersion: 1,
    views: [
      {
        id: 'nursery',
        title: 'Nursery',
        cards: [
          {
            type: 'napper',
            name: 'Mia',
            entity: 'binary_sensor.mia_sleeping',
            currentNap: 'sensor.mia_current_nap',
            nextNap: 'sensor.mia_next_nap',
            nextBedtime: 'sensor.mia_next_bedtime',
            lastBedtime: 'sensor.mia_last_bedtime',
            lastWakeUp: 'sensor.mia_last_wake_up',
            expectedDuration: 'sensor.mia_nap_expected_duration',
            expectedEndTime: 'sensor.mia_nap_expected_end_time',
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

  assert.equal(valid.config.views[0].cards[0].icon, 'baby');

  const resolved = resolveDashboard(valid.config, []);
  const card = resolved.views[0].cards[0];
  assert.equal(isWidget(card), true);
  assert.ok(resolved.observationIds.includes('binary_sensor.mia_sleeping'));
  assert.ok(resolved.observationIds.includes('sensor.mia_current_nap'));
  assert.ok(resolved.observationIds.includes('sensor.mia_next_nap'));
  assert.ok(resolved.observationIds.includes('sensor.mia_next_bedtime'));
  assert.ok(resolved.observationIds.includes('sensor.mia_last_bedtime'));
  assert.ok(resolved.observationIds.includes('sensor.mia_last_wake_up'));
  assert.ok(resolved.observationIds.includes('sensor.mia_nap_expected_duration'));
  assert.ok(resolved.observationIds.includes('sensor.mia_nap_expected_end_time'));

  const invalid = validateDashboard({
    schemaVersion: 1,
    views: [
      {
        id: 'nursery',
        title: 'Nursery',
        cards: [
          {
            type: 'napper',
            entity: 'sensor.wrong_domain',
            currentNap: 'binary_sensor.wrong_domain',
            size: 'quarter',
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
  assert.ok(paths.has('views[0].cards[0].entity'));
  assert.ok(paths.has('views[0].cards[0].currentNap'));
  assert.ok(paths.has('views[0].cards[0].size'));
  assert.ok(paths.has('views[0].cards[0].rows'));
});

test('mapNapper distinguishes awake, napping, and night sleep from ha-napper sensors', () => {
  const now = Date.parse('2026-11-29T14:05:00Z');

  // Awake with upcoming nap before bedtime
  const awake = mapNapper(
    {
      sleeping: entity('binary_sensor.mia_sleeping', 'off'),
      currentNap: entity('sensor.mia_current_nap', 'unknown'),
      nextNap: entity('sensor.mia_next_nap', '2026-11-29T14:30:00Z', {
        nap_number: 2,
        duration_minutes: 75,
      }),
      nextBedtime: entity('sensor.mia_next_bedtime', '2026-11-29T19:30:00Z'),
      lastWakeUp: entity('sensor.mia_last_wake_up', '2026-11-29T07:15:00Z'),
    },
    now,
    { ready: true },
  );

  assert.equal(awake.phase, 'awake');
  assert.equal(awake.nextSleepKind, 'nap');
  assert.equal(awake.nextSleepInMinutes, 25);
  assert.equal(awake.expectedDurationMinutes, 75);
  assert.equal(awake.nextNapNumber, 2);

  // Napping detected from current_nap timestamp
  const napNow = Date.parse('2026-11-29T14:42:00Z');
  const napping = mapNapper(
    {
      sleeping: entity('binary_sensor.mia_sleeping', 'on', {
        nap_start: '2026-11-29T14:00:00Z',
        nap_id: 'nap-123',
      }),
      currentNap: entity('sensor.mia_current_nap', '2026-11-29T14:00:00Z', {
        log_id: 'nap-123',
        scheduled_duration: 75,
      }),
      expectedEndTime: entity('sensor.mia_nap_expected_end_time', '2026-11-29T15:15:00Z'),
    },
    napNow,
    { ready: true },
  );

  assert.equal(napping.phase, 'nap');
  assert.equal(napping.elapsedMinutes, 42);
  assert.equal(napping.remainingMinutes, 33);
  assert.equal(napping.progressPct, 56);
  assert.equal(napping.currentNapLogId, 'nap-123');

  // Napping detected even when only binary_sensor.<baby>_sleeping is configured (via nap_start attr)
  const napFromAttr = mapNapper(
    {
      sleeping: entity('binary_sensor.mia_sleeping', 'on', {
        nap_start: '2026-11-29T14:00:00Z',
        nap_id: 'nap-attr',
      }),
    },
    napNow,
    { ready: true },
  );
  assert.equal(napFromAttr.phase, 'nap');
  assert.equal(napFromAttr.elapsedMinutes, 42);
  assert.equal(napFromAttr.currentNapLogId, 'nap-attr');

  // Night sleep detected when binary_sensor is on and no current nap / nap_start exists
  const nightNow = Date.parse('2026-11-30T04:49:00Z');
  const night = mapNapper(
    {
      sleeping: entity('binary_sensor.mia_sleeping', 'on'),
      currentNap: entity('sensor.mia_current_nap', 'unknown'),
      lastBedtime: entity('sensor.mia_last_bedtime', '2026-11-29T19:35:00Z'),
    },
    nightNow,
    { ready: true },
  );

  assert.equal(night.phase, 'night');
  assert.equal(night.elapsedMinutes, 554);
});

test('builds correct ha-napper service commands and applies optimistic transitions', () => {
  const now = Date.parse('2026-11-29T14:00:00Z');
  const awake = mapNapper(
    {
      sleeping: entity('binary_sensor.mia_sleeping', 'off'),
      nextNap: entity('sensor.mia_next_nap', '2026-11-29T14:30:00Z', { duration_minutes: 60 }),
    },
    now,
    { ready: true },
  );

  assert.deepEqual(buildNapperCommand('start-nap', awake), {
    domain: 'napper',
    service: 'log_sleep_start',
    data: {},
  });
  assert.deepEqual(buildNapperCommand('start-night', awake), {
    domain: 'napper',
    service: 'log_bedtime',
    data: {},
  });

  const optimisticNap = applyOptimisticAction(awake, { action: 'start-nap', at: now }, now);
  assert.equal(optimisticNap.phase, 'nap');
  assert.equal(optimisticNap.elapsedMinutes, 0);
  assert.deepEqual(buildNapperCommand('end-nap', optimisticNap), {
    domain: 'napper',
    service: 'log_sleep_end',
    data: { log_id: 'current' },
  });

  const optimisticNight = applyOptimisticAction(awake, { action: 'start-night', at: now }, now);
  assert.equal(optimisticNight.phase, 'night');
  assert.deepEqual(buildNapperCommand('wake-up', optimisticNight), {
    domain: 'napper',
    service: 'log_wake_up',
    data: {},
  });
});

test('formats napper durations and countdowns cleanly', () => {
  const t = createTranslator('en');
  assert.equal(formatDuration(0), '0m');
  assert.equal(formatDuration(42), '42m');
  assert.equal(formatDuration(60), '1h');
  assert.equal(formatDuration(554), '9h 14m');
  assert.equal(formatCountdown(25, t), 'in 25m');
  assert.equal(formatCountdown(0, t), 'Due now');
  assert.equal(formatCountdown(-15, t), '15m overdue');
});

test('selects primary awake action and includes optional timestamp on commands', () => {
  const now = Date.parse('2026-11-29T18:00:00Z');
  const napNext = mapNapper(
    {
      sleeping: entity('binary_sensor.mia_sleeping', 'off'),
      nextNap: entity('sensor.mia_next_nap', '2026-11-29T18:30:00Z'),
      nextBedtime: entity('sensor.mia_next_bedtime', '2026-11-29T20:00:00Z'),
    },
    now,
    { ready: true },
  );
  const bedtimeNext = mapNapper(
    {
      sleeping: entity('binary_sensor.mia_sleeping', 'off'),
      nextBedtime: entity('sensor.mia_next_bedtime', '2026-11-29T19:30:00Z'),
    },
    now,
    { ready: true },
  );

  assert.equal(primaryAwakeAction(napNext), 'start-nap');
  assert.equal(primaryAwakeAction(bedtimeNext), 'start-night');

  const ts = '2026-11-29T17:45:00.000+01:00';
  assert.deepEqual(buildNapperCommand('start-nap', napNext, ts), {
    domain: 'napper',
    service: 'log_sleep_start',
    data: { timestamp: ts },
  });
  assert.deepEqual(buildNapperCommand('end-nap', napNext, ts), {
    domain: 'napper',
    service: 'log_sleep_end',
    data: { log_id: 'current', timestamp: ts },
  });
});

test('parses napper logs, finds active sleep logs, and builds edit command sequences', () => {
  const raw = {
    service_response: {
      count: 5,
      logs: [
        {
          id: 'wake-1',
          category: 'WOKE_UP',
          start: '2026-11-29T07:00:00+00:00',
          isOpen: false,
        },
        {
          id: 'feed-1',
          category: 'FEEDING',
          start: '2026-11-29T08:00:00+00:00',
          isOpen: false,
        },
        {
          id: 'nap-closed',
          category: 'NAP',
          start: '2026-11-29T10:00:00+00:00',
          end: '2026-11-29T11:15:00+00:00',
          isOpen: false,
        },
        {
          id: 'nap-open',
          category: 'NAP',
          start: '2026-11-29T14:00:00+00:00',
          isOpen: true,
        },
        {
          id: 'skipped-nap',
          category: 'NAP',
          start: '2026-11-29T12:00:00+00:00',
          skipped: true,
        },
      ],
    },
  };

  const logs = parseNapperLogs(raw);
  assert.deepEqual(
    logs.map((entry) => entry.id),
    ['nap-open', 'nap-closed', 'wake-1'],
  );
  assert.equal(logs[0].isOpen, true);
  assert.equal(logs[1].endMs, Date.parse('2026-11-29T11:15:00+00:00'));

  // Active nap lookup matches open nap ID
  assert.equal(findActiveLog(logs, 'nap', 'nap-open')?.id, 'nap-open');
  assert.equal(findActiveLog(logs, 'night', undefined), undefined);

  // Active night sleep lookup requires BED_TIME newer than WOKE_UP
  const withBedtime = parseNapperLogs({
    logs: [
      { id: 'wake-1', category: 'WOKE_UP', start: '2026-11-29T07:00:00Z', isOpen: false },
      { id: 'bed-1', category: 'BED_TIME', start: '2026-11-29T19:30:00Z', isOpen: false },
    ],
  });
  assert.equal(findActiveLog(withBedtime, 'night')?.id, 'bed-1');

  // Edit sequences: open nap deletes + re-starts; closed nap deletes + starts + ends; bedtime deletes + re-logs
  const newStart = Date.parse('2026-11-29T13:50:00Z');
  const openEdit = buildEditLogCommands(logs[0], newStart);
  assert.deepEqual(openEdit, [
    { domain: 'napper', service: 'delete_log', data: { log_id: 'nap-open' } },
    {
      domain: 'napper',
      service: 'log_sleep_start',
      data: { timestamp: formatIsoWithOffset(newStart) },
    },
  ]);

  const closedStart = Date.parse('2026-11-29T10:05:00Z');
  const closedEnd = Date.parse('2026-11-29T11:20:00Z');
  const closedEdit = buildEditLogCommands(logs[1], closedStart, closedEnd);
  assert.deepEqual(closedEdit, [
    { domain: 'napper', service: 'delete_log', data: { log_id: 'nap-closed' } },
    {
      domain: 'napper',
      service: 'log_sleep_start',
      data: { timestamp: formatIsoWithOffset(closedStart) },
    },
    {
      domain: 'napper',
      service: 'log_sleep_end',
      data: { log_id: 'current', timestamp: formatIsoWithOffset(closedEnd) },
    },
  ]);

  const bedtimeEdit = buildEditLogCommands(withBedtime[0], Date.parse('2026-11-29T19:15:00Z'));
  assert.equal(bedtimeEdit[0].service, 'delete_log');
  assert.equal(bedtimeEdit[1].service, 'log_bedtime');
});

test('groups napper logs strictly by calendar day with today first', () => {
  const now = Date.parse('2026-11-30T08:16:00+01:00');
  const logs = parseNapperLogs(
    {
      logs: [
        { id: 'today-nap', category: 'NAP', start: '2026-11-30T07:40:00+01:00', isOpen: true },
        {
          id: 'today-wake',
          category: 'WOKE_UP',
          start: '2026-11-30T06:15:00+01:00',
          isOpen: false,
        },
        {
          id: 'yest-bed',
          category: 'BED_TIME',
          start: '2026-11-29T19:30:00+01:00',
          isOpen: false,
        },
        {
          id: 'yest-nap',
          category: 'NAP',
          start: '2026-11-29T13:00:00+01:00',
          end: '2026-11-29T14:20:00+01:00',
          isOpen: false,
        },
      ],
    },
    'Europe/Warsaw',
  );

  const groups = groupLogsByDay(logs, now, 'Europe/Warsaw');
  assert.equal(groups.length, 2);
  assert.equal(groups[0].dayKey, '2026-11-30');
  assert.deepEqual(
    groups[0].entries.map((entry) => entry.id),
    ['today-nap', 'today-wake'],
  );
  assert.equal(groups[1].dayKey, '2026-11-29');
  assert.deepEqual(
    groups[1].entries.map((entry) => entry.id),
    ['yest-bed', 'yest-nap'],
  );

  // Even when today has no logs yet, index 0 is still today (empty) while yesterday is index 1.
  const onlyYesterday = groupLogsByDay(logs.slice(2), now, 'Europe/Warsaw');
  assert.equal(onlyYesterday[0].dayKey, '2026-11-30');
  assert.deepEqual(onlyYesterday[0].entries, []);
  assert.equal(onlyYesterday[1].dayKey, '2026-11-29');
  assert.equal(onlyYesterday[1].entries.length, 2);

  const t = createTranslator('en');
  const todayKey = napperDayKey(now, 'Europe/Warsaw');
  const yesterdayKey = napperDayKey(now - 86_400_000, 'Europe/Warsaw');
  assert.equal(formatLogDayLabel(todayKey, todayKey, yesterdayKey, 'en', t), 'Today');
  assert.equal(formatLogDayLabel(yesterdayKey, todayKey, yesterdayKey, 'en', t), 'Yesterday');
});

test('wheel time helpers extract, apply, clamp, and cross midnight in configured timezone', () => {
  const tz = 'Europe/Warsaw';
  const now = Date.parse('2026-11-30T08:16:00+01:00');
  assert.deepEqual(extractClockParts(now, tz), { hour: 8, minute: 16 });

  // Picking an earlier minute on the same day resolves exactly.
  const picked = applyClockParts(now, 7, 52, {
    maxMs: now,
    minMs: now - 18 * 3_600_000,
    timeZone: tz,
  });
  assert.equal(picked, Date.parse('2026-11-30T07:52:00+01:00'));

  // Picking a future time clamps back to maxMs.
  const future = applyClockParts(now, 9, 10, {
    maxMs: now,
    minMs: now - 18 * 3_600_000,
    timeZone: tz,
  });
  assert.equal(future, now);
  assert.equal(
    isClockHourOutOfRange(now, 9, { maxMs: now, minMs: now - 12 * 3_600_000, timeZone: tz }),
    true,
  );
  assert.equal(
    isClockMinuteOutOfRange(now, 8, 20, { maxMs: now, minMs: now - 12 * 3_600_000, timeZone: tz }),
    true,
  );
  assert.equal(
    isClockMinuteOutOfRange(now, 8, 10, { maxMs: now, minMs: now - 12 * 3_600_000, timeZone: tz }),
    false,
  );

  // Just after midnight: picking 23:50 resolves to 25 minutes earlier (previous calendar day).
  const afterMidnight = Date.parse('2026-11-30T00:15:00+01:00');
  const prevNight = applyClockParts(afterMidnight, 23, 50, {
    maxMs: afterMidnight,
    minMs: afterMidnight - 18 * 3_600_000,
    timeZone: tz,
  });
  assert.equal(prevNight, Date.parse('2026-11-29T23:50:00+01:00'));

  // Stepper helpers align to whole minutes, roll across hour/midnight boundaries, and clamp cleanly.
  const withSeconds = Date.parse('2026-11-30T08:00:42+01:00');
  const minMs = withSeconds - 18 * 3_600_000;
  const oneBack = stepClockTime(withSeconds, -1, { maxMs: withSeconds, minMs });
  assert.equal(oneBack, Date.parse('2026-11-30T07:59:00+01:00'));
  assert.equal(isSameClockMinute(oneBack, withSeconds), false);
  assert.equal(canStepClockTime(withSeconds, 1, { maxMs: withSeconds, minMs }), false);
  assert.equal(canStepClockTime(withSeconds, -1, { maxMs: withSeconds, minMs }), true);
  assert.equal(canStepClockTime(oneBack, 1, { maxMs: withSeconds, minMs }), true);
  assert.equal(
    isSameClockMinute(stepClockTime(oneBack, 1, { maxMs: withSeconds, minMs }), withSeconds),
    true,
  );
  assert.equal(
    stepClockTime(Date.parse('2026-11-30T00:05:10+01:00'), -60, {
      maxMs: afterMidnight,
      minMs: afterMidnight - 18 * 3_600_000,
    }),
    Date.parse('2026-11-29T23:05:00+01:00'),
  );
});

function catalogOption(entityId: string, name: string): EntityOption {
  return {
    available: true,
    deviceClass: null,
    domain: entityId.split('.')[0],
    entityId,
    icon: null,
    name,
    state: 'off',
    unit: null,
  };
}

test('discovers ha-napper baby entities with doubled prefixes and applies explicit IDs', () => {
  assert.equal(extractBabyQueryStem('binary_sensor.noe_noe_sleeping'), 'noe');
  assert.equal(extractBabyQueryStem('binary_sensor.mia_sleeping'), 'mia');
  assert.equal(extractBabyQueryStem('binary_sensor.front_door'), undefined);

  const binarySensors = [
    catalogOption('binary_sensor.noe_noe_sleeping', 'Noe Noe Sleeping'),
    catalogOption('binary_sensor.guest_sleeping', 'Guest Sleeping'),
  ];
  const sensors = [
    catalogOption('sensor.noe_noe_current_nap', 'Noe Current Nap'),
    catalogOption('sensor.noe_noe_next_nap', 'Noe Next Nap'),
    catalogOption('sensor.noe_noe_bedtime_expected_time', 'Noe Bedtime Expected Time'),
    catalogOption('sensor.noe_noe_last_bedtime', 'Noe Last Bedtime'),
    catalogOption('sensor.noe_noe_last_wake_up', 'Noe Last Wake Up'),
    catalogOption('sensor.noe_noe_nap_expected_duration', 'Noe Nap Expected Duration'),
    catalogOption('sensor.noe_noe_nap_expected_end_time', 'Noe Nap Expected End Time'),
  ];

  const presets = discoverNapperBabies(binarySensors, sensors);
  assert.equal(presets.length, 1);
  assert.equal(presets[0].name, 'Noe');
  assert.equal(presets[0].entity, 'binary_sensor.noe_noe_sleeping');
  assert.equal(presets[0].nextBedtime, 'sensor.noe_noe_bedtime_expected_time');
  assert.equal(presets[0].matchedCount, 8);

  const applied = applyBabyPreset({ entity: '', type: 'napper' }, presets[0]);
  assert.equal(applied.name, 'Noe');
  assert.equal(applied.entity, 'binary_sensor.noe_noe_sleeping');
  assert.equal(applied.currentNap, 'sensor.noe_noe_current_nap');
  assert.equal(applied.nextBedtime, 'sensor.noe_noe_bedtime_expected_time');
  assert.equal(hasNapperOverrides(applied, presets[0]), false);

  const customized = { ...applied, nextNap: 'sensor.custom_next_nap' };
  assert.equal(hasNapperOverrides(customized, presets[0]), true);
});
