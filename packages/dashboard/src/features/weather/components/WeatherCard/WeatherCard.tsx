import { useRef } from 'preact/hooks';
import { useI18n } from '@everdash/ui/i18n/index';
import type { CardRows } from '@everdash/contracts/config/cardRows';
import { defaultCardRows } from '@everdash/contracts/config/cardRows';
import type { CardSize } from '@everdash/contracts/config/cardSize';
import { defaultForecastType } from '@everdash/contracts/config/weatherForecast';
import type { ForecastType } from '@everdash/contracts/config/weatherForecast';
import { mapWeather } from '../../data/forecast';
import { fullRowZones, halfRowEntries } from '../../data/fit';
import { weatherView } from '../../data/view';
import { useElementWidth } from '../../hooks/useElementWidth';
import type { WeatherView } from '../../data/view';
import type { Entity } from '../../../../shared/home-assistant/entities';
import { Widget } from '@everdash/ui/ui/Widget/Widget';
import { ForecastList } from '../ForecastList/ForecastList';
import { ForecastStrip } from '../ForecastStrip/ForecastStrip';
import { WeatherCurrent } from '../WeatherCurrent/WeatherCurrent';
import { WeatherDetails } from '../WeatherDetails/WeatherDetails';
import styles from './WeatherCard.module.css';

interface Props {
  entity: Entity | undefined;
  /** The forecast the card asked for, as Home Assistant returned it. */
  forecast?: readonly unknown[];
  /** The daily forecast, read for today's high and low when the card shows hourly entries. */
  dailyForecast?: readonly unknown[];
  /** The forecast the card asked for; the entity may only offer the other one. */
  forecastType?: ForecastType;
  title?: string;
  titleId?: string;
  online: boolean;
  now: number;
  timeZone?: string;
  /** How wide the card is drawn; each size has its own layout. */
  size?: CardSize;
  /** One row is as tall as an accessory tile, two rows as two tiles. */
  rows?: CardRows;
  /** Opens the full-screen forecast view when the card is tapped. */
  onOpen?: () => void;
}

/** How a layout shows the forecast: a short vertical list, a few entries across, or the full strip. */
type ForecastKind = 'list' | 'fit' | 'strip';

/** The entries a two-row short forecast shows. */
const shortForecast = 4;

const layoutClasses: Record<CardSize, string> = {
  quarter: styles.quarter,
  half: styles.half,
  full: styles.full,
};
const rowClasses: Record<CardRows, string> = { 1: styles.oneRow, 2: styles.twoRows };

