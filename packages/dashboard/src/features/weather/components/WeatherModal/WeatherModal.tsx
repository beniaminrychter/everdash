import { Fragment } from 'preact';
import { useEffect } from 'preact/hooks';
import { formatNumber, translateText, useI18n } from '@everdash/ui/i18n/index';
import type { ForecastType } from '@everdash/contracts/config/weatherForecast';
import { resolveForecastType } from '@everdash/contracts/config/weatherForecast';
import { Icon } from '@everdash/ui/ui/Icon/Icon';
import type { IconName } from '@everdash/ui/ui/Icon/Icon';
import { Modal } from '@everdash/ui/ui/Modal/Modal';
import type { Entity } from '../../../../shared/home-assistant/entities';
import { formatTemperature } from '../../../../shared/dashboard/readings';
import {
  forecastDateLabel,
  forecastDayLabel,
  forecastTimeLabel,
  mapDailyForecast,
  mapHourlyForecast,
  mapWeather,
} from '../../data/forecast';
import type { ForecastEntry } from '../../data/forecast';
import { weatherView } from '../../data/view';
import { useScrollEdges } from '../../hooks/useScrollEdges';
import styles from './WeatherModal.module.css';

interface WeatherModalProps {
  title: string;
  eyebrow?: string;
  entityId: string;
  entity: Entity | undefined;
  hourlyForecast?: readonly unknown[];
  dailyForecast?: readonly unknown[];
  online: boolean;
  now: number;
  timeZone?: string;
  onLoadForecast?: (entityId: string, type: ForecastType) => void;
  onClose: () => void;
}

interface MetricTile {
  key: string;
  icon: IconName;
  label: string;
  value: string;
}

const formatReading = (value: number, locale: string, digits = 0) =>
  value.toLocaleString(locale, { maximumFractionDigits: digits, useGrouping: false });

