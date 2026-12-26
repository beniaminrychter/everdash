import { viewCards } from '@everdash/contracts/config/sections';
import type { AppConfig, CardConfig } from '@everdash/contracts/config/types';
import { isForecastType } from '@everdash/contracts/config/weatherForecast';
import { PolicyError } from './policy-error';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function configuredEntityIds(config: AppConfig): Set<string> {
  const entityIds = new Set<string>();
  if (config.sun) {
    entityIds.add(config.sun);
  }
  for (const view of config.views) {
    for (const badge of view.badges) {
      entityIds.add(badge.entity);
    }
    for (const card of viewCards(view)) {
      if (card.type === 'clock' || card.type === 'spacer') {
        continue;
      }

      entityIds.add(card.entity);
      if (card.type === 'pstryk') {
        for (const id of [
          card.sellPrice,
          card.nextPrice,
          card.usage,
          card.schedule,
          card.sellSchedule,
          card.monthlyAvg,
          card.dailyBalance,
          card.monthlyBalance,
        ]) {
          if (id) {
            entityIds.add(id);
          }
        }
      }
      if (card.type === 'napper') {
        for (const id of [
          card.currentNap,
          card.nextNap,
          card.nextBedtime,
          card.lastBedtime,
          card.lastWakeUp,
          card.expectedDuration,
          card.expectedEndTime,
        ]) {
          if (id) {
            entityIds.add(id);
          }
        }
      }
    }
  }
  return entityIds;
}

export function filterConfiguredStates(states: unknown, config: AppConfig): unknown[] {
  if (!Array.isArray(states)) {
    throw new PolicyError('Home Assistant returned an invalid state catalog.');
  }
  const configured = configuredEntityIds(config);
  return states.filter(
    (state) =>
      isRecord(state) && typeof state.entity_id === 'string' && configured.has(state.entity_id),
  );
}

function isConfiguredCard(
  config: AppConfig,
  entityId: string,
  types: readonly CardConfig['type'][],
): boolean {
  return config.views.some((view) =>
    viewCards(view).some(
      (card) =>
        card.type !== 'clock' &&
        card.type !== 'spacer' &&
        card.entity === entityId &&
        types.includes(card.type),
    ),
  );
}

function assertKeys(data: Record<string, unknown>, allowed: readonly string[]) {
  for (const key of Object.keys(data)) {
    if (!allowed.includes(key)) {
      throw new PolicyError('The service payload contains unsupported fields.');
    }
  }
}

function assertEntity(
  data: Record<string, unknown>,
  domain: string,
  config: AppConfig,
  types: readonly CardConfig['type'][],
): string {
  if (
    typeof data.entity_id !== 'string' ||
    !data.entity_id.startsWith(`${domain}.`) ||
    !isConfiguredCard(config, data.entity_id, types)
  ) {
    throw new PolicyError('The target entity is not configured for this service.');
  }
  return data.entity_id;
}

const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

function validateOptionalNapperTimestamp(value: unknown, field = 'timestamp'): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (
    typeof value !== 'string' ||
    value.length > 64 ||
    !ISO_TIMESTAMP_PATTERN.test(value) ||
    !Number.isFinite(Date.parse(value))
  ) {
    throw new PolicyError(`${field} must be a valid ISO 8601 date-time string.`);
  }

  return value;
}

