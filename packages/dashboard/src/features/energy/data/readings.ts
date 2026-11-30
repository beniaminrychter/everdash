import type { Entity } from '../../../shared/home-assistant/entities';
import { hasState } from '../../../shared/dashboard/readings';
import { isRecord } from '../../../shared/home-assistant/entities';
import { parseScheduleTime } from '../../../shared/time/schedule';

export type PriceTier = 'cheap' | 'standard' | 'expensive';

export interface PriceSlot {
  time: number;
  end: number;
  price: number;
}

export interface MonetaryReading {
  value: number;
  currency: string | null;
}

export interface EnergyExtras {
  sellScheduleEntity?: Entity;
  monthlyAvgEntity?: Entity;
  dailyBalanceEntity?: Entity;
  monthlyBalanceEntity?: Entity;
}

const number = (value: unknown): number | null => {
  if ((typeof value !== 'string' && typeof value !== 'number') || String(value).trim() === '') {
    return null;
  }

  const result = Number(value);

  return Number.isFinite(result) ? result : null;
};

export function powerKilowatts(entity: Entity | undefined): number | null {
  if (!hasState(entity)) {
    return null;
  }

  const value = number(entity.state);
  const unit = entity.attributes.unit_of_measurement;

  if (value === null || (unit !== 'W' && unit !== 'kW')) {
    return null;
  }

  return unit === 'W' ? value / 1000 : value;
}

function normalizeCurrency(raw: string): string {
  return /^(zł|zl)$/i.test(raw) ? 'PLN' : raw.toUpperCase();
}

function price(entity: Entity | undefined) {
  if (!hasState(entity)) {
    return null;
  }

  const value = number(entity.state);
  const unit = String(entity.attributes.unit_of_measurement || '').replace(/\s/g, '');
  const match = unit.match(/^(PLN|zł|zl|EUR)\/(kWh|MWh)$/i);

  if (value === null || !match) {
    return null;
  }

  const divisor = match[2].toLowerCase() === 'mwh' ? 1000 : 1;

  return {
    currency: normalizeCurrency(match[1]),
    divisor,
    value: value / divisor,
  };
}

function monetary(entity: Entity | undefined): MonetaryReading | null {
  if (!hasState(entity)) {
    return null;
  }

  const value = number(entity.state);

  if (value === null) {
    return null;
  }

  const unit = String(entity.attributes.unit_of_measurement || '').trim();
  const match = unit.match(/^(PLN|zł|zl|EUR)$/i);

  return {
    currency: match ? normalizeCurrency(match[1]) : null,
    value,
  };
}

function resolveScheduleDivisor(
  schedule: Entity | undefined,
  expectedCurrency: string | null,
  isDedicatedSchedule: boolean,
): number | null {
  if (!schedule || !hasState(schedule) || !expectedCurrency) {
    return null;
  }

  const rawUnit = String(schedule.attributes.unit_of_measurement || '').replace(/\s/g, '');

  if (!rawUnit && isDedicatedSchedule) {
    return 1;
  }

  const parsed = price({ ...schedule, state: '0' });

  if (!parsed || parsed.currency !== expectedCurrency) {
    return null;
  }

  return parsed.divisor;
}

function extractBestTimes(entity: Entity | undefined, now: number, timeZone?: string): Set<number> {
  const best = new Set<number>();

  if (!entity || !hasState(entity)) {
    return best;
  }

  const raw = entity.attributes['Best prices'] ?? entity.attributes.best_prices;

  if (!Array.isArray(raw)) {
    return best;
  }

  raw.forEach((item) => {
    if (!isRecord(item)) {
      return;
    }

    const time = parseScheduleTime(item.time ?? item.start, timeZone);

    if (Number.isFinite(time) && time >= now - 26 * 3_600_000 && time <= now + 172_800_000) {
      best.add(time);
    }
  });

  return best;
}

