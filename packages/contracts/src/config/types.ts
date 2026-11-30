import type { IconName } from '../iconNames';
import type { CardRows } from './cardRows';
import type { CardSize } from './cardSize';
import type { ForecastType } from './weatherForecast';

type EntityId<Domain extends string> = `${Domain}.${string}`;

interface DisplayOptions {
  name?: string;
  icon?: IconName;
  /** Forces the card to start on a new grid row (column 1). */
  newRow?: boolean;
}

export type AccessoryConfig = DisplayOptions &
  ({ type: 'light'; entity: EntityId<'light'> } | { type: 'outlet'; entity: EntityId<'switch'> });

export interface PstrykConfig extends Pick<DisplayOptions, 'name' | 'newRow'> {
  type: 'pstryk';
  entity: EntityId<'sensor'>;
  sellPrice?: EntityId<'sensor'>;
  nextPrice?: EntityId<'sensor'>;
  usage?: EntityId<'sensor'>;
  schedule?: EntityId<'sensor'>;
  sellSchedule?: EntityId<'sensor'>;
  monthlyAvg?: EntityId<'sensor'>;
  dailyBalance?: EntityId<'sensor'>;
  monthlyBalance?: EntityId<'sensor'>;
  /** Defaults to 'half'. */
  size?: CardSize;
  /** Defaults to 2. */
  rows?: CardRows;
}

export interface WeatherConfig extends Pick<DisplayOptions, 'name' | 'newRow'> {
  type: 'weather';
  entity: EntityId<'weather'>;
  /** Defaults to 'full'. */
  size?: CardSize;
  /** Defaults to 2. */
  rows?: CardRows;
  /** Defaults to 'hourly'. */
  forecast?: ForecastType;
}

export type ClockDisplay = 'time' | 'date' | 'datetime';

/** Shows the device's own time and date, so it has no Home Assistant entity. */
export interface ClockConfig extends Pick<DisplayOptions, 'name' | 'newRow'> {
  type: 'clock';
  /** Defaults to 'datetime'. */
  display?: ClockDisplay;
  /** Defaults to 'quarter'. */
  size?: CardSize;
}

/** Empty grid slot used to position neighboring cards freely. */
export interface SpacerConfig extends Pick<DisplayOptions, 'newRow'> {
  type: 'spacer';
  /** Defaults to 'quarter'. */
  size?: CardSize;
}

export interface ClimateConfig extends Pick<DisplayOptions, 'name' | 'newRow'> {
  type: 'climate';
  entity: EntityId<'climate'>;
  temperatureUnit?: '°C' | '°F';
}

export type ValueTemplate = 'tile' | 'hero' | 'compact';

export interface ValueConfig extends DisplayOptions {
  type: 'value';
  entity: EntityId<'sensor'> | EntityId<'input_number'>;
  /** Defaults to 'tile'. */
  template?: ValueTemplate;
  /** Overrides the entity's unit_of_measurement, at most 12 characters. */
  unit?: string;
  /** Decimal places from 0 to 3. Defaults to the standard sensor formatting. */
  precision?: number;
}

export interface ToggleConfig extends DisplayOptions {
  type: 'toggle';
  entity: EntityId<'input_boolean'> | EntityId<'switch'> | EntityId<'binary_sensor'>;
}

export interface SceneConfig extends DisplayOptions {
  type: 'scene';
  entity: EntityId<'scene'> | EntityId<'script'>;
}

export type NapperSize = 'half' | 'full';

export interface NapperConfig extends Pick<DisplayOptions, 'name' | 'newRow'> {
  type: 'napper';
  /** Binary sensor showing whether the baby is sleeping (`binary_sensor.<baby>_sleeping`). */
  entity: EntityId<'binary_sensor'>;
  /** Active nap start timestamp (`sensor.<baby>_current_nap`). */
  currentNap?: EntityId<'sensor'>;
  /** Next scheduled nap timestamp (`sensor.<baby>_next_nap`). */
  nextNap?: EntityId<'sensor'>;
  /** Next scheduled bedtime timestamp (`sensor.<baby>_next_bedtime`). */
  nextBedtime?: EntityId<'sensor'>;
  /** Last bedtime timestamp (`sensor.<baby>_last_bedtime`). */
  lastBedtime?: EntityId<'sensor'>;
  /** Last wake-up timestamp (`sensor.<baby>_last_wake_up`). */
  lastWakeUp?: EntityId<'sensor'>;
  /** Expected nap duration in minutes (`sensor.<baby>_nap_expected_duration`). */
  expectedDuration?: EntityId<'sensor'>;
  /** Expected nap end timestamp (`sensor.<baby>_nap_expected_end_time`). */
  expectedEndTime?: EntityId<'sensor'>;
  /** Defaults to 'half'. */
  size?: NapperSize;
  /** Defaults to 2. */
  rows?: CardRows;
}

export type CardConfig =
  | AccessoryConfig
  | PstrykConfig
  | WeatherConfig
  | ClockConfig
  | SpacerConfig
  | ClimateConfig
  | ValueConfig
  | ToggleConfig
  | SceneConfig
  | NapperConfig;

/** Cards bound to a Home Assistant entity; clock and spacer cards have none. */
export type EntityCardConfig = Exclude<CardConfig, ClockConfig | SpacerConfig>;

export interface BadgeConfig extends DisplayOptions {
  type: 'temperature';
  entity: EntityId<'sensor'>;
}

/** A titled group of cards inside a view. Sections follow the view's own cards, in order. */
export interface SectionConfig {
  /** Stable and unique within its view. */
  id: string;
  title: string;
  cards?: readonly CardConfig[];
}

export interface ViewConfig {
  id: string;
  title: string;
  badges?: readonly BadgeConfig[];
  /** Cards outside any section, shown first. */
  cards?: readonly CardConfig[];
  sections?: readonly SectionConfig[];
}

export interface PollingConfig {
  controlsMs: number;
  observationsMs: number;
  metadataMs: number;
}

export type HeaderStyle = 'default' | 'inline' | 'tabs' | 'status';

export interface ThemeConfig {
  compact?: boolean;
  hideViewSwitcher?: boolean;
  /** @deprecated Kept for backwards-compatible validation of existing configs. */
  headerStyle?: HeaderStyle;
}

export interface HomeConfig {
  timeZone?: string;
  sun?: EntityId<'sun'>;
  polling?: Partial<PollingConfig>;
  theme?: ThemeConfig;
  views: readonly ViewConfig[];
}

export interface DashboardDocument extends HomeConfig {
  schemaVersion: 1;
}

/** Value, toggle, and spacer cards may leave the icon unset. */
type WithIcon<Card> = Card extends { type: 'value' | 'toggle' | 'spacer' }
  ? Card
  : Card & { icon: IconName };
export type ConfiguredCard = WithIcon<CardConfig>;
export type ConfiguredBadge = BadgeConfig & { icon: IconName };

export interface ConfiguredSection extends Omit<SectionConfig, 'cards'> {
  cards: readonly ConfiguredCard[];
}

export interface ConfiguredView extends Omit<ViewConfig, 'badges' | 'cards' | 'sections'> {
  badges: readonly ConfiguredBadge[];
  cards: readonly ConfiguredCard[];
  sections: readonly ConfiguredSection[];
}

export interface AppConfig extends Omit<HomeConfig, 'polling' | 'views'> {
  polling: PollingConfig;
  views: readonly ConfiguredView[];
}
