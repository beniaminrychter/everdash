import type { NapperConfig } from '@everdash/contracts/config/types';
import type { EntityOption } from '@/lib/api';

type BinarySensorId = NapperConfig['entity'];
type SensorId = NonNullable<NapperConfig['currentNap']>;

export const NAPPER_SENSOR_FIELDS = [
  'currentNap',
  'nextNap',
  'nextBedtime',
  'lastBedtime',
  'lastWakeUp',
  'expectedDuration',
  'expectedEndTime',
] as const;

export type NapperSensorField = (typeof NAPPER_SENSOR_FIELDS)[number];

export interface NapperBabyPreset {
  /** Primary sleeping binary_sensor entity ID (uniquely identifies this baby preset). */
  entity: BinarySensorId;
  /** Clean display name derived from the HA entity (e.g. "Noe"). */
  name: string;
  currentNap?: SensorId;
  nextNap?: SensorId;
  nextBedtime?: SensorId;
  lastBedtime?: SensorId;
  lastWakeUp?: SensorId;
  expectedDuration?: SensorId;
  expectedEndTime?: SensorId;
  /** Number of matched sleep entities out of the 8 supported slots (1-8). */
  matchedCount: number;
}

const SLEEPING_ENTITY_PATTERN = /^binary_sensor\.([a-z0-9_]+?)_(?:baby_)?sleeping$/;

const FIELD_SUFFIXES: Readonly<Record<NapperSensorField, readonly string[]>> = {
  currentNap: ['current_nap'],
  expectedDuration: ['nap_expected_duration'],
  expectedEndTime: ['nap_expected_end_time'],
  lastBedtime: ['last_bedtime'],
  lastWakeUp: ['last_wake_up'],
  nextBedtime: ['next_bedtime', 'bedtime_expected_time'],
  nextNap: ['next_nap'],
};

export function extractSleepingPrefix(entityId: string): string | undefined {
  const match = entityId.match(SLEEPING_ENTITY_PATTERN);

  return match ? match[1] : undefined;
}

/**
 * ha-napper sets `_attr_has_entity_name = True` while also prefixing `_attr_name` with the baby
 * name, which makes Home Assistant generate doubled prefixes like `noe_noe`. Collapse those cleanly.
 */
export function collapseDoubledSegment(value: string, separator: string): string {
  const parts = value.split(separator).filter(Boolean);

  if (parts.length >= 2 && parts.length % 2 === 0) {
    const half = parts.length / 2;
    const first = parts.slice(0, half).join(separator);
    const second = parts.slice(half).join(separator);

    if (first.toLocaleLowerCase() === second.toLocaleLowerCase()) {
      return first;
    }
  }

  return value;
}

/** Extracts a short search stem for fetching a candidate baby's `sensor.*` entities. */
export function extractBabyQueryStem(entityId: string): string | undefined {
  const prefix = extractSleepingPrefix(entityId);

  return prefix ? collapseDoubledSegment(prefix, '_') : undefined;
}

function titleCaseStem(stem: string): string {
  return stem
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1))
    .join(' ');
}

export function deriveBabyDisplayName(option: EntityOption, prefix: string): string {
  if (option.name && option.name !== option.entityId) {
    const stripped = option.name.replace(/\s+(?:baby\s+)?sleeping$/i, '').trim();

    if (stripped) {
      return collapseDoubledSegment(stripped, ' ');
    }
  }

  return titleCaseStem(collapseDoubledSegment(prefix, '_'));
}

function candidatePrefixes(prefix: string): string[] {
  const collapsed = collapseDoubledSegment(prefix, '_');
  const doubled = `${collapsed}_${collapsed}`;

  return [...new Set([prefix, collapsed, doubled])];
}

function findMatchingSensor(
  prefixes: readonly string[],
  suffixes: readonly string[],
  sensorIds: ReadonlySet<string>,
): SensorId | undefined {
  for (const prefix of prefixes) {
    for (const suffix of suffixes) {
      const candidate: SensorId = `sensor.${prefix}_${suffix}`;

      if (sensorIds.has(candidate)) {
        return candidate;
      }
    }
  }

  return undefined;
}

/**
 * Discovers configured ha-napper babies from Home Assistant's entity catalog and resolves all
 * explicit sleep entity IDs for each baby.
 */
export function discoverNapperBabies(
  binarySensors: readonly EntityOption[],
  sensors: readonly EntityOption[],
): NapperBabyPreset[] {
  const sensorIds = new Set(sensors.map((item) => item.entityId));
  const presets: NapperBabyPreset[] = [];

  for (const option of binarySensors) {
    const prefix = extractSleepingPrefix(option.entityId);

    if (!prefix) {
      continue;
    }

    const prefixes = candidatePrefixes(prefix);
    const matched: Partial<Record<NapperSensorField, SensorId>> = {};
    let optionalCount = 0;

    for (const field of NAPPER_SENSOR_FIELDS) {
      const entityId = findMatchingSensor(prefixes, FIELD_SUFFIXES[field], sensorIds);

      if (entityId) {
        matched[field] = entityId;
        optionalCount += 1;
      }
    }

    const explicitlyNapper =
      option.entityId.includes('napper') || option.name.toLocaleLowerCase().includes('napper');

    if (optionalCount === 0 && !explicitlyNapper) {
      continue;
    }

    presets.push({
      entity: option.entityId as BinarySensorId,
      matchedCount: 1 + optionalCount,
      name: deriveBabyDisplayName(option, prefix),
      ...matched,
    });
  }

  presets.sort((first, second) => first.name.localeCompare(second.name));

  return presets;
}

export function applyBabyPreset(
  card: NapperConfig,
  preset: NapperBabyPreset,
  previousPreset?: NapperBabyPreset,
): NapperConfig {
  const shouldUpdateName = !card.name || (previousPreset && card.name === previousPreset.name);

  return {
    ...card,
    currentNap: preset.currentNap,
    entity: preset.entity,
    expectedDuration: preset.expectedDuration,
    expectedEndTime: preset.expectedEndTime,
    lastBedtime: preset.lastBedtime,
    lastWakeUp: preset.lastWakeUp,
    name: shouldUpdateName ? preset.name : card.name,
    nextBedtime: preset.nextBedtime,
    nextNap: preset.nextNap,
  };
}

export function hasNapperOverrides(
  card: NapperConfig,
  preset: NapperBabyPreset | undefined,
): boolean {
  if (!card.entity) {
    return false;
  }

  if (!preset) {
    return true;
  }

  return NAPPER_SENSOR_FIELDS.some((field) => (card[field] ?? '') !== (preset[field] ?? ''));
}
