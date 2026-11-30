import { useEffect, useRef, useState } from 'preact/hooks';
import { useI18n } from '@everdash/ui/i18n/index';
import { Modal } from '@everdash/ui/ui/Modal/Modal';
import type { Entity } from '../../../../shared/home-assistant/entities';
import { classifySlotTier, mapEnergy, powerKilowatts } from '../../data/readings';
import type { PriceSlot } from '../../data/readings';
import {
  formatEnergyValue,
  formatHourClock,
  formatHourRange,
  formatHourTick,
  formatSignedEnergyValue,
} from '../../data/format';
import styles from './EnergyModal.module.css';

interface EnergyModalProps {
  title: string;
  eyebrow?: string;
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
  online: boolean;
  now: number;
  timeZone?: string;
  onClose: () => void;
}

type ModalMode = 'buy' | 'sell';
type ModalDay = 'today' | 'tomorrow';

const BAR_SLOT_WIDTH = 26;
const PLOT_HEIGHT_PX = 120;
const PLOT_TOP_PAD_PX = 42;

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

function niceScale(slots: readonly PriceSlot[]): {
  floor: number;
  ceil: number;
  ticks: number[];
} {
  const prices = slots.map((slot) => slot.price);
  const rawMin = prices.length ? Math.min(0, ...prices) : 0;
  const rawMax = prices.length ? Math.max(0.2, ...prices) : 1;
  const span = rawMax - rawMin || 1;
  const roughStep = span / 5;
  const stepOptions = [0.05, 0.1, 0.2, 0.25, 0.4, 0.5, 1, 2, 5];
  let step = stepOptions[stepOptions.length - 1]!;

  for (const candidate of stepOptions) {
    if (candidate >= roughStep) {
      step = candidate;
      break;
    }
  }

  const floor = rawMin < 0 ? Math.floor(rawMin / step) * step : 0;
  const ceil = Math.max(step, Math.ceil(rawMax / step) * step);
  const ticks: number[] = [];

  for (let value = ceil; value >= floor - 1e-8; value -= step) {
    ticks.push(Math.round(value * 1000) / 1000);
  }

  return { ceil, floor, ticks };
}

function formatAxisTick(value: number, locale: string): string {
  return value.toLocaleString(locale, {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  });
}

