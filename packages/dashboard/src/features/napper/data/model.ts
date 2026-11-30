import type { NapperCommand } from '@everdash/contracts/home-assistant/contracts';
import type { Entity } from '../../../shared/home-assistant/entities';
import { hasState } from '../../../shared/dashboard/readings';
import { parseScheduleTime } from '../../../shared/time/schedule';

export type NapperAction = 'start-nap' | 'start-night' | 'end-nap' | 'wake-up';

export type NapperPhase = 'awake' | 'nap' | 'night' | 'unavailable' | 'loading';

export interface NapperEntities {
  sleeping?: Entity;
  currentNap?: Entity;
  nextNap?: Entity;
  nextBedtime?: Entity;
  lastBedtime?: Entity;
  lastWakeUp?: Entity;
  expectedDuration?: Entity;
  expectedEndTime?: Entity;
}

export interface NapperReading {
  phase: NapperPhase;
  startedAt?: number;
  elapsedMinutes?: number;
  expectedDurationMinutes?: number;
  expectedEndAt?: number;
  progressPct?: number;
  remainingMinutes?: number;
  nextSleepKind?: 'nap' | 'bedtime';
  nextSleepAt?: number;
  nextSleepInMinutes?: number;
  nextNapAt?: number;
  nextNapNumber?: number;
  nextBedtimeAt?: number;
  lastBedtimeAt?: number;
  lastWakeUpAt?: number;
  currentNapLogId?: string;
}

export interface OptimisticNapperState {
  action: NapperAction;
  at: number;
}

function parseTimestamp(value: unknown, timeZone?: string): number | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  if (!trimmed || trimmed === 'unknown' || trimmed === 'unavailable' || trimmed === 'none') {
    return undefined;
  }

  const parsed = parseScheduleTime(trimmed, timeZone);
  if (Number.isFinite(parsed)) {
    return parsed;
  }

  const fallback = Date.parse(trimmed);
  return Number.isFinite(fallback) ? fallback : undefined;
}

function parsePositiveNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }

  return undefined;
}

function readEntityTimestamp(entity: Entity | undefined, timeZone?: string): number | undefined {
  if (!hasState(entity)) {
    return undefined;
  }

  return parseTimestamp(entity.state, timeZone);
}