function TemperatureCurve({
  entries,
  temperatureUnit,
  locale,
  timeZone,
}: {
  entries: readonly ForecastEntry[];
  temperatureUnit: string;
  locale: string;
  timeZone?: string;
}) {
  const slice = entries.slice(0, 24).filter((entry) => entry.temperature !== null);
  if (slice.length < 2) {
    return null;
  }

  const values = slice.map((entry) => entry.temperature as number);
  const minTemp = Math.min(...values);
  const maxTemp = Math.max(...values);
  const span = maxTemp - minTemp || 1;
  const width = 760;
  const height = 112;
  const padX = 20;
  const padTop = 24;
  const padBottom = 22;
  const plotHeight = height - padTop - padBottom;
  const stepX = (width - padX * 2) / (slice.length - 1);

  const points = slice.map((entry, index) => {
    const x = padX + index * stepX;
    const value = entry.temperature as number;
    const y = padTop + ((maxTemp - value) / span) * plotHeight;

    return { entry, value, x, y };
  });

  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(' ');
  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const areaPath = `${linePath} L${lastPoint.x.toFixed(1)},${(height - padBottom).toFixed(1)} L${firstPoint.x.toFixed(1)},${(height - padBottom).toFixed(1)} Z`;

  const labelStep = slice.length > 16 ? 4 : slice.length > 8 ? 2 : 1;

  return (
    <div class={styles.curveWrap} aria-hidden="true">
      <svg
        class={styles.curve}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="everdash-weather-curve" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#dfae42" stop-opacity="0.32" />
            <stop offset="100%" stop-color="#dfae42" stop-opacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#everdash-weather-curve)" />
        <path
          d={linePath}
          fill="none"
          stroke="#dfae42"
          stroke-width="2.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        {points.map((point, index) => {
          const showLabel = index === 0 || index === points.length - 1 || index % labelStep === 0;
          if (!showLabel) {
            return null;
          }

          return (
            <g key={point.entry.time}>
              <circle cx={point.x} cy={point.y} r="3.6" fill="#dfae42" />
              <text
                x={point.x}
                y={point.y - 9}
                text-anchor="middle"
                class={styles.curveTemp}
              >{`${formatTemperature(point.value, locale)}${temperatureUnit}`}</text>
              <text x={point.x} y={height - 4} text-anchor="middle" class={styles.curveTime}>
                {forecastTimeLabel(point.entry.time, locale, timeZone)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function WeatherModal({
  title,
  eyebrow,
  entityId,
  entity,
  hourlyForecast,
  dailyForecast,
  online,
  now,
  timeZone,
  onLoadForecast,
  onClose,
}: WeatherModalProps) {
  const { t, locale } = useI18n();

  const supportedFeatures = entity?.attributes.supported_features;

  useEffect(() => {
    if (!online || !entity || !onLoadForecast) {
      return;
    }

    const hourlySupport = resolveForecastType('hourly', supportedFeatures);
    if (
      hourlyForecast === undefined &&
      hourlySupport.type === 'hourly' &&
      !hourlySupport.fellBack
    ) {
      onLoadForecast(entityId, 'hourly');
    }

    const dailySupport = resolveForecastType('daily', supportedFeatures);
    if (dailyForecast === undefined && dailySupport.type === 'daily' && !dailySupport.fellBack) {
      onLoadForecast(entityId, 'daily');
    }
  }, [dailyForecast, entity, entityId, hourlyForecast, onLoadForecast, online, supportedFeatures]);

  const reading = mapWeather(entity, hourlyForecast, now, {
    dailyForecast,
    timeZone,
    type: 'hourly',
  });
  const view = weatherView({ forecastType: 'hourly', locale, online, reading, t });
  const hourlyEntries = view.available ? mapHourlyForecast(hourlyForecast, now, timeZone) : [];
  const dailyEntries = view.available ? mapDailyForecast(dailyForecast, now, timeZone) : [];
  const {
    edges,
    ref: stripRef,
    update: updateStripEdges,
  } = useScrollEdges<HTMLOListElement>(`modal-hourly:${hourlyEntries.length}`);

  const unit = reading.temperatureUnit;
  const formatTemp = (value: number | null) =>
    value === null ? '—' : `${formatTemperature(value, locale)}${unit}`;

  const metrics: MetricTile[] = view.details.map((detail) => ({
    icon: detail.icon,
    key: detail.key,
    label: detail.label,
    value: detail.value,
  }));

  if (view.available) {
    if (reading.windGustSpeed !== null) {
      metrics.push({
        icon: 'wind',
        key: 'wind-gust',
        label: t('Wind gusts'),
        value: `${formatReading(reading.windGustSpeed, locale, 1)} ${reading.windUnit}`.trim(),
      });
    }

    if (reading.dewPoint !== null) {
      metrics.push({
        icon: 'droplet',
        key: 'dew-point',
        label: t('Dew point'),
        value: `${formatTemperature(reading.dewPoint, locale)}${unit}`,
      });
    }

    if (reading.uvIndex !== null) {
      metrics.push({
        icon: 'sun',
        key: 'uv-index',
        label: t('UV index'),
        value: formatReading(reading.uvIndex, locale, 1),
      });
    }

    if (reading.visibility !== null) {
      metrics.push({
        icon: 'cloud',
        key: 'visibility',
        label: t('Visibility'),
        value: `${formatReading(reading.visibility, locale, 1)} ${reading.visibilityUnit}`.trim(),
      });
    }

    if (reading.cloudCoverage !== null) {
      metrics.push({
        icon: 'cloud',
        key: 'cloud-coverage',
        label: t('Cloud coverage'),
        value: `${formatReading(reading.cloudCoverage, locale)}%`,
      });
    }
  }

  const dailyTemps = dailyEntries.flatMap((entry) =>
    [entry.low, entry.temperature].filter((value): value is number => value !== null),
  );
  const weekMin = dailyTemps.length > 0 ? Math.min(...dailyTemps) : 0;
  const weekMax = dailyTemps.length > 0 ? Math.max(...dailyTemps) : 1;
  const weekSpan = weekMax - weekMin || 1;

  const stripClasses = [
    styles.stripBox,
    edges.start ? styles.moreBefore : '',
    edges.end ? styles.moreAfter : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Modal
      fullscreen
      title={title}
      eyebrow={eyebrow}
      closeLabel={t('Close weather forecast')}
      onClose={onClose}
    >
      <div class={styles.body} data-testid="weather-fullscreen">
        <div class={styles.hero}>
          <div class={styles.heroMain}>
            <Icon name={view.icon} className={styles.heroIcon} />
            <div class={styles.heroText}>
              <div class={styles.heroTempRow}>
                <strong class={styles.heroTemperature} data-testid="weather-modal-temperature">
                  {view.temperature}
                </strong>
                <span class={styles.heroCondition}>{view.condition}</span>
              </div>
              {(view.feelsLike !== null || view.high !== null || view.low !== null) && (
                <div class={styles.heroMeta}>
                  {view.feelsLike !== null && <span>{view.feelsLike}</span>}
                  {view.high !== null && <span>{view.high}</span>}
                  {view.low !== null && <span>{view.low}</span>}
                </div>
              )}
            </div>
          </div>

          {metrics.length > 0 && (
            <ul class={styles.metricsGrid} aria-label={t('Forecast details')}>
              {metrics.map((metric) => (
                <li key={metric.key} class={styles.metricCard}>
                  <span class={styles.metricLabel}>
                    <Icon name={metric.icon} className={styles.metricIcon} />
                    <span>{metric.label}</span>
                  </span>
                  <strong class={styles.metricValue}>{metric.value}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>

        <section class={styles.panel} aria-label={t('Hourly forecast')}>
          <div class={styles.panelHeader}>
            <h3>{t('Hourly forecast')}</h3>
            {hourlyEntries.length > 0 && <span class={styles.panelMeta}>{t('Next 24 hours')}</span>}
          </div>

          {hourlyEntries.length > 0 ? (
            <>
              <TemperatureCurve
                entries={hourlyEntries}
                temperatureUnit={unit}
                locale={locale}
                timeZone={timeZone}
              />
              <div class={stripClasses}>
                <ol
                  ref={stripRef}
                  class={styles.hourlyStrip}
                  aria-label={t('Hourly forecast')}
                  onScroll={updateStripEdges}
                >
                  {hourlyEntries.map((entry, index) => {
                    const conditionLabel = translateText(entry.condition, t);
                    const newDay = index > 0 && hourlyEntries[index - 1].day !== entry.day;

                    return (
                      <Fragment key={entry.time}>
                        {newDay && (
                          <li class={styles.dayDivider} data-modal-day-break={entry.day}>
                            {forecastDayLabel(entry, locale, t)}
                          </li>
                        )}
                        <li class={styles.hourCell} data-modal-forecast-hour={entry.time}>
                          <time dateTime={new Date(entry.time).toISOString()}>
                            {forecastTimeLabel(entry.time, locale, timeZone)}
                          </time>
                          <span class={styles.hourIconWrap} title={conditionLabel}>
                            <Icon name={entry.icon} className={styles.hourIcon} />
                            <span class={styles.hidden}>{conditionLabel}</span>
                          </span>
                          <strong class={styles.hourTemp}>{formatTemp(entry.temperature)}</strong>
                          {entry.precipitationProbability !== null && (
                            <span class={styles.hourPrecip} title={t('Chance of precipitation')}>
                              {formatNumber(entry.precipitationProbability, 0, locale)}%
                            </span>
                          )}
                          {entry.windSpeed !== null && (
                            <span class={styles.hourWind} title={t('Wind')}>
                              {`${formatReading(entry.windSpeed, locale, 0)} ${reading.windUnit}`.trim()}
                            </span>
                          )}
                        </li>
                      </Fragment>
                    );
                  })}
                </ol>
                <span class={`${styles.fade} ${styles.fadeBefore}`} aria-hidden="true" />
                <span class={`${styles.fade} ${styles.fadeAfter}`} aria-hidden="true" />
              </div>
            </>
          ) : (
            <p class={styles.emptyNote}>
              {online ? t('Hourly forecast unavailable') : t('Forecast unavailable offline')}
            </p>
          )}
        </section>

        <section class={styles.panel} aria-label={t('Daily forecast')}>
          <div class={styles.panelHeader}>
            <h3>{t('Daily forecast')}</h3>
          </div>

          {dailyEntries.length > 0 ? (
            <ol class={styles.dailyList} aria-label={t('Daily forecast')}>
              {dailyEntries.map((entry) => {
                const conditionLabel = translateText(entry.condition, t);
                const lowValue = entry.low ?? entry.temperature;
                const highValue = entry.temperature ?? entry.low;
                const barLeft = lowValue !== null ? ((lowValue - weekMin) / weekSpan) * 100 : 0;
                const barRight =
                  highValue !== null ? ((highValue - weekMin) / weekSpan) * 100 : 100;
                const barWidth = Math.max(8, barRight - barLeft);

                return (
                  <li key={entry.day} class={styles.dailyRow} data-modal-forecast-day={entry.day}>
                    <div class={styles.dailyDay}>
                      <time dateTime={entry.day} class={styles.dailyWeekday}>
                        {forecastDayLabel(entry, locale, t)}
                      </time>
                      <span class={styles.dailyDate}>{forecastDateLabel(entry, locale)}</span>
                    </div>

                    <div class={styles.dailyCondition} title={conditionLabel}>
                      <Icon name={entry.icon} className={styles.dailyIcon} />
                      <span class={styles.dailyConditionText}>{conditionLabel}</span>
                    </div>

                    <div class={styles.dailyPrecip}>
                      {entry.precipitationProbability !== null && (
                        <span class={styles.precipBadge} title={t('Chance of precipitation')}>
                          <Icon name="droplet" className={styles.precipIcon} />
                          <span>{formatNumber(entry.precipitationProbability, 0, locale)}%</span>
                        </span>
                      )}
                    </div>

                    <div class={styles.dailyTemps}>
                      <span class={styles.dailyLow}>{formatTemp(entry.low)}</span>
                      <div class={styles.rangeTrack} aria-hidden="true">
                        <span
                          class={styles.rangeFill}
                          style={{
                            left: `${Math.min(100 - barWidth, Math.max(0, barLeft)).toFixed(1)}%`,
                            width: `${Math.min(100, barWidth).toFixed(1)}%`,
                          }}
                        />
                      </div>
                      <strong class={styles.dailyHigh}>{formatTemp(entry.temperature)}</strong>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p class={styles.emptyNote}>
              {online ? t('Daily forecast unavailable') : t('Forecast unavailable offline')}
            </p>
          )}
        </section>
      </div>
    </Modal>
  );
}
