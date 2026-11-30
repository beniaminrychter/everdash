import { useRef } from 'preact/hooks';
import type { CardRows } from '@everdash/contracts/config/cardRows';
import { defaultCardRows } from '@everdash/contracts/config/cardRows';
import type { CardSize } from '@everdash/contracts/config/cardSize';
import { useI18n } from '@everdash/ui/i18n/index';
import type { Entity } from '../../../../shared/home-assistant/entities';
import { classifySlotTier, mapEnergy, powerKilowatts, selectCardSlots } from '../../data/readings';
import type { PriceSlot } from '../../data/readings';
import {
  formatEnergyValue,
  formatHourClock,
  formatHourTick,
  formatSignedEnergyValue,
} from '../../data/format';
import styles from './EnergyCard.module.css';

interface Props {
  buyEntity: Entity | undefined;
  sellEntity: Entity | undefined;
  nextEntity: Entity | undefined;
  scheduleEntity: Entity | undefined;
  sellScheduleEntity?: Entity;
  usageEntity: Entity | undefined;
  monthlyAvgEntity?: Entity;
  dailyBalanceEntity?: Entity;
  monthlyBalanceEntity?: Entity;
  hasUsageConfig?: boolean;
  title?: string;
  titleId?: string;
  online: boolean;
  /** True until the first dashboard readings have arrived. */
  loading?: boolean;
  now: number;
  timeZone?: string;
  size?: CardSize;
  rows?: CardRows;
  onOpen?: () => void;
}

