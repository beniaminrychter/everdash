import type { NapperCommand } from '@everdash/contracts/home-assistant/contracts';
import { isRecord } from '../../../shared/home-assistant/entities';
import { parseScheduleTime } from '../../../shared/time/schedule';
import type { NapperPhase } from './model';

export type NapperLogCategory = 'NAP' | 'BED_TIME' | 'WOKE_UP';

export interface NapperLogEntry {
  id: string;
  category: NapperLogCategory;
  startMs: number;
  endMs?: number;
  isOpen: boolean;
}

export interface NapperLogDayGroup {
  dayKey: string;
  entries: NapperLogEntry[];
}

const dayFormatters = new Map<string, Intl.DateTimeFormat>();

function padNumber(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

/** Returns the local calendar day (YYYY-MM-DD) for an epoch timestamp in the dashboard time zone. */
export function napperDayKey(ms: number, timeZone?: string): string {
  const zoneKey = timeZone || '';
  let formatter = dayFormatters.get(zoneKey);

  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        timeZone: timeZone || undefined,
        year: 'numeric',
      });
    } catch {
      formatter = new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    }

    dayFormatters.set(zoneKey, formatter);
  }

  const parts = formatter.format(new Date(ms)).split('/');

  if (parts.length === 3) {
    const [day, month, year] = parts;

    return `${year}-${month}-${day}`;
  }

  const date = new Date(ms);

  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}`;
}

/**
 * Groups parsed logs by local calendar day (newest day first), always ensuring today is present
 * at index 0 so the default view displays strictly today's entries.
 */
export function groupLogsByDay(
  logs: readonly NapperLogEntry[],
  now: number,
  timeZone?: string,
): NapperLogDayGroup[] {
  const todayKey = napperDayKey(now, timeZone);
  const buckets = new Map<string, NapperLogEntry[]>([[todayKey, []]]);

  for (const entry of logs) {
    const key = napperDayKey(entry.startMs, timeZone);
    const list = buckets.get(key);

    if (list) {
      list.push(entry);
    } else {
      buckets.set(key, [entry]);
    }
  }

  return [...buckets.entries()]
    .sort(([first], [second]) => second.localeCompare(first))
    .map(([dayKey, entries]) => ({ dayKey, entries }));
}

const sleepCategories = new Set<string>(['NAP', 'BED_TIME', 'WOKE_UP']);

function parseLogTime(value: unknown, timeZone?: string): number | undefined {
  if (typeof value !== 'string' || !value.trim()) {
    return undefined;
  }

  const parsed = parseScheduleTime(value.trim(), timeZone);
  if (Number.isFinite(parsed)) {
    return parsed;
  }

  const fallback = Date.parse(value.trim());

  return Number.isFinite(fallback) ? fallback : undefined;
}

/** Formats an epoch timestamp as local ISO-8601 with explicit offset (matching ha-napper). */
export function formatIsoWithOffset(ms: number): string {
  const date = new Date(ms);
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = padNumber(Math.floor(absOffset / 60));
  const offsetMins = padNumber(absOffset % 60);

  return (
    `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}` +
    `T${padNumber(date.getHours())}:${padNumber(date.getMinutes())}:${padNumber(date.getSeconds())}.000` +
    `${sign}${offsetHours}:${offsetMins}`
  );
}

export function parseNapperLogs(raw: unknown, timeZone?: string): NapperLogEntry[] {
  let list: unknown;

  if (isRecord(raw) && isRecord(raw.service_response) && Array.isArray(raw.service_response.logs)) {
    list = raw.service_response.logs;
  } else if (isRecord(raw) && Array.isArray(raw.logs)) {
    list = raw.logs;
  } else {
    throw new Error('Invalid Napper logs response.');
  }

  const entries: NapperLogEntry[] = [];

  for (const item of list as unknown[]) {
    if (!isRecord(item) || item.skipped === true) {
      continue;
    }

    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : undefined;
    const category = typeof item.category === 'string' ? item.category : '';

    if (!id || !sleepCategories.has(category)) {
      continue;
    }

    const startMs = parseLogTime(item.start, timeZone);

    if (startMs === undefined) {
      continue;
    }

    const isOpen = Boolean(item.isOpen);
    const rawEndMs = category === 'NAP' && !isOpen ? parseLogTime(item.end, timeZone) : undefined;
    const endMs = rawEndMs !== undefined && rawEndMs >= startMs ? rawEndMs : undefined;

    entries.push({
      id,
      category: category as NapperLogCategory,
      startMs,
      endMs,
      isOpen,
    });
  }

  entries.sort((first, second) => second.startMs - first.startMs);

  return entries;
}

/** Finds the active sleep log entry matching the card's current sleeping phase, if present in today's logs. */
export function findActiveLog(
  logs: readonly NapperLogEntry[],
  phase: NapperPhase,
  currentNapLogId?: string,
): NapperLogEntry | undefined {
  if (phase === 'nap') {
    if (currentNapLogId && currentNapLogId !== 'current') {
      const exact = logs.find(
        (entry) => entry.category === 'NAP' && entry.id === currentNapLogId && entry.isOpen,
      );

      if (exact) {
        return exact;
      }
    }

    return logs.find((entry) => entry.category === 'NAP' && entry.isOpen);
  }

  if (phase === 'night') {
    const bedtime = logs.find((entry) => entry.category === 'BED_TIME');
    const wakeUp = logs.find((entry) => entry.category === 'WOKE_UP');

    if (bedtime && (!wakeUp || bedtime.startMs > wakeUp.startMs)) {
      return bedtime;
    }
  }

  return undefined;
}

/**
 * Builds the sequence of ha-napper service calls needed to change an existing log's timestamp(s).
 * ha-napper has no update_log service, so edits delete the existing log and re-create it.
 */
export function buildEditLogCommands(
  entry: NapperLogEntry,
  nextStartMs: number,
  nextEndMs?: number,
): NapperCommand[] {
  const remove: NapperCommand = {
    domain: 'napper',
    service: 'delete_log',
    data: { log_id: entry.id },
  };
  const startIso = formatIsoWithOffset(nextStartMs);

  if (entry.category === 'WOKE_UP') {
    return [remove, { domain: 'napper', service: 'log_wake_up', data: { timestamp: startIso } }];
  }

  if (entry.category === 'BED_TIME') {
    return [remove, { domain: 'napper', service: 'log_bedtime', data: { timestamp: startIso } }];
  }

  if (entry.isOpen) {
    return [
      remove,
      { domain: 'napper', service: 'log_sleep_start', data: { timestamp: startIso } },
    ];
  }

  const endMs = Math.max(nextStartMs, nextEndMs ?? entry.endMs ?? nextStartMs);

  return [
    remove,
    { domain: 'napper', service: 'log_sleep_start', data: { timestamp: startIso } },
    {
      domain: 'napper',
      service: 'log_sleep_end',
      data: { log_id: 'current', timestamp: formatIsoWithOffset(endMs) },
    },
  ];
}