function extractSlots(
  schedule: Entity | undefined,
  divisor: number | null,
  now: number,
  timeZone?: string,
): PriceSlot[] {
  const records = new Map<number, { price: number; end: number }>();

  if (schedule && hasState(schedule) && divisor !== null) {
    const { attributes } = schedule;
    const raw = [
      attributes.prices,
      attributes.prices_today,
      attributes.prices_tomorrow,
      attributes['All prices'],
    ];

    raw.forEach((list) => {
      if (!Array.isArray(list)) {
        return;
      }

      list.forEach((item) => {
        if (!isRecord(item)) {
          return;
        }

        const time = parseScheduleTime(item.time ?? item.start, timeZone);
        const value = number(item.price);

        if (
          !Number.isFinite(time) ||
          value === null ||
          // Retain the beginning of a 25-hour day when clocks move back.
          time < now - 26 * 3_600_000 ||
          time > now + 172_800_000
        ) {
          return;
        }

        if (!records.has(time)) {
          records.set(time, {
            end: parseScheduleTime(item.end, timeZone),
            price: value / divisor,
          });
        }
      });
    });
  }

  const times = [...records.keys()].sort((a, b) => a - b).slice(0, 288);

  return times.map((time, index) => {
    const record = records.get(time)!;
    const nextTime = times[index + 1];
    const inferred = nextTime && nextTime - time <= 3_600_000 ? nextTime : time + 3_600_000;

    return {
      end: Number.isFinite(record.end) && record.end > time ? record.end : inferred,
      price: record.price,
      time,
    };
  });
}

function dayFormatter(timeZone?: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    timeZone: timeZone || 'UTC',
    year: 'numeric',
  });
}

export function classifySlotTier(
  slot: PriceSlot,
  range: { minimum: number; maximum: number } | null,
  mode: 'buy' | 'sell',
  bestTimes?: ReadonlySet<number>,
): PriceTier {
  if (mode === 'buy' && bestTimes?.has(slot.time)) {
    return 'cheap';
  }

  if (!range) {
    return 'standard';
  }

  const span = range.maximum - range.minimum;

  if (span <= 1e-8) {
    return 'standard';
  }

  const ratio = (slot.price - range.minimum) / span;

  if (mode === 'sell') {
    if (ratio >= 0.65) {
      return 'cheap';
    }

    if (ratio <= 0.25) {
      return 'expensive';
    }

    return 'standard';
  }

  if (ratio <= 0.25) {
    return 'cheap';
  }

  if (ratio >= 0.65) {
    return 'expensive';
  }

  return 'standard';
}

export function selectCardSlots(
  todaySlots: readonly PriceSlot[],
  allSlots: readonly PriceSlot[],
  now: number,
  maxCount: number,
): PriceSlot[] {
  const source = todaySlots.length >= 2 ? todaySlots : allSlots;

  if (source.length <= maxCount) {
    return [...source];
  }

  let focusIndex = source.findIndex((slot) => slot.time <= now && slot.end > now);

  if (focusIndex < 0) {
    focusIndex = source.findIndex((slot) => slot.time > now);
  }

  if (focusIndex < 0) {
    focusIndex = source.length - 1;
  }

  const pastCount = Math.floor(maxCount / 3);
  const start = Math.max(0, Math.min(source.length - maxCount, focusIndex - pastCount));

  return source.slice(start, start + maxCount);
}