export function WeatherCard({
  entity,
  forecast: rawForecast,
  dailyForecast,
  forecastType = defaultForecastType,
  online,
  now,
  timeZone,
  title,
  titleId = 'weather-title',
  size = 'full',
  rows = defaultCardRows,
  onOpen,
}: Props) {
  const { t, locale } = useI18n();
  const dragOrigin = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const reading = mapWeather(entity, rawForecast, now, {
    dailyForecast,
    timeZone,
    type: forecastType,
  });
  const view = weatherView({ forecastType, locale, online, reading, t });
  // A one-row card shows only the entries that fit the width it was given.
  const [rowRef, rowWidth] = useElementWidth<HTMLDivElement>();
  const accessibleTitle = title || t('Current weather');

  const handleMouseDown = (event: MouseEvent) => {
    if (!onOpen) {
      return;
    }

    dragOrigin.current = { moved: false, x: event.clientX, y: event.clientY };
  };

  const handleTouchStart = (event: TouchEvent) => {
    if (!onOpen || event.touches.length === 0) {
      return;
    }

    const touch = event.touches[0];
    dragOrigin.current = { moved: false, x: touch.clientX, y: touch.clientY };
  };

  const handleTouchMove = (event: TouchEvent) => {
    if (!dragOrigin.current || event.touches.length === 0) {
      return;
    }

    const touch = event.touches[0];
    if (
      Math.abs(touch.clientX - dragOrigin.current.x) > 10 ||
      Math.abs(touch.clientY - dragOrigin.current.y) > 10
    ) {
      dragOrigin.current.moved = true;
    }
  };

  const handleCardClick = (event: MouseEvent) => {
    if (!onOpen) {
      return;
    }

    const origin = dragOrigin.current;
    dragOrigin.current = null;

    if (
      origin &&
      (origin.moved ||
        Math.abs(event.clientX - origin.x) > 10 ||
        Math.abs(event.clientY - origin.y) > 10)
    ) {
      return;
    }

    onOpen();
  };

  const forecast = (kind: ForecastKind, view: WeatherView, limit = shortForecast) => {
    // No room for even two entries: a one-row card shows the conditions alone.
    if (limit === 0) {
      return null;
    }

    if (view.entries.length === 0 || !view.forecastType) {
      return <p class={styles.unavailable}>{view.unavailable}</p>;
    }

    const common = {
      temperatureUnit: reading.temperatureUnit,
      timeZone,
      type: view.forecastType,
    };

    return (
      <div class={styles.forecast}>
        {kind === 'list' && (
          <ForecastList entries={view.entries.slice(0, shortForecast)} {...common} />
        )}
        {kind === 'fit' && (
          <ForecastStrip
            entries={view.entries}
            limit={limit}
            fit
            compact={rows === 1}
            hideChance={rows === 2}
            {...common}
          />
        )}
        {kind === 'strip' && <ForecastStrip entries={view.entries} roomy {...common} />}
        {view.fellBack && <p class={styles.fallback}>{view.note}</p>}
      </div>
    );
  };

  return (
    <Widget
      title={accessibleTitle}
      titleId={titleId}
      className={`${styles.card} ${layoutClasses[size]} ${rowClasses[rows]} ${onOpen ? styles.interactive : ''}`}
      hideTitle={rows === 1 || !title}
      onClick={onOpen ? handleCardClick : undefined}
      onMouseDown={onOpen ? handleMouseDown : undefined}
      onTouchStart={onOpen ? handleTouchStart : undefined}
      onTouchMove={onOpen ? handleTouchMove : undefined}
    >
      {onOpen && (
        <button
          type="button"
          class={styles.openTrigger}
          aria-label={t('Open {name} forecast', { name: accessibleTitle })}
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
        />
      )}
      {rows === 1 && size === 'quarter' && (
        <WeatherCurrent view={view} variant="glance" size="quarter" />
      )}
      {rows === 1 && size === 'half' && (
        <div class={styles.row} ref={rowRef}>
          <div class={styles.zone}>
            <WeatherCurrent view={view} variant="glance" size="half" />
          </div>
          {forecast('fit', view, halfRowEntries(rowWidth))}
        </div>
      )}
      {rows === 1 && size === 'full' && (
        <div class={styles.row} ref={rowRef}>
          <div class={styles.zone}>
            <WeatherCurrent view={view} variant="inline" size="full" />
          </div>
          {fullRowZones(rowWidth).details && (
            <div class={styles.rowDetails}>
              <WeatherDetails details={view.details} layout="grid" />
            </div>
          )}
          {forecast('fit', view, fullRowZones(rowWidth).entries)}
        </div>
      )}
      {rows === 2 && size === 'quarter' && (
        <>
          <WeatherCurrent view={view} variant="inline" size="quarter" />
          <div class={styles.list}>{forecast('list', view)}</div>
        </>
      )}
      {rows === 2 && size === 'half' && (
        <>
          <WeatherCurrent view={view} variant="inline" size="half" />
          <div class={styles.details}>
            <WeatherDetails details={view.details} layout="grid" />
          </div>
          {forecast('fit', view)}
        </>
      )}
      {rows === 2 && size === 'full' && (
        <>
          <div class={styles.top}>
            <WeatherCurrent view={view} variant="large" size="full" />
            <WeatherDetails details={view.details} layout="row" />
          </div>
          {forecast('strip', view)}
        </>
      )}
    </Widget>
  );
}