export function EnergyModal({
  title,
  eyebrow,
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
  now,
  timeZone,
  onClose,
}: EnergyModalProps) {
  const { t, locale } = useI18n();
  const [mode, setMode] = useState<ModalMode>('buy');
  const [day, setDay] = useState<ModalDay>('today');
  const [selectedTime, setSelectedTime] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const reading = mapEnergy(buyEntity, sellEntity, nextEntity, now, scheduleEntity, timeZone, {
    dailyBalanceEntity,
    monthlyAvgEntity,
    monthlyBalanceEntity,
    sellScheduleEntity,
  });
  const usage = powerKilowatts(usageEntity);
  const showUsage = hasUsageConfig || usageEntity !== undefined;
  const hasSell = sellEntity !== undefined || reading.sellSlots.length > 0;
  const activeMode: ModalMode = mode === 'sell' && hasSell ? 'sell' : 'buy';

  const buyToday = reading.todaySlots.length > 0 ? reading.todaySlots : reading.slots;
  const buyTomorrow = reading.tomorrowSlots;
  const sellToday = reading.sellTodaySlots.length > 0 ? reading.sellTodaySlots : reading.sellSlots;
  const sellTomorrow = reading.sellTomorrowSlots;

  const hasTomorrow = activeMode === 'buy' ? buyTomorrow.length > 0 : sellTomorrow.length > 0;
  const activeDay: ModalDay = day === 'tomorrow' && hasTomorrow ? 'tomorrow' : 'today';
  const activeSlots =
    activeMode === 'buy'
      ? activeDay === 'tomorrow'
        ? buyTomorrow
        : buyToday
      : activeDay === 'tomorrow'
        ? sellTomorrow
        : sellToday;

  const currentSlot =
    activeDay === 'today'
      ? (activeSlots.find((slot) => slot.time <= now && slot.end > now) ?? null)
      : null;

  const selectedSlot =
    activeSlots.find((slot) => slot.time === selectedTime) ?? currentSlot ?? activeSlots[0] ?? null;

  const focusSlot = currentSlot ?? activeSlots[0] ?? null;
  const focusIndex = focusSlot ? activeSlots.findIndex((slot) => slot.time === focusSlot.time) : -1;

  // Center the current/selected bar in the horizontal scroll window on open or tab switch.
  useEffect(() => {
    const scroller = scrollRef.current;

    if (!scroller || focusIndex === -1) {
      return;
    }

    const targetCenter = focusIndex * BAR_SLOT_WIDTH + BAR_SLOT_WIDTH / 2;
    const scrollLeft = Math.max(0, targetCenter - scroller.clientWidth / 2);
    scroller.scrollLeft = scrollLeft;
  }, [activeMode, activeDay, focusIndex]);

  const activePrices = activeSlots.map((slot) => slot.price);
  const dayMin = activePrices.length ? Math.min(...activePrices) : null;
  const dayMax = activePrices.length ? Math.max(...activePrices) : null;
  const dayAvg = activePrices.length
    ? activePrices.reduce((sum, value) => sum + value, 0) / activePrices.length
    : null;
  const tierRange =
    dayMin !== null && dayMax !== null ? { maximum: dayMax, minimum: dayMin } : null;

  const bestSlot =
    activeSlots.length > 0
      ? activeSlots.reduce<PriceSlot>((best, slot) => {
          if (activeMode === 'sell') {
            return slot.price > best.price ? slot : best;
          }

          return slot.price < best.price ? slot : best;
        }, activeSlots[0]!)
      : null;

  const heroValue =
    activeDay === 'tomorrow'
      ? (selectedSlot?.price ?? dayAvg)
      : activeMode === 'buy'
        ? reading.buy
        : reading.sell;

  const heroTier =
    !online || heroValue === null
      ? 'unknown'
      : activeMode === 'buy' && activeDay === 'today'
        ? reading.status
        : selectedSlot
          ? classifySlotTier(
              selectedSlot,
              tierRange,
              activeMode,
              activeMode === 'buy' ? reading.bestBuyTimes : undefined,
            )
          : 'standard';

  const heroTierLabel = {
    cheap:
      activeMode === 'sell'
        ? t('High sell price')
        : reading.atDailyLow && activeDay === 'today'
          ? t('Lowest today')
          : t('Low price'),
    expensive: activeMode === 'sell' ? t('Low sell price') : t('High price'),
    standard: t('Standard price'),
    unknown: t('Current price'),
  }[heroTier];

  const unitPerKwh = reading.currency ? `${reading.currency}/kWh` : '';
  const scale = niceScale(activeSlots);
  const scaleSpan = scale.ceil - scale.floor || 1;
  const canvasWidth = Math.max(activeSlots.length * BAR_SLOT_WIDTH, 240);

  const selectedIndex = selectedSlot
    ? activeSlots.findIndex((slot) => slot.time === selectedSlot.time)
    : -1;
  const selectedHeightPx =
    selectedSlot !== null
      ? Math.max(8, Math.round(((selectedSlot.price - scale.floor) / scaleSpan) * PLOT_HEIGHT_PX))
      : 0;
  const calloutRawLeft = selectedIndex * BAR_SLOT_WIDTH + BAR_SLOT_WIDTH / 2;
  const calloutLeftPx = Math.max(58, Math.min(canvasWidth - 58, calloutRawLeft));
  const barTopPx = PLOT_TOP_PAD_PX + (PLOT_HEIGHT_PX - selectedHeightPx);
  const calloutTopPx = Math.max(0, Math.min(PLOT_TOP_PAD_PX + PLOT_HEIGHT_PX - 46, barTopPx - 44));

  const usageLabel = online && usage !== null && usage < 0 ? t('Grid export') : t('Current usage');
  const usageText =
    online && usage !== null ? `${formatEnergyValue(Math.abs(usage), locale)} kW` : '—';

  const showModeToggle = hasSell;
  const showDayToggle = buyTomorrow.length > 0 || sellTomorrow.length > 0;

  return (
    <Modal
      title={title}
      eyebrow={eyebrow}
      closeLabel={t('Close energy details')}
      className={styles.sheet}
      onClose={onClose}
    >
      <div class={styles.body} data-price-status={heroTier} data-testid="energy-modal">
        {(showModeToggle || showDayToggle) && (
          <div class={styles.controlsRow}>
            {showModeToggle && (
              <div class={styles.segment}>
                <button
                  type="button"
                  class={`${styles.segBtn} ${activeMode === 'buy' ? styles.segBtnActive : ''}`}
                  aria-pressed={activeMode === 'buy'}
                  onClick={() => {
                    setMode('buy');
                    setSelectedTime(null);
                  }}
                >
                  {t('Buy price')}
                </button>
                <button
                  type="button"
                  class={`${styles.segBtn} ${activeMode === 'sell' ? styles.segBtnActive : ''}`}
                  aria-pressed={activeMode === 'sell'}
                  onClick={() => {
                    setMode('sell');
                    setSelectedTime(null);
                  }}
                >
                  {t('Sell price')}
                </button>
              </div>
            )}

            {showDayToggle && (
              <div class={styles.segment}>
                <button
                  type="button"
                  class={`${styles.segBtn} ${activeDay === 'today' ? styles.segBtnActive : ''}`}
                  aria-pressed={activeDay === 'today'}
                  onClick={() => {
                    setDay('today');
                    setSelectedTime(null);
                  }}
                >
                  {t('Today')}
                </button>
                <button
                  type="button"
                  class={`${styles.segBtn} ${activeDay === 'tomorrow' ? styles.segBtnActive : ''}`}
                  aria-pressed={activeDay === 'tomorrow'}
                  disabled={!hasTomorrow}
                  onClick={() => {
                    setDay('tomorrow');
                    setSelectedTime(null);
                  }}
                >
                  {t('Tomorrow')}
                </button>
              </div>
            )}
          </div>
        )}

        <div class={styles.hero}>
          <div class={styles.heroPriceBlock}>
            <div class={styles.heroPriceLine}>
              <strong class={styles.heroPrice}>
                {online ? formatEnergyValue(heroValue, locale) : '—'}
              </strong>
              {unitPerKwh && <span class={styles.heroUnit}>{unitPerKwh}</span>}
            </div>
            <span class={styles.heroSub}>
              {activeDay === 'today' && currentSlot
                ? `${activeMode === 'buy' ? t('Current price') : t('Selling')} · ${formatHourRange(
                    currentSlot.time,
                    currentSlot.end,
                    locale,
                    timeZone,
                  )}`
                : activeDay === 'tomorrow'
                  ? t('Tomorrow')
                  : activeMode === 'buy'
                    ? t('Current price')
                    : t('Selling')}
            </span>
          </div>
          <span class={styles.pill}>
            <span class={styles.dot} aria-hidden="true" />
            {heroTierLabel}
          </span>
        </div>

        <div class={styles.chartCard} data-testid="energy-chart">
          <div class={styles.chartTopRow}>
            <span class={styles.chartHint}>{t('Published prices')}</span>
            {unitPerKwh && <span class={styles.chartUnit}>{unitPerKwh}</span>}
          </div>

          {online && activeSlots.length > 0 ? (
            <>
              <div class={styles.chartFrame}>
                <div class={styles.chartScroll} ref={scrollRef}>
                  <div class={styles.chartCanvas} style={{ width: `${canvasWidth}px` }}>
                    <div class={styles.gridLines} aria-hidden="true">
                      {scale.ticks.map((tick) => (
                        <div key={tick} class={styles.gridLine} />
                      ))}
                    </div>

                    {selectedSlot && (
                      <div
                        class={styles.callout}
                        data-testid="energy-selected-price"
                        aria-live="polite"
                        aria-atomic="true"
                        style={{
                          left: `${calloutLeftPx}px`,
                          top: `${calloutTopPx}px`,
                        }}
                      >
                        <span class={styles.calloutTime}>
                          {formatHourRange(selectedSlot.time, selectedSlot.end, locale, timeZone)}
                        </span>
                        <span class={styles.calloutPrice}>
                          {formatEnergyValue(selectedSlot.price, locale)}
                          {unitPerKwh ? ` ${unitPerKwh}` : ''}
                        </span>
                      </div>
                    )}

                    <div class={styles.barsRow} data-testid="energy-chart-axis">
                      {activeSlots.map((slot) => {
                        const tier = classifySlotTier(
                          slot,
                          tierRange,
                          activeMode,
                          activeMode === 'buy' ? reading.bestBuyTimes : undefined,
                        );
                        const isSelected = selectedSlot?.time === slot.time;
                        const isCurrent = slot.time <= now && slot.end > now;
                        const heightPx = Math.max(
                          6,
                          Math.round(((slot.price - scale.floor) / scaleSpan) * PLOT_HEIGHT_PX),
                        );
                        const fillTierClass =
                          tier === 'cheap'
                            ? styles.barCheap
                            : tier === 'expensive'
                              ? styles.barHigh
                              : styles.barStd;

                        return (
                          <button
                            type="button"
                            key={slot.time}
                            class={`${styles.barBtn} ${isSelected ? styles.barBtnSelected : ''}`}
                            data-testid="energy-price-bar"
                            data-time={slot.time}
                            data-price={slot.price}
                            data-current={isCurrent}
                            data-lowest={reading.cheapest?.time === slot.time}
                            aria-label={t('{time}: {price} {currency}/kWh', {
                              currency: reading.currency || '',
                              price: formatEnergyValue(slot.price, locale),
                              time: formatHourRange(slot.time, slot.end, locale, timeZone),
                            })}
                            aria-pressed={isSelected}
                            onClick={() => setSelectedTime(slot.time)}
                          >
                            {isCurrent && <span class={styles.nowDot} aria-hidden="true" />}
                            <span
                              class={`${styles.barFill} ${fillTierClass}`}
                              style={{ height: `${heightPx}px` }}
                            />
                            <span class={styles.barTick}>
                              {formatHourTick(slot.time, timeZone)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div class={styles.yAxis} aria-hidden="true">
                  {scale.ticks.map((tick) => (
                    <span key={tick}>{formatAxisTick(tick, locale)}</span>
                  ))}
                </div>
              </div>

              <div class={styles.legend}>
                <div class={styles.legendGroup}>
                  <span class={styles.legendItem}>
                    <span class={`${styles.legendSwatch} ${styles.barCheap}`} />
                    {t('Low')}
                  </span>
                  <span class={styles.legendItem}>
                    <span class={`${styles.legendSwatch} ${styles.barStd}`} />
                    {t('Standard')}
                  </span>
                  <span class={styles.legendItem}>
                    <span class={`${styles.legendSwatch} ${styles.barHigh}`} />
                    {t('High')}
                  </span>
                </div>
                <span class={styles.legendRange}>
                  {formatHourClock(activeSlots[0]!.time, locale, timeZone)} –{' '}
                  {formatHourClock(activeSlots[activeSlots.length - 1]!.end, locale, timeZone)}
                </span>
              </div>
            </>
          ) : (
            <p class={styles.empty}>
              {online
                ? t('A price chart appears when your sensor publishes a timestamped schedule.')
                : t('Offline · prices unavailable')}
            </p>
          )}
        </div>

        {showUsage && (
          <div class={styles.powerCard}>
            <div class={styles.powerText}>
              <span class={styles.powerLabel}>{usageLabel}</span>
              <strong class={styles.powerValue}>{usageText}</strong>
            </div>
            <span class={styles.powerDisc} aria-hidden="true">
              <BoltGlyph className={styles.powerIcon} />
            </span>
          </div>
        )}

        <div class={styles.statsGrid}>
          {online && bestSlot && (
            <div class={styles.statCard}>
              <span class={styles.statLabel}>
                {activeMode === 'sell' ? t('Best sell hour') : t('Best hour')}
              </span>
              <strong class={`${styles.statValue} ${styles.statAccent}`}>
                {formatEnergyValue(bestSlot.price, locale)}
                {reading.currency ? ` ${reading.currency}` : ''}
              </strong>
              <span class={styles.statSub}>
                {formatHourRange(bestSlot.time, bestSlot.end, locale, timeZone)}
              </span>
            </div>
          )}

          {online && dayAvg !== null && dayMax !== null && (
            <div class={styles.statCard}>
              <span class={styles.statLabel}>{t('Avg / Peak')}</span>
              <strong class={styles.statValue}>
                {formatEnergyValue(dayAvg, locale)} / {formatEnergyValue(dayMax, locale)}
              </strong>
              <span class={styles.statSub}>
                {reading.monthlyAvg !== null
                  ? `${t('Monthly avg')} ${formatEnergyValue(reading.monthlyAvg, locale)}`
                  : `${t('Next hour')} ${formatEnergyValue(reading.next, locale)}`}
              </span>
            </div>
          )}

          {online && (reading.dailyBalance !== null || reading.monthlyBalance !== null) ? (
            <div class={styles.statCard}>
              <span class={styles.statLabel}>{t('Balance')}</span>
              <strong class={styles.statValue}>
                {reading.dailyBalance !== null
                  ? `${formatSignedEnergyValue(reading.dailyBalance.value, locale)}${reading.dailyBalance.currency ? ` ${reading.dailyBalance.currency}` : ''}`
                  : `${formatSignedEnergyValue(reading.monthlyBalance!.value, locale)}${reading.monthlyBalance!.currency ? ` ${reading.monthlyBalance!.currency}` : ''}`}
              </strong>
              <span class={styles.statSub}>
                {reading.dailyBalance !== null && reading.monthlyBalance !== null
                  ? `${t('Month')} ${formatSignedEnergyValue(reading.monthlyBalance.value, locale)}${reading.monthlyBalance.currency ? ` ${reading.monthlyBalance.currency}` : ''}`
                  : reading.dailyBalance !== null
                    ? t('Today')
                    : t('Month')}
              </span>
            </div>
          ) : online && (reading.next !== null || reading.sell !== null) ? (
            <div class={styles.statCard}>
              <span class={styles.statLabel}>
                {reading.sell !== null ? t('Selling') : t('Next hour')}
              </span>
              <strong class={styles.statValue}>
                {formatEnergyValue(reading.sell !== null ? reading.sell : reading.next, locale)}
                {reading.currency ? ` ${reading.currency}` : ''}
              </strong>
              <span class={styles.statSub}>
                {reading.sell !== null && reading.next !== null
                  ? `${t('Next hour')} ${formatEnergyValue(reading.next, locale)}`
                  : unitPerKwh}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