function BoltGlyph({ className }: { className?: string }) {
  return (
    <svg
      class={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.1"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" />
    </svg>
  );
}

function axisTicks(
  bars: readonly PriceSlot[],
  count: number,
  locale: string,
  timeZone?: string,
  compactNumbers = false,
): string[] {
  if (bars.length === 0) {
    return [];
  }

  if (bars.length === 1) {
    const only = bars[0]!;

    return [
      compactNumbers
        ? formatHourTick(only.time, timeZone)
        : formatHourClock(only.time, locale, timeZone),
    ];
  }

  const ticks: string[] = [];
  const steps = Math.min(count, bars.length);

  for (let index = 0; index < steps; index += 1) {
    const slotIndex = steps === 1 ? 0 : Math.round((index * (bars.length - 1)) / (steps - 1));
    const slot = bars[slotIndex]!;
    ticks.push(
      compactNumbers
        ? formatHourTick(slot.time, timeZone)
        : formatHourClock(slot.time, locale, timeZone),
    );
  }

  return ticks;
}

function barHeightPct(priceValue: number, floor: number, ceil: number): number {
  const span = ceil - floor;

  if (span <= 1e-8) {
    return 56;
  }

  return Math.max(14, Math.min(100, Math.round(((priceValue - floor) / span) * 100)));
}

export function EnergyCard({
  buyEntity,
  sellEntity,
  nextEntity,
  scheduleEntity,
  sellScheduleEntity,
  usageEntity,
  monthlyAvgEntity,
  dailyBalanceEntity,
  monthlyBalanceEntity,
  hasUsageConfig = false,
  online,
  loading = false,
  now,
  timeZone,
  size = 'half',
  rows = defaultCardRows,
  title,
  titleId = 'energy-title',
  onOpen,
}: Props) {
  const { t, locale } = useI18n();
  const dragOrigin = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const reading = mapEnergy(buyEntity, sellEntity, nextEntity, now, scheduleEntity, timeZone, {
    dailyBalanceEntity,
    monthlyAvgEntity,
    monthlyBalanceEntity,
    sellScheduleEntity,
  });
  const usage = powerKilowatts(usageEntity);
  const showUsage = hasUsageConfig || usageEntity !== undefined;
  const displayTitle = title || t('Energy');
  const tone = online && reading.buy !== null ? reading.status : 'unknown';

  const statusLabel = {
    cheap:
      reading.todayMinimum === null
        ? t('Low price')
        : reading.atDailyLow
          ? t('Lowest today')
          : t('Near today’s low'),
    expensive: t('High price'),
    standard: t('Standard price'),
    unknown: t('Current price'),
  }[tone];

  const shortStatusLabel = {
    cheap: t('Low'),
    expensive: t('High'),
    standard: t('Standard'),
    unknown: '—',
  }[tone];

  const unitPerKwh = reading.currency ? `${reading.currency}/kWh` : '';
  const priceText = online ? formatEnergyValue(reading.buy, locale) : '—';
  const nextText = online ? formatEnergyValue(reading.next, locale) : '—';
  const sellText = online ? formatEnergyValue(reading.sell, locale) : '—';
  const usageValueText =
    online && usage !== null ? `${formatEnergyValue(Math.abs(usage), locale)} kW` : '—';
  const usageLabel = online && usage !== null && usage < 0 ? t('Grid export') : t('Current usage');

  const unavailableNote = !online
    ? t('Offline · prices unavailable')
    : reading.buy === null
      ? loading
        ? t('Loading prices…')
        : t('Pstryk price unavailable. Connect a price sensor in Home Assistant.')
      : '';

  const tierRange =
    reading.todayMinimum !== null && reading.todayMaximum !== null
      ? { maximum: reading.todayMaximum, minimum: reading.todayMinimum }
      : reading.minimum !== null && reading.maximum !== null
        ? { maximum: reading.maximum, minimum: reading.minimum }
        : null;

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

    if (touch) {
      dragOrigin.current = { moved: false, x: touch.clientX, y: touch.clientY };
    }
  };

  const handleTouchMove = (event: TouchEvent) => {
    if (!dragOrigin.current || event.touches.length === 0) {
      return;
    }

    const touch = event.touches[0];

    if (
      touch &&
      (Math.abs(touch.clientX - dragOrigin.current.x) > 10 ||
        Math.abs(touch.clientY - dragOrigin.current.y) > 10)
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

  const renderMiniBars = (
    maxBars: number,
    variant: 'default' | 'sm' | 'wide' | 'spark',
    tickCount: number,
    compactTicks = false,
  ) => {
    if (!online) {
      return null;
    }

    const bars = selectCardSlots(reading.todaySlots, reading.slots, now, maxBars);

    if (bars.length === 0) {
      return null;
    }

    const values = bars.map((slot) => slot.price);
    const floor = Math.min(0, ...values);
    const ceil = Math.max(0.01, ...values);
    const ticks = tickCount > 0 ? axisTicks(bars, tickCount, locale, timeZone, compactTicks) : [];
    const barClass =
      variant === 'sm'
        ? styles.miniBarsSm
        : variant === 'wide'
          ? styles.miniBarsWide
          : variant === 'spark'
            ? styles.miniBarsSpark
            : styles.miniBars;

    return (
      <div class={variant === 'sm' ? styles.barsWrapSm : styles.barsWrap}>
        <div class={barClass} aria-hidden="true">
          {bars.map((slot) => {
            const tier = classifySlotTier(slot, tierRange, 'buy', reading.bestBuyTimes);
            const isNow = slot.time <= now && slot.end > now;
            const pct = barHeightPct(slot.price, floor, ceil);
            const tierClass =
              tier === 'cheap'
                ? styles.barCheap
                : tier === 'expensive'
                  ? styles.barHigh
                  : styles.barStd;

            return (
              <div key={slot.time} class={styles.barCol}>
                <div
                  class={`${styles.bar} ${tierClass} ${isNow ? styles.barNow : ''}`}
                  style={{ height: `${pct}%` }}
                />
              </div>
            );
          })}
        </div>
        {ticks.length > 0 && (
          <div class={`${styles.barAxis} ${variant === 'sm' ? styles.barAxisTight : ''}`}>
            {ticks.map((tick, index) => (
              <span key={`${tick}-${index}`}>{tick}</span>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderUsageMetric = (inlineLabel = false) => {
    if (!showUsage) {
      return null;
    }

    return (
      <span class={styles.usageMetric}>
        {inlineLabel && <span class={styles.usageKind}>{usageLabel}</span>}
        <strong class={styles.usageVal} data-testid="energy-usage">
          {usageValueText}
        </strong>
      </span>
    );
  };

  const renderBody = () => {
    /* -------------------- 1×1 (quarter, 1 row) -------------------- */
    if (size === 'quarter' && rows === 1) {
      return (
        <>
          <div class={styles.topRow}>
            <h2 id={titleId} class={`${styles.title} ${styles.titleSm}`}>
              {displayTitle}
            </h2>
            <span class={`${styles.dot} ${styles.dotSolo}`} aria-hidden="true" />
          </div>
          <div class={styles.quarterPrice}>
            <strong class={`${styles.num} ${styles.numQuarter}`} data-testid="energy-buy">
              {priceText}
            </strong>
            {reading.currency && (
              <span class={`${styles.unit} ${styles.unitSm}`}>{reading.currency}</span>
            )}
          </div>
          <div class={styles.quarterFoot}>
            {showUsage ? (
              <span class={styles.quarterMeta} data-testid="energy-usage">
                {usageValueText}
              </span>
            ) : (
              <span class={styles.quarterMeta}>
                {t('Next')} {nextText}
              </span>
            )}
            {renderMiniBars(7, 'spark', 0)}
          </div>
        </>
      );
    }

    /* -------------------- 1×2 (quarter, 2 rows) -------------------- */
    if (size === 'quarter' && rows === 2) {
      return (
        <>
          <div class={styles.topRow}>
            <h2 id={titleId} class={`${styles.title} ${styles.titleSm}`}>
              {displayTitle}
            </h2>
            <span class={`${styles.pill} ${styles.pillCompact}`}>
              <span class={styles.dot} aria-hidden="true" />
              {shortStatusLabel}
            </span>
          </div>
          <div class={styles.midBlock}>
            <div class={styles.priceLine}>
              <strong class={`${styles.num} ${styles.numMd}`} data-testid="energy-buy">
                {priceText}
              </strong>
              {unitPerKwh && <span class={styles.unit}>{unitPerKwh}</span>}
            </div>
            {unavailableNote ? (
              <p class={styles.note}>{unavailableNote}</p>
            ) : (
              renderMiniBars(8, 'default', 2, true)
            )}
          </div>
          <div class={styles.footer}>
            {showUsage ? (
              <span class={styles.footerPair}>
                <span>{usageLabel}</span>
                <strong data-testid="energy-usage">{usageValueText}</strong>
              </span>
            ) : (
              <span class={styles.footerPair}>
                <span>{t('Next hour')}</span>
                <strong>{nextText}</strong>
              </span>
            )}
          </div>
        </>
      );
    }

    /* -------------------- 2×1 (half, 1 row) -------------------- */
    if (rows === 1 && size !== 'full') {
      return (
        <div class={styles.rowFlex}>
          <div class={styles.leftCluster}>
            <span class={`${styles.disc} ${styles.discSm}`}>
              <BoltGlyph className={styles.discIcon} />
            </span>
            <div class={styles.infoCol}>
              <div class={styles.titleInline}>
                <h2 id={titleId} class={`${styles.title} ${styles.titleSm}`}>
                  {displayTitle}
                </h2>
                <span class={styles.tierWord}>· {shortStatusLabel}</span>
              </div>
              <div class={styles.priceLine}>
                <strong class={`${styles.num} ${styles.numSm}`} data-testid="energy-buy">
                  {priceText}
                </strong>
                {reading.currency && (
                  <span class={`${styles.unit} ${styles.unitSm}`}>{reading.currency}</span>
                )}
              </div>
              <div class={styles.subLine}>
                <span>
                  {t('Next')} {nextText}
                </span>
                {showUsage && (
                  <span class={styles.subSep}>
                    · <strong data-testid="energy-usage">{usageValueText}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>
          {renderMiniBars(10, 'sm', 3, true)}
        </div>
      );
    }

    /* -------------------- 4×1 (full, 1 row) -------------------- */
    if (rows === 1 && size === 'full') {
      return (
        <div class={styles.rowFlex}>
          <div class={styles.identity4x1}>
            <span class={`${styles.disc} ${styles.discMd}`}>
              <BoltGlyph className={styles.discIcon} />
            </span>
            <div class={styles.identityText}>
              <h2 id={titleId} class={styles.title}>
                {displayTitle}
              </h2>
              <span class={`${styles.pill} ${styles.pillStacked}`}>
                <span class={styles.dot} aria-hidden="true" />
                {statusLabel}
              </span>
            </div>
          </div>

          <div class={styles.zonePrice}>
            <div class={styles.priceLine}>
              <strong class={`${styles.num} ${styles.numMd}`} data-testid="energy-buy">
                {priceText}
              </strong>
              {unitPerKwh && <span class={styles.unit}>{unitPerKwh}</span>}
            </div>
            <div class={styles.subLine}>
              <span>
                {t('Next hour')} {nextText}
              </span>
              {reading.sell !== null && (
                <span class={styles.subSep}>
                  · {t('Selling')} {sellText}
                </span>
              )}
              {showUsage && (
                <span class={styles.subSep}>
                  · {usageLabel} <strong data-testid="energy-usage">{usageValueText}</strong>
                </span>
              )}
            </div>
          </div>

          <div class={styles.zoneBars}>{renderMiniBars(16, 'wide', 4, false)}</div>
        </div>
      );
    }

    /* -------------------- 4×2 (full, 2 rows) -------------------- */
    if (size === 'full') {
      const balanceText =
        online && reading.dailyBalance !== null
          ? `${formatSignedEnergyValue(reading.dailyBalance.value, locale)}${reading.dailyBalance.currency ? ` ${reading.dailyBalance.currency}` : ''}`
          : null;

      return (
        <>
          <div class={styles.topRow}>
            <div class={styles.topLeft}>
              <h2 id={titleId} class={`${styles.title} ${styles.titleLarge}`}>
                {displayTitle}
              </h2>
              <span class={`${styles.pill} ${styles.pillSpaced}`}>
                <span class={styles.dot} aria-hidden="true" />
                {statusLabel}
              </span>
            </div>
            <div class={styles.topRightMeta}>
              {renderUsageMetric(true)}
              {balanceText && (
                <span class={styles.balanceMeta}>
                  {t('Balance')} <strong>{balanceText}</strong>
                </span>
              )}
            </div>
          </div>

          <div class={styles.body4x2}>
            <div class={styles.hero4x2}>
              <span class={styles.eyebrow}>{t('Current price')}</span>
              <div class={styles.priceLine}>
                <strong class={`${styles.num} ${styles.numXl}`} data-testid="energy-buy">
                  {priceText}
                </strong>
                {unitPerKwh && <span class={styles.unit}>{unitPerKwh}</span>}
              </div>
              <div class={styles.heroMetaRow}>
                <span>
                  {t('Next hour')} <b>{nextText}</b>
                </span>
                {reading.sell !== null && (
                  <span class={styles.metaSep}>
                    · {t('Selling')} <b>{sellText}</b>
                  </span>
                )}
              </div>
              {unavailableNote && <p class={styles.note}>{unavailableNote}</p>}
            </div>

            <div class={styles.chart4x2}>{renderMiniBars(20, 'wide', 5, false)}</div>
          </div>

          <div class={styles.footer}>
            {online && reading.todayMinimum !== null && reading.todayMaximum !== null ? (
              <span>
                {t('Today')}{' '}
                <strong>
                  {formatEnergyValue(reading.todayMinimum, locale)} –{' '}
                  {formatEnergyValue(reading.todayMaximum, locale)}
                </strong>
              </span>
            ) : (
              <span>{t('Current price')}</span>
            )}
            {online && reading.cheapest && (
              <span class={styles.footerMid}>
                {t('Cheapest')}{' '}
                <strong>
                  {formatHourClock(reading.cheapest.time, locale, timeZone)} ·{' '}
                  {formatEnergyValue(reading.cheapest.price, locale)}
                </strong>
              </span>
            )}
            {online && reading.monthlyAvg !== null && (
              <span>
                {t('Monthly avg')} <strong>{formatEnergyValue(reading.monthlyAvg, locale)}</strong>
              </span>
            )}
          </div>
        </>
      );
    }

    /* -------------------- 2×2 (half, 2 rows — default) -------------------- */
    return (
      <>
        <div class={styles.topRow}>
          <h2 id={titleId} class={styles.title}>
            {displayTitle}
          </h2>
          <span class={styles.pill}>
            <span class={styles.dot} aria-hidden="true" />
            {statusLabel}
          </span>
        </div>

        <div class={styles.midBlock}>
          <div class={styles.heroRow2x2}>
            <div class={styles.priceLine}>
              <strong class={`${styles.num} ${styles.numLg}`} data-testid="energy-buy">
                {priceText}
              </strong>
              {unitPerKwh && <span class={styles.unit}>{unitPerKwh}</span>}
            </div>
            <span class={styles.nextInline}>
              <span>{t('Next hour')}</span> <strong>{nextText}</strong>
            </span>
          </div>

          {unavailableNote ? (
            <p class={styles.note}>{unavailableNote}</p>
          ) : (
            renderMiniBars(15, 'default', 4, false)
          )}
        </div>

        <div class={styles.footer}>
          {online && reading.todayMinimum !== null && reading.todayMaximum !== null ? (
            <span>
              {t('Low')} <strong>{formatEnergyValue(reading.todayMinimum, locale)}</strong> ·{' '}
              {t('High')} <strong>{formatEnergyValue(reading.todayMaximum, locale)}</strong>
            </span>
          ) : (
            <span>
              {t('Selling')} <strong>{sellText}</strong>
            </span>
          )}
          {showUsage ? (
            <span class={styles.footerRight}>
              <span class={styles.usageLabelSr}>{usageLabel}</span>
              <strong data-testid="energy-usage">{usageValueText}</strong>
            </span>
          ) : reading.sell !== null &&
            online &&
            reading.todayMinimum !== null &&
            reading.todayMaximum !== null ? (
            <span class={styles.footerRight}>
              {t('Selling')} <strong>{sellText}</strong>
            </span>
          ) : null}
        </div>
      </>
    );
  };

  const sizeClass =
    size === 'quarter'
      ? rows === 1
        ? styles.quarterOneRow
        : styles.twoRows
      : rows === 1
        ? styles.oneRow
        : styles.twoRows;

  return (
    // Card-wide tap opens the Pstryk price modal; an explicit keyboard-focusable button is provided below.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <section
      class={`${styles.card} ${sizeClass} ${onOpen ? styles.interactive : ''}`}
      aria-labelledby={titleId}
      data-price-status={tone}
      data-testid="energy-card"
      onClick={onOpen ? handleCardClick : undefined}
      onMouseDown={onOpen ? handleMouseDown : undefined}
      onTouchStart={onOpen ? handleTouchStart : undefined}
      onTouchMove={onOpen ? handleTouchMove : undefined}
    >
      {onOpen && (
        <button
          type="button"
          class={styles.openTrigger}
          aria-label={t('Show price chart')}
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
        />
      )}
      {renderBody()}
    </section>
  );
}