export function mapEnergy(
  buyEntity: Entity | undefined,
  sellEntity: Entity | undefined,
  nextEntity: Entity | undefined,
  now: number,
  scheduleEntity?: Entity,
  timeZone?: string,
  extras?: EnergyExtras,
) {
  const buy = price(buyEntity);
  const sell = price(sellEntity);
  const next = price(nextEntity);
  const currency = buy?.currency || sell?.currency || next?.currency || null;

  const buySchedule = scheduleEntity || buyEntity;
  const buyDivisor = resolveScheduleDivisor(buySchedule, currency, Boolean(scheduleEntity));
  const slots = extractSlots(buySchedule, buyDivisor, now, timeZone);

  const sellSchedule = extras?.sellScheduleEntity || sellEntity;
  const sellDivisor = resolveScheduleDivisor(
    sellSchedule,
    currency,
    Boolean(extras?.sellScheduleEntity),
  );
  const sellSlots = extractSlots(sellSchedule, sellDivisor, now, timeZone);

  const bestBuyTimes = extractBestTimes(buyEntity, now, timeZone);
  const upcoming = slots.filter((slot) => slot.end > now);
  const cheapest = upcoming.reduce<PriceSlot | null>(
    (best, slot) => (!best || slot.price < best.price ? slot : best),
    null,
  );
  const currentSlot = slots.find((slot) => slot.time <= now && slot.end > now) ?? null;
  const nextSlot = slots.find((slot) => slot.time > now);

  const target = parseScheduleTime(nextEntity?.attributes.target_hour, timeZone);
  const validNext = next?.currency === currency && (!Number.isFinite(target) || target > now);
  const legacyNext = buy ? number(buyEntity?.attributes['Next hour']) : null;
  const cheap = buyEntity?.attributes.is_cheap ?? buyEntity?.attributes['Is cheap'];
  const expensive = buyEntity?.attributes.is_expensive ?? buyEntity?.attributes['Is expensive'];

  const values = slots.map((slot) => slot.price);
  const average = values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : null;

  let status: 'unknown' | 'cheap' | 'expensive' | 'standard' = 'unknown';

  if (buy) {
    if (cheap === true) {
      status = 'cheap';
    } else if (expensive === true) {
      status = 'expensive';
    } else if (average !== null && buy.value < average && cheap !== false) {
      status = 'cheap';
    } else if (average !== null && buy.value > average && expensive !== false) {
      status = 'expensive';
    } else if (average !== null || typeof cheap === 'boolean' || typeof expensive === 'boolean') {
      status = 'standard';
    }
  }

  const day = dayFormatter(timeZone);
  const todayKey = day.format(new Date(now));
  const tomorrowKey = day.format(new Date(now + 24 * 3_600_000));

  const todaySlots = slots.filter((slot) => day.format(new Date(slot.time)) === todayKey);
  const tomorrowSlots = slots.filter((slot) => day.format(new Date(slot.time)) === tomorrowKey);
  const sellTodaySlots = sellSlots.filter((slot) => day.format(new Date(slot.time)) === todayKey);
  const sellTomorrowSlots = sellSlots.filter(
    (slot) => day.format(new Date(slot.time)) === tomorrowKey,
  );

  const todayPrices = todaySlots.map((slot) => slot.price);
  const todayMinimum = todayPrices.length ? Math.min(...todayPrices) : null;
  const todayMaximum = todayPrices.length ? Math.max(...todayPrices) : null;
  const todayAverage = todayPrices.length
    ? todayPrices.reduce((total, value) => total + value, 0) / todayPrices.length
    : null;
  const dailyRange =
    todayMinimum !== null && todayMaximum !== null ? todayMaximum - todayMinimum : null;
  const atDailyLow = Boolean(buy && todayMinimum !== null && buy.value <= todayMinimum + 1e-8);
  const position =
    buy && todayMinimum !== null && dailyRange !== null
      ? Math.max(0, Math.min(1, dailyRange > 0 ? (buy.value - todayMinimum) / dailyRange : 0))
      : null;

  if (buy && todayMinimum !== null && dailyRange !== null) {
    status =
      buy.value <= todayMinimum + dailyRange * 0.1 + 1e-8
        ? 'cheap'
        : dailyRange > 0 && buy.value >= todayMinimum + dailyRange * 0.75
          ? 'expensive'
          : 'standard';
  }

  const monthlyAvgParsed = price(extras?.monthlyAvgEntity);
  const monthlyAvg =
    monthlyAvgParsed && monthlyAvgParsed.currency === currency ? monthlyAvgParsed.value : null;
  const dailyBalance = monetary(extras?.dailyBalanceEntity);
  const monthlyBalance = monetary(extras?.monthlyBalanceEntity);

  return {
    atDailyLow,
    average,
    bestBuyTimes,
    buy: buy && buy.currency === currency ? buy.value : null,
    cheap: typeof cheap === 'boolean' ? cheap : null,
    cheapest,
    currency,
    currentSlot,
    dailyBalance,
    maximum: values.length ? Math.max(...values) : null,
    minimum: values.length ? Math.min(...values) : null,
    monthlyAvg,
    monthlyBalance,
    next:
      validNext && next
        ? next.value
        : legacyNext !== null && buy
          ? legacyNext / buy.divisor
          : (nextSlot?.price ?? null),
    position,
    sell: sell && sell.currency === currency ? sell.value : null,
    sellSlots,
    sellTodaySlots,
    sellTomorrowSlots,
    slots,
    status,
    todayAverage,
    todayMaximum,
    todayMinimum,
    todaySlots,
    tomorrowSlots,
  };
}

export type EnergyReading = ReturnType<typeof mapEnergy>;