function readStringAttr(entity: Entity | undefined, key: string): string | undefined {
  const value = entity?.attributes?.[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function clampProgress(value: number): number {
  if (value < 0) {
    return 0;
  }

  if (value > 100) {
    return 100;
  }

  return Math.round(value);
}

export function mapNapper(
  entities: NapperEntities,
  now: number,
  options: { ready: boolean; timeZone?: string },
): NapperReading {
  const { ready, timeZone } = options;
  const {
    sleeping,
    currentNap,
    nextNap,
    nextBedtime,
    lastBedtime,
    lastWakeUp,
    expectedDuration,
    expectedEndTime,
  } = entities;

  const currentNapStart = readEntityTimestamp(currentNap, timeZone);
  const sleepingNapStart =
    hasState(sleeping) && sleeping.state === 'on'
      ? parseTimestamp(sleeping.attributes?.nap_start, timeZone)
      : undefined;
  const lastBedtimeAt = readEntityTimestamp(lastBedtime, timeZone);
  const lastWakeUpAt = readEntityTimestamp(lastWakeUp, timeZone);
  const nextNapAt = readEntityTimestamp(nextNap, timeZone);
  const nextBedtimeAt = readEntityTimestamp(nextBedtime, timeZone);
  const nextNapNumber =
    parsePositiveNumber(nextNap?.attributes?.nap_number) ??
    parsePositiveNumber(currentNap?.attributes?.scheduled_nap_number);

  let phase: NapperPhase;

  if (currentNapStart !== undefined || sleepingNapStart !== undefined) {
    phase = 'nap';
  } else if (hasState(sleeping)) {
    if (sleeping.state === 'on') {
      phase = 'night';
    } else if (sleeping.state === 'off') {
      phase = 'awake';
    } else {
      phase = 'unavailable';
    }
  } else if (!ready) {
    phase = 'loading';
  } else {
    phase = 'unavailable';
  }

  let startedAt: number | undefined;

  if (phase === 'nap') {
    startedAt =
      currentNapStart ?? sleepingNapStart ?? parseTimestamp(sleeping?.last_changed, timeZone);
  } else if (phase === 'night') {
    startedAt = lastBedtimeAt ?? parseTimestamp(sleeping?.last_changed, timeZone);
  }

  const elapsedMinutes =
    startedAt !== undefined ? Math.max(0, Math.floor((now - startedAt) / 60_000)) : undefined;

  const expectedDurationMinutes =
    (hasState(expectedDuration) ? parsePositiveNumber(expectedDuration.state) : undefined) ??
    parsePositiveNumber(currentNap?.attributes?.scheduled_duration) ??
    parsePositiveNumber(nextNap?.attributes?.duration_minutes);

  let expectedEndAt: number | undefined;

  if (phase === 'nap') {
    expectedEndAt =
      readEntityTimestamp(expectedEndTime, timeZone) ??
      parseTimestamp(currentNap?.attributes?.expected_end_time, timeZone) ??
      (startedAt !== undefined && expectedDurationMinutes !== undefined
        ? startedAt + expectedDurationMinutes * 60_000
        : undefined);
  }

  let progressPct: number | undefined;
  let remainingMinutes: number | undefined;

  if (phase === 'nap' && startedAt !== undefined && expectedEndAt !== undefined) {
    const totalMs = expectedEndAt - startedAt;
    if (totalMs > 0) {
      progressPct = clampProgress(((now - startedAt) / totalMs) * 100);
      remainingMinutes = Math.max(0, Math.ceil((expectedEndAt - now) / 60_000));
    }
  }

  let nextSleepKind: 'nap' | 'bedtime' | undefined;
  let nextSleepAt: number | undefined;

  if (nextNapAt !== undefined && nextBedtimeAt !== undefined) {
    if (nextNapAt <= nextBedtimeAt) {
      nextSleepKind = 'nap';
      nextSleepAt = nextNapAt;
    } else {
      nextSleepKind = 'bedtime';
      nextSleepAt = nextBedtimeAt;
    }
  } else if (nextNapAt !== undefined) {
    nextSleepKind = 'nap';
    nextSleepAt = nextNapAt;
  } else if (nextBedtimeAt !== undefined) {
    nextSleepKind = 'bedtime';
    nextSleepAt = nextBedtimeAt;
  }

  const nextSleepInMinutes =
    nextSleepAt !== undefined ? Math.round((nextSleepAt - now) / 60_000) : undefined;

  const currentNapLogId =
    readStringAttr(currentNap, 'log_id') ?? readStringAttr(sleeping, 'nap_id') ?? 'current';

  return {
    phase,
    startedAt,
    elapsedMinutes,
    expectedDurationMinutes,
    expectedEndAt,
    progressPct,
    remainingMinutes,
    nextSleepKind,
    nextSleepAt,
    nextSleepInMinutes,
    nextNapAt,
    nextNapNumber,
    nextBedtimeAt,
    lastBedtimeAt,
    lastWakeUpAt,
    currentNapLogId,
  };
}

export function expectedPhaseForAction(action: NapperAction): 'awake' | 'nap' | 'night' {
  if (action === 'start-nap') {
    return 'nap';
  }

  if (action === 'start-night') {
    return 'night';
  }

  return 'awake';
}

export function applyOptimisticAction(
  reading: NapperReading,
  optimistic: OptimisticNapperState | null,
  now: number,
): NapperReading {
  if (!optimistic) {
    return reading;
  }

  const target = expectedPhaseForAction(optimistic.action);
  if (reading.phase === target) {
    return reading;
  }

  if (target === 'awake') {
    return {
      ...reading,
      phase: 'awake',
      startedAt: undefined,
      elapsedMinutes: undefined,
      expectedEndAt: undefined,
      progressPct: undefined,
      remainingMinutes: undefined,
    };
  }

  const startedAt = optimistic.at;
  const elapsedMinutes = Math.max(0, Math.floor((now - startedAt) / 60_000));

  if (target === 'nap') {
    const expectedEndAt =
      reading.expectedDurationMinutes !== undefined
        ? startedAt + reading.expectedDurationMinutes * 60_000
        : undefined;
    const progressPct =
      expectedEndAt !== undefined && expectedEndAt > startedAt
        ? clampProgress(((now - startedAt) / (expectedEndAt - startedAt)) * 100)
        : undefined;
    const remainingMinutes =
      expectedEndAt !== undefined
        ? Math.max(0, Math.ceil((expectedEndAt - now) / 60_000))
        : undefined;

    return {
      ...reading,
      phase: 'nap',
      startedAt,
      elapsedMinutes,
      expectedEndAt,
      progressPct,
      remainingMinutes,
    };
  }

  return {
    ...reading,
    phase: 'night',
    startedAt,
    elapsedMinutes,
    lastBedtimeAt: startedAt,
    expectedEndAt: undefined,
    progressPct: undefined,
    remainingMinutes: undefined,
  };
}

export function primaryAwakeAction(reading: NapperReading): 'start-nap' | 'start-night' {
  return reading.nextSleepKind === 'bedtime' ? 'start-night' : 'start-nap';
}

export function buildNapperCommand(
  action: NapperAction,
  reading: NapperReading,
  timestamp?: string,
): NapperCommand {
  const timeField = timestamp ? { timestamp } : {};

  switch (action) {
    case 'start-nap': {
      return {
        domain: 'napper',
        service: 'log_sleep_start',
        data: { ...timeField },
      };
    }
    case 'start-night': {
      return {
        domain: 'napper',
        service: 'log_bedtime',
        data: { ...timeField },
      };
    }
    case 'end-nap': {
      return {
        domain: 'napper',
        service: 'log_sleep_end',
        data: { log_id: reading.currentNapLogId || 'current', ...timeField },
      };
    }
    case 'wake-up': {
      return {
        domain: 'napper',
        service: 'log_wake_up',
        data: { ...timeField },
      };
    }
    default: {
      const unsupported: never = action;

      return unsupported;
    }
  }
}