export function validateServiceCommand(
  domain: string,
  service: string,
  input: unknown,
  config: AppConfig,
): Record<string, unknown> {
  if (!isRecord(input)) {
    throw new PolicyError('The service payload must be an object.');
  }
  if (domain === 'light' && (service === 'turn_on' || service === 'turn_off')) {
    assertKeys(
      input,
      service === 'turn_on'
        ? ['entity_id', 'brightness_pct', 'rgb_color', 'color_temp_kelvin']
        : ['entity_id'],
    );
    assertEntity(input, 'light', config, ['light']);
    if (
      input.brightness_pct !== undefined &&
      (service !== 'turn_on' ||
        typeof input.brightness_pct !== 'number' ||
        !Number.isFinite(input.brightness_pct) ||
        input.brightness_pct < 0 ||
        input.brightness_pct > 100)
    ) {
      throw new PolicyError('brightness_pct must be a number between 0 and 100.');
    }
    if (
      input.rgb_color !== undefined &&
      (service !== 'turn_on' ||
        !Array.isArray(input.rgb_color) ||
        input.rgb_color.length !== 3 ||
        input.rgb_color.some(
          (channel) =>
            typeof channel !== 'number' ||
            !Number.isInteger(channel) ||
            channel < 0 ||
            channel > 255,
        ))
    ) {
      throw new PolicyError('rgb_color must contain three integer channels from 0 to 255.');
    }
    if (
      input.color_temp_kelvin !== undefined &&
      (service !== 'turn_on' ||
        typeof input.color_temp_kelvin !== 'number' ||
        !Number.isInteger(input.color_temp_kelvin) ||
        input.color_temp_kelvin < 1000 ||
        input.color_temp_kelvin > 20000)
    ) {
      throw new PolicyError('color_temp_kelvin must be an integer between 1000 and 20000.');
    }
    if (input.rgb_color !== undefined && input.color_temp_kelvin !== undefined) {
      throw new PolicyError('rgb_color and color_temp_kelvin cannot be combined.');
    }
    return { ...input };
  }
  if (domain === 'switch' && (service === 'turn_on' || service === 'turn_off')) {
    assertKeys(input, ['entity_id']);
    assertEntity(input, 'switch', config, ['outlet', 'toggle']);
    return { entity_id: input.entity_id };
  }
  if (domain === 'input_boolean' && (service === 'turn_on' || service === 'turn_off')) {
    assertKeys(input, ['entity_id']);
    assertEntity(input, 'input_boolean', config, ['toggle']);
    return { entity_id: input.entity_id };
  }
  if ((domain === 'scene' || domain === 'script') && service === 'turn_on') {
    assertKeys(input, ['entity_id']);
    assertEntity(input, domain, config, ['scene']);
    return { entity_id: input.entity_id };
  }
  if (
    domain === 'climate' &&
    ['set_temperature', 'set_hvac_mode', 'set_fan_mode'].includes(service)
  ) {
    const allowed =
      service === 'set_temperature'
        ? ['entity_id', 'temperature']
        : ['entity_id', service === 'set_hvac_mode' ? 'hvac_mode' : 'fan_mode'];
    assertKeys(input, allowed);
    assertEntity(input, 'climate', config, ['climate']);
    const field =
      service === 'set_temperature'
        ? 'temperature'
        : service === 'set_hvac_mode'
          ? 'hvac_mode'
          : 'fan_mode';
    if (service === 'set_temperature') {
      if (
        typeof input.temperature !== 'number' ||
        !Number.isFinite(input.temperature) ||
        input.temperature < -50 ||
        input.temperature > 100
      ) {
        throw new PolicyError('temperature must be a finite value from -50 to 100.');
      }
    } else if (
      typeof input[field] !== 'string' ||
      !input[field].trim() ||
      input[field].length > 64
    ) {
      throw new PolicyError(`${field} must be a non-empty string of at most 64 characters.`);
    }
    return { ...input };
  }
  if (domain === 'weather' && service === 'get_forecasts') {
    assertKeys(input, ['entity_id', 'type']);
    assertEntity(input, 'weather', config, ['weather']);
    if (!isForecastType(input.type)) {
      throw new PolicyError('Only hourly and daily weather forecasts are supported.');
    }
    return { entity_id: input.entity_id, type: input.type };
  }
  if (
    domain === 'napper' &&
    [
      'log_sleep_start',
      'log_sleep_end',
      'log_bedtime',
      'log_wake_up',
      'update_log',
      'delete_log',
      'get_logs',
    ].includes(service)
  ) {
    const configured = config.views.some((view) =>
      viewCards(view).some((card) => card.type === 'napper'),
    );
    if (!configured) {
      throw new PolicyError('No Napper card is configured for this service.');
    }
    if (service === 'get_logs') {
      assertKeys(input, ['category']);
      if (
        input.category !== undefined &&
        (typeof input.category !== 'string' ||
          !['', 'NAP', 'BED_TIME', 'WOKE_UP'].includes(input.category))
      ) {
        throw new PolicyError('Unsupported Napper log category.');
      }
      return input.category !== undefined ? { category: input.category } : {};
    }
    if (service === 'delete_log') {
      assertKeys(input, ['log_id']);
      if (typeof input.log_id !== 'string' || !input.log_id.trim() || input.log_id.length > 128) {
        throw new PolicyError('log_id must be a non-empty string of at most 128 characters.');
      }
      return { log_id: input.log_id };
    }
    if (service === 'update_log') {
      assertKeys(input, ['log_id', 'start', 'end']);
      if (typeof input.log_id !== 'string' || !input.log_id.trim() || input.log_id.length > 128) {
        throw new PolicyError('log_id must be a non-empty string of at most 128 characters.');
      }
      const start = validateOptionalNapperTimestamp(input.start, 'start');
      const end = validateOptionalNapperTimestamp(input.end, 'end');
      if (start === undefined) {
        throw new PolicyError('start is required.');
      }
      return { log_id: input.log_id, start, ...(end !== undefined ? { end } : {}) };
    }
    if (service === 'log_sleep_end') {
      assertKeys(input, ['log_id', 'timestamp']);
      if (
        input.log_id !== undefined &&
        (typeof input.log_id !== 'string' || !input.log_id.trim() || input.log_id.length > 128)
      ) {
        throw new PolicyError('log_id must be a non-empty string of at most 128 characters.');
      }
      const timestamp = validateOptionalNapperTimestamp(input.timestamp);
      return {
        ...(input.log_id !== undefined ? { log_id: input.log_id } : {}),
        ...(timestamp !== undefined ? { timestamp } : {}),
      };
    }
    assertKeys(input, ['timestamp']);
    const timestamp = validateOptionalNapperTimestamp(input.timestamp);
    return timestamp !== undefined ? { timestamp } : {};
  }
  throw new PolicyError('This Home Assistant service is not supported.');
}
