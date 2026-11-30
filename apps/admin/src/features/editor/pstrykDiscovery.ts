import type { PstrykConfig } from '@everdash/contracts/config/types';
import type { EntityOption } from '@/lib/api';

type SensorId = PstrykConfig['entity'];

export const PSTRYK_AUTO_FIELDS = [
  'sellPrice',
  'nextPrice',
  'schedule',
  'sellSchedule',
  'monthlyAvg',
  'dailyBalance',
  'monthlyBalance',
] as const;

export type PstrykAutoField = (typeof PSTRYK_AUTO_FIELDS)[number];

export interface PstrykPreset {
  /** Primary buy price sensor entity ID (uniquely identifies this ha_Pstryk installation). */
  entity: SensorId;
  /** Clean display name derived from the HA entity (e.g. "Pstryk Energy"). */
  name: string;
  sellPrice?: SensorId;
  nextPrice?: SensorId;
  schedule?: SensorId;
  sellSchedule?: SensorId;
  monthlyAvg?: SensorId;
  dailyBalance?: SensorId;
  monthlyBalance?: SensorId;
  usage?: SensorId;
  /** Number of matched ha_Pstryk sensors (buy price + auto-linked price/balance sensors). */
  matchedCount: number;
}

const BUY_PRICE_PATTERNS = [
  /^sensor\.([a-z0-9_]+?)_current_buy_price$/,
  /^sensor\.([a-z0-9_]+?)_buy_price$/,
] as const;

const FIELD_SUFFIXES: Readonly<Record<PstrykAutoField, readonly string[]>> = {
  dailyBalance: ['daily_financial_balance', 'financial_balance_daily'],
  monthlyAvg: ['buy_monthly_average', 'monthly_average_buy', 'monthly_average'],
  monthlyBalance: ['monthly_financial_balance', 'financial_balance_monthly'],
  nextPrice: ['buy_price_next_hour', 'next_hour_buy_price', 'next_buy_price', 'buy_next_hour'],
  schedule: ['json_buy', 'buy_prices_json', 'buy_schedule'],
  sellPrice: ['current_sell_price', 'sell_price'],
  sellSchedule: ['json_sell', 'sell_prices_json', 'sell_schedule'],
};

export function extractPstrykPrefix(entityId: string): string | undefined {
  for (const pattern of BUY_PRICE_PATTERNS) {
    const match = entityId.match(pattern);

    if (match) {
      return match[1];
    }
  }

  return undefined;
}

function titleCaseStem(stem: string): string {
  return stem
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1))
    .join(' ');
}

export function derivePstrykDisplayName(option: EntityOption, prefix: string): string {
  if (prefix === 'pstryk') {
    return 'Pstryk Energy';
  }

  if (option.name && option.name !== option.entityId) {
    const stripped = option.name
      .replace(/\s+(?:current\s+)?buy\s+price$/i, '')
      .replace(/\s+aktualna\s+cena\s+kupna$/i, '')
      .trim();

    if (stripped) {
      return stripped;
    }
  }

  return titleCaseStem(prefix);
}

function findMatchingSensor(
  prefix: string,
  suffixes: readonly string[],
  sensorIds: ReadonlySet<string>,
): SensorId | undefined {
  for (const suffix of suffixes) {
    const candidate: SensorId = `sensor.${prefix}_${suffix}`;

    if (sensorIds.has(candidate)) {
      return candidate;
    }
  }

  return undefined;
}

function findPowerSensor(prefix: string, sensors: readonly EntityOption[]): SensorId | undefined {
  const powerPrefix = `sensor.${prefix}_`;
  const match = sensors.find((item) => {
    if (!item.entityId.startsWith(powerPrefix)) {
      return false;
    }

    const isPowerUnit = item.unit === 'W' || item.unit === 'kW';
    const isPowerClass = item.deviceClass === 'power';
    const hasPowerName = item.entityId.includes('power');

    return isPowerUnit && (isPowerClass || hasPowerName);
  });

  return match ? (match.entityId as SensorId) : undefined;
}

/**
 * Discovers configured balgerion/ha_Pstryk installations from Home Assistant's sensor catalog
 * and resolves all explicit price, schedule, average, and balance entity IDs.
 */
export function discoverPstrykPresets(sensors: readonly EntityOption[]): PstrykPreset[] {
  const sensorIds = new Set(sensors.map((item) => item.entityId));
  const seenPrefixes = new Set<string>();
  const presets: PstrykPreset[] = [];

  for (const option of sensors) {
    const prefix = extractPstrykPrefix(option.entityId);

    if (!prefix || seenPrefixes.has(prefix)) {
      continue;
    }

    const matched: Partial<Record<PstrykAutoField, SensorId>> = {};
    let optionalCount = 0;

    for (const field of PSTRYK_AUTO_FIELDS) {
      const entityId = findMatchingSensor(prefix, FIELD_SUFFIXES[field], sensorIds);

      if (entityId) {
        matched[field] = entityId;
        optionalCount += 1;
      }
    }

    const explicitlyPstryk =
      option.entityId.includes('pstryk') || option.name.toLocaleLowerCase().includes('pstryk');

    if (optionalCount === 0 && !explicitlyPstryk) {
      continue;
    }

    seenPrefixes.add(prefix);
    const usage = findPowerSensor(prefix, sensors);

    presets.push({
      entity: option.entityId as SensorId,
      matchedCount: 1 + optionalCount,
      name: derivePstrykDisplayName(option, prefix),
      ...(usage ? { usage } : {}),
      ...matched,
    });
  }

  presets.sort((first, second) => first.name.localeCompare(second.name));

  return presets;
}

export function applyPstrykPreset(
  card: PstrykConfig,
  preset: PstrykPreset,
  previousPreset?: PstrykPreset,
): PstrykConfig {
  const shouldUpdateName = !card.name || (previousPreset && card.name === previousPreset.name);
  const keepCustomUsage = card.usage && (!previousPreset || card.usage !== previousPreset.usage);

  return {
    ...card,
    dailyBalance: preset.dailyBalance,
    entity: preset.entity,
    monthlyAvg: preset.monthlyAvg,
    monthlyBalance: preset.monthlyBalance,
    name: shouldUpdateName ? preset.name : card.name,
    nextPrice: preset.nextPrice,
    schedule: preset.schedule,
    sellPrice: preset.sellPrice,
    sellSchedule: preset.sellSchedule,
    usage: keepCustomUsage ? card.usage : preset.usage,
  };
}

export function hasPstrykOverrides(card: PstrykConfig, preset: PstrykPreset | undefined): boolean {
  if (!card.entity) {
    return false;
  }

  if (!preset) {
    return true;
  }

  return PSTRYK_AUTO_FIELDS.some((field) => (card[field] ?? '') !== (preset[field] ?? ''));
}
