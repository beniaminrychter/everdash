import { parseScheduleTime } from '../../../shared/time/schedule';
import { napperDayKey } from './logs';

export interface ClockParts {
  hour: number;
  minute: number;
}

export interface ClockBounds {
  timeZone?: string;
  minMs?: number;
  maxMs?: number;
}

const clockFormatters = new Map<string, Intl.DateTimeFormat>();

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function getClockFormatter(timeZone?: string): Intl.DateTimeFormat {
  const key = timeZone || '';
  let formatter = clockFormatters.get(key);

  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        hour12: false,
        minute: '2-digit',
        timeZone: timeZone || undefined,
      });
    } catch {
      formatter = new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        hour12: false,
        minute: '2-digit',
      });
    }

    clockFormatters.set(key, formatter);
  }

  return formatter;
}

/** Extracts 24-hour clock hour (0-23) and minute (0-59) in the given time zone. */
export function extractClockParts(ms: number, timeZone?: string): ClockParts {
  const formatted = getClockFormatter(timeZone).format(new Date(ms));
  const match = formatted.match(/(\d{1,2})\D+(\d{2})/);

  if (match) {
    const rawHour = Number(match[1]);
    const minute = Number(match[2]);

    if (rawHour >= 0 && rawHour <= 24 && minute >= 0 && minute <= 59) {
      return {
        hour: rawHour === 24 ? 0 : rawHour,
        minute,
      };
    }
  }

  const date = new Date(ms);

  return { hour: date.getHours(), minute: date.getMinutes() };
}

function candidateForDay(
  dayKey: string,
  hour: number,
  minute: number,
  timeZone?: string,
): number | undefined {
  if (timeZone) {
    const isoWall = `${dayKey}T${pad2(hour)}:${pad2(minute)}:00`;
    const parsed = parseScheduleTime(isoWall, timeZone);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  const match = dayKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return undefined;
  }

  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    hour,
    minute,
    0,
    0,
  ).getTime();
}

function clampToBounds(ms: number, minMs?: number, maxMs?: number): number {
  let result = ms;

  if (minMs !== undefined && result < minMs) {
    result = minMs;
  }

  if (maxMs !== undefined && result > maxMs) {
    result = maxMs;
  }

  return result;
}

function isWithinBounds(ms: number, minMs?: number, maxMs?: number): boolean {
  if (minMs !== undefined && ms < minMs) {
    return false;
  }

  if (maxMs !== undefined && ms > maxMs) {
    return false;
  }

  return true;
}

function gatherCandidates(
  baseMs: number,
  hour: number,
  minute: number,
  timeZone?: string,
): number[] {
  const dayKeys = new Set<string>([
    napperDayKey(baseMs - 86_400_000, timeZone),
    napperDayKey(baseMs, timeZone),
    napperDayKey(baseMs + 86_400_000, timeZone),
  ]);
  const candidates: number[] = [];

  for (const key of dayKeys) {
    const ms = candidateForDay(key, hour, minute, timeZone);

    if (ms !== undefined && Number.isFinite(ms)) {
      candidates.push(ms);
    }
  }

  return candidates;
}

/**
 * Resolves a picked (hour, minute) onto the closest valid epoch timestamp around `baseMs`,
 * handling midnight crossings and clamping to `[minMs, maxMs]`.
 */
export function applyClockParts(
  baseMs: number,
  hour: number,
  minute: number,
  options: ClockBounds = {},
): number {
  const { timeZone, minMs, maxMs } = options;
  const safeHour = Math.max(0, Math.min(23, Math.round(hour)));
  const safeMinute = Math.max(0, Math.min(59, Math.round(minute)));
  const candidates = gatherCandidates(baseMs, safeHour, safeMinute, timeZone);

  if (candidates.length === 0) {
    return clampToBounds(baseMs, minMs, maxMs);
  }

  const valid = candidates.filter((ms) => isWithinBounds(ms, minMs, maxMs));
  const pool = valid.length > 0 ? valid : candidates;

  let best = pool[0];
  let bestDist = Math.abs(best - baseMs);

  for (let i = 1; i < pool.length; i++) {
    const dist = Math.abs(pool[i] - baseMs);

    if (dist < bestDist) {
      best = pool[i];
      bestDist = dist;
    }
  }

  return clampToBounds(best, minMs, maxMs);
}

/** Returns true if no valid timestamp exists for `(hour, minute)` within `[minMs, maxMs]`. */
export function isClockMinuteOutOfRange(
  baseMs: number,
  hour: number,
  minute: number,
  options: ClockBounds = {},
): boolean {
  const { timeZone, minMs, maxMs } = options;

  if (minMs === undefined && maxMs === undefined) {
    return false;
  }

  const candidates = gatherCandidates(baseMs, hour, minute, timeZone);

  return !candidates.some((ms) => isWithinBounds(ms, minMs, maxMs));
}

/** Returns true if an entire hour (all 60 minutes) falls outside `[minMs, maxMs]`. */
export function isClockHourOutOfRange(
  baseMs: number,
  hour: number,
  options: ClockBounds = {},
): boolean {
  const { timeZone, minMs, maxMs } = options;

  if (minMs === undefined && maxMs === undefined) {
    return false;
  }

  const startCandidates = gatherCandidates(baseMs, hour, 0, timeZone);
  const endCandidates = gatherCandidates(baseMs, hour, 59, timeZone);

  for (let i = 0; i < startCandidates.length; i++) {
    const hourStart = startCandidates[i];
    const hourEnd = endCandidates[i] ?? hourStart + 59 * 60_000;
    const afterMin = minMs === undefined || hourEnd >= minMs;
    const beforeMax = maxMs === undefined || hourStart <= maxMs;

    if (afterMin && beforeMax) {
      return false;
    }
  }

  return true;
}

/** Returns true when two epoch timestamps fall within the same calendar minute. */
export function isSameClockMinute(firstMs: number, secondMs: number): boolean {
  return Math.floor(firstMs / 60_000) === Math.floor(secondMs / 60_000);
}

/**
 * Steps a timestamp forward or backward by `deltaMinutes` on whole-minute boundaries
 * and clamps the result to `[minMs, maxMs]`.
 */
export function stepClockTime(
  valueMs: number,
  deltaMinutes: number,
  options: Pick<ClockBounds, 'minMs' | 'maxMs'> = {},
): number {
  const { minMs, maxMs } = options;
  const aligned = Math.floor(valueMs / 60_000) * 60_000;
  const candidate = aligned + deltaMinutes * 60_000;

  return clampToBounds(candidate, minMs, maxMs);
}

/** Returns true when stepping by `deltaMinutes` moves to a different valid minute. */
export function canStepClockTime(
  valueMs: number,
  deltaMinutes: number,
  options: Pick<ClockBounds, 'minMs' | 'maxMs'> = {},
): boolean {
  const next = stepClockTime(valueMs, deltaMinutes, options);

  return !isSameClockMinute(next, valueMs);
}
