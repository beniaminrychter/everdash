import { useEffect, useRef, useState } from 'preact/hooks';
import type { CardRows } from '@everdash/contracts/config/cardRows';
import { defaultCardRows } from '@everdash/contracts/config/cardRows';
import type { CardSize } from '@everdash/contracts/config/cardSize';
import type { NapperCommand } from '@everdash/contracts/home-assistant/contracts';
import { useI18n } from '@everdash/ui/i18n/index';
import type { Entity } from '../../../../shared/home-assistant/entities';
import { formatClockTime, formatCountdown, formatDuration } from '../../data/format';
import {
  applyOptimisticAction,
  buildNapperCommand,
  expectedPhaseForAction,
  mapNapper,
  primaryAwakeAction,
} from '../../data/model';
import type { NapperAction, NapperPhase, OptimisticNapperState } from '../../data/model';
import {
  CloudGlyph,
  CloudNapGlyph,
  MoonGlyph,
  MoonSimpleGlyph,
  StopGlyph,
  SunGlyph,
  SunriseGlyph,
} from './NapperIcons';
import styles from './NapperCard.module.css';

interface Props {
  title: string;
  titleId: string;
  sleepingEntity?: Entity;
  currentNapEntity?: Entity;
  nextNapEntity?: Entity;
  nextBedtimeEntity?: Entity;
  lastBedtimeEntity?: Entity;
  lastWakeUpEntity?: Entity;
  expectedDurationEntity?: Entity;
  expectedEndTimeEntity?: Entity;
  online: boolean;
  ready?: boolean;
  disabled?: boolean;
  now: number;
  timeZone?: string;
  size?: CardSize;
  rows?: CardRows;
  onAction?: (command: NapperCommand) => Promise<void>;
  onOpen?: () => void;
}

const optimisticGraceMs = 45_000;

function phaseGlyph(phase: NapperPhase) {
  if (phase === 'nap') {
    return <CloudNapGlyph className={styles.discIcon} />;
  }

  if (phase === 'night') {
    return <MoonGlyph className={styles.discIcon} />;
  }

  return <SunGlyph className={styles.discIcon} />;
}

export function NapperCard({
  title,
  titleId,
  sleepingEntity,
  currentNapEntity,
  nextNapEntity,
  nextBedtimeEntity,
  lastBedtimeEntity,
  lastWakeUpEntity,
  expectedDurationEntity,
  expectedEndTimeEntity,
  online,
  ready = true,
  disabled = false,
  now,
  timeZone,
  size = 'half',
  rows = defaultCardRows,
  onAction,
  onOpen,
}: Props) {
  const { t, locale } = useI18n();
  const [busyAction, setBusyAction] = useState<NapperAction | null>(null);
  const [optimistic, setOptimistic] = useState<OptimisticNapperState | null>(null);
  const mounted = useRef(true);
  const graceTimer = useRef<ReturnType<typeof setTimeout>>();
  const dragOrigin = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  useEffect(
    () => () => {
      mounted.current = false;
      clearTimeout(graceTimer.current);
    },
    [],
  );

  const liveReading = mapNapper(
    {
      sleeping: sleepingEntity,
      currentNap: currentNapEntity,
      nextNap: nextNapEntity,
      nextBedtime: nextBedtimeEntity,
      lastBedtime: lastBedtimeEntity,
      lastWakeUp: lastWakeUpEntity,
      expectedDuration: expectedDurationEntity,
      expectedEndTime: expectedEndTimeEntity,
    },
    now,
    { ready, timeZone },
  );

  // Drop optimistic override as soon as Home Assistant confirms the target phase.
  useEffect(() => {
    if (optimistic && liveReading.phase === expectedPhaseForAction(optimistic.action)) {
      clearTimeout(graceTimer.current);
      setOptimistic(null);
    }
  }, [liveReading.phase, optimistic]);

  const reading = applyOptimisticAction(liveReading, optimistic, now);
  const effectiveFull = size === 'full';
  const phase = reading.phase;
  const interactive =
    online && !disabled && Boolean(onAction) && phase !== 'loading' && phase !== 'unavailable';

  const trigger = (action: NapperAction) => {
    if (!interactive || !onAction || busyAction !== null) {
      return;
    }

    const command = buildNapperCommand(action, reading);
    setBusyAction(action);
    onAction(command)
      .then(() => {
        if (!mounted.current) {
          return;
        }

        const nextOptimistic = { action, at: Date.now() };
        setOptimistic(nextOptimistic);
        clearTimeout(graceTimer.current);
        graceTimer.current = setTimeout(() => {
          if (mounted.current) {
            setOptimistic(null);
          }
        }, optimisticGraceMs);
      })
      .catch(() => {
        // Parent notifies the user with a toast; keep current live state.
      })
      .finally(() => {
        if (mounted.current) {
          setBusyAction(null);
        }
      });
  };

  const fmtTime = (ms: number) => formatClockTime(ms, locale, timeZone);

  const phaseLabel =
    phase === 'awake'
      ? t('Awake')
      : phase === 'nap'
        ? t('Napping')
        : phase === 'night'
          ? t('Night sleep')
          : phase === 'loading'
            ? t('Loading…')
            : t('Unavailable');

  // Keep every label unique to its role: the status pill already states the current phase, so
  // sleeping states omit redundant eyebrows and night sleep omits morning wake-up noise.
  let eyebrow = '';
  let primaryValue = '—';
  let subLine = '';
  let subCompact = '';
  let footerLine = '';
  let badgeRight = '';

  if (phase === 'awake') {
    const isBedtimeNext = reading.nextSleepKind === 'bedtime';
    eyebrow = isBedtimeNext ? t('Next bedtime') : t('Next nap');

    if (reading.nextSleepAt !== undefined) {
      primaryValue = fmtTime(reading.nextSleepAt);
      const countdown =
        reading.nextSleepInMinutes !== undefined
          ? formatCountdown(reading.nextSleepInMinutes, t)
          : '';
      const durPart =
        !isBedtimeNext && reading.expectedDurationMinutes !== undefined
          ? `~${formatDuration(reading.expectedDurationMinutes)}`
          : '';
      subLine = [countdown, durPart].filter(Boolean).join(' · ');
      subCompact = isBedtimeNext
        ? countdown
          ? t('Bedtime {countdown}', { countdown })
          : t('Next bedtime')
        : countdown
          ? t('Next nap {countdown}', { countdown })
          : t('Next nap');
    } else {
      eyebrow = '';
      primaryValue = t('No schedule');
      subLine = t('No upcoming sleep scheduled');
      subCompact = t('No schedule');
    }

    if (reading.nextBedtimeAt !== undefined && reading.nextSleepKind !== 'bedtime') {
      footerLine = t('Bedtime {time}', { time: fmtTime(reading.nextBedtimeAt) });
    }

    if (reading.nextNapNumber !== undefined && !isBedtimeNext) {
      badgeRight = t('Nap {number}', { number: reading.nextNapNumber });
    }
  } else if (phase === 'nap') {
    primaryValue =
      reading.elapsedMinutes !== undefined ? formatDuration(reading.elapsedMinutes) : '0m';
    const sinceText =
      reading.startedAt !== undefined
        ? t('Since {time}', { time: fmtTime(reading.startedAt) })
        : '';
    const endText =
      reading.expectedEndAt !== undefined
        ? t('Ends ~{time}', { time: fmtTime(reading.expectedEndAt) })
        : '';
    subLine = [sinceText, endText].filter(Boolean).join(' · ');
    subCompact = endText || sinceText;

    if (reading.nextNapNumber !== undefined) {
      badgeRight = t('Nap {number}', { number: reading.nextNapNumber });
    }
  } else if (phase === 'night') {
    primaryValue =
      reading.elapsedMinutes !== undefined ? formatDuration(reading.elapsedMinutes) : '0m';
    subLine =
      reading.startedAt !== undefined
        ? t('Since {time}', { time: fmtTime(reading.startedAt) })
        : '';
    subCompact = subLine;
  } else if (phase === 'loading') {
    primaryValue = '…';
    subLine = t('Connecting to Home Assistant…');
    subCompact = t('Loading…');
  } else {
    primaryValue = t('Unavailable');
    subLine = online ? t('Entity not found') : t('Offline');
    subCompact = subLine;
  }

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

    if (event.target instanceof Element && event.target.closest('button')) {
      dragOrigin.current = null;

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

  const cardClass = `${styles.card} ${rows === 1 ? styles.oneRow : styles.twoRows} ${rows === 1 && effectiveFull ? styles.fullBanner : ''} ${onOpen ? styles.interactive : ''}`;
  const isBusy = busyAction !== null;

  const renderStartButtons = (compact: boolean, wide: boolean) => (
    <>
      <button
        type="button"
        class={`${styles.button} ${styles.btnNap}`}
        disabled={!interactive || isBusy}
        aria-busy={busyAction === 'start-nap' || undefined}
        onClick={(event) => {
          event.stopPropagation();
          trigger('start-nap');
        }}
        data-napper-action="start-nap"
      >
        <CloudGlyph className={compact ? styles.buttonIconSm : styles.buttonIcon} />
        <span class={styles.buttonText}>
          {busyAction === 'start-nap' ? t('Starting…') : t('Start nap')}
        </span>
      </button>
      <button
        type="button"
        class={`${styles.button} ${styles.btnNight}`}
        disabled={!interactive || isBusy}
        aria-busy={busyAction === 'start-night' || undefined}
        onClick={(event) => {
          event.stopPropagation();
          trigger('start-night');
        }}
        data-napper-action="start-night"
      >
        <MoonSimpleGlyph className={compact ? styles.buttonIconSm : styles.buttonIcon} />
        {busyAction === 'start-night' ? (
          <span class={styles.buttonText}>{t('Starting…')}</span>
        ) : wide ? (
          <>
            <span class={`${styles.buttonText} ${styles.labelWide}`}>{t('Start night sleep')}</span>
            <span class={`${styles.buttonText} ${styles.labelNarrow}`}>{t('Night sleep')}</span>
          </>
        ) : (
          <span class={styles.buttonText}>{t('Night sleep')}</span>
        )}
      </button>
    </>
  );

  const renderPrimaryAwakeButton = () => {
    const action = primaryAwakeAction(reading);
    const isNight = action === 'start-night';

    return (
      <button
        type="button"
        class={`${styles.button} ${isNight ? styles.btnNight : styles.btnNap} ${styles.ctaBtn}`}
        disabled={!interactive || isBusy}
        aria-busy={busyAction === action || undefined}
        onClick={(event) => {
          event.stopPropagation();
          trigger(action);
        }}
        data-napper-action={action}
      >
        {isNight ? (
          <MoonSimpleGlyph className={styles.buttonIcon} />
        ) : (
          <CloudGlyph className={styles.buttonIcon} />
        )}
        <span class={styles.buttonText}>
          {busyAction === action ? t('Starting…') : isNight ? t('Night sleep') : t('Start nap')}
        </span>
      </button>
    );
  };

  const renderStopButton = (wide: boolean, largeCta = false) => {
    const isNap = phase === 'nap';
    const action: NapperAction = isNap ? 'end-nap' : 'wake-up';

    return (
      <button
        type="button"
        class={`${styles.button} ${styles.btnStop} ${largeCta ? styles.ctaBtn : ''}`}
        disabled={!interactive || isBusy}
        aria-busy={busyAction === action || undefined}
        onClick={(event) => {
          event.stopPropagation();
          trigger(action);
        }}
        data-napper-action={action}
      >
        {isNap ? (
          <StopGlyph className={styles.buttonIconSm} />
        ) : (
          <SunriseGlyph className={styles.buttonIcon} />
        )}
        {busyAction === action ? (
          <span class={styles.buttonText}>{t('Stopping…')}</span>
        ) : isNap ? (
          <span class={styles.buttonText}>{t('End nap')}</span>
        ) : wide ? (
          <>
            <span class={`${styles.buttonText} ${styles.labelWide}`}>{t('Log wake up')}</span>
            <span class={`${styles.buttonText} ${styles.labelNarrow}`}>{t('Wake up')}</span>
          </>
        ) : (
          <span class={styles.buttonText}>{t('Wake up')}</span>
        )}
      </button>
    );
  };

  const renderBody = () => {
    /* -------------------- 2×1 (half, 1 row) -------------------- */
    if (rows === 1 && !effectiveFull) {
      return (
        <div class={styles.rowFlex}>
          <div class={styles.leftCluster}>
            <span class={`${styles.disc} ${styles.discSm}`}>{phaseGlyph(phase)}</span>
            <div class={styles.infoCol}>
              <div class={styles.titleInline}>
                <h2 id={titleId} class={`${styles.title} ${styles.titleCompact}`}>
                  {title}
                </h2>
                <span class={styles.stateWord}>· {phaseLabel}</span>
              </div>
              <strong class={`${styles.num} ${styles.numSm}`} data-testid="napper-primary">
                {primaryValue}
              </strong>
              {subCompact && (
                <span
                  class={`${styles.sub} ${styles.subCompact} ${phase === 'unavailable' ? styles.subError : ''}`}
                >
                  {subCompact}
                </span>
              )}
            </div>
          </div>

          {phase === 'awake' && <div class={styles.ctaWrap}>{renderPrimaryAwakeButton()}</div>}
          {(phase === 'nap' || phase === 'night') && (
            <div class={styles.ctaWrap}>{renderStopButton(false, true)}</div>
          )}
        </div>
      );
    }

    /* -------------------- 4×1 (full, 1 row) -------------------- */
    if (rows === 1 && effectiveFull) {
      return (
        <div class={`${styles.rowFlex} ${styles.row4x1}`}>
          <div class={styles.top4x1}>
            <div class={styles.identity4x1}>
              <span class={`${styles.disc} ${styles.discMd}`}>{phaseGlyph(phase)}</span>
              <div class={styles.identity4x1Text}>
                <h2 id={titleId} class={`${styles.title} ${styles.titleLarge}`}>
                  {title}
                </h2>
                <span class={`${styles.pill} ${styles.pillStacked}`}>
                  <span class={styles.dot} aria-hidden="true" />
                  {phaseLabel}
                </span>
              </div>
            </div>

            <div class={styles.zoneMid}>
              {phase === 'nap' && reading.progressPct !== undefined ? (
                <>
                  <div class={styles.midNapTop}>
                    <strong class={`${styles.num} ${styles.numMd}`} data-testid="napper-primary">
                      {primaryValue}
                    </strong>
                    {subLine && <span class={`${styles.sub} ${styles.midNapSub}`}>{subLine}</span>}
                  </div>
                  <div class={`${styles.progressWrap} ${styles.progressWrapTight}`}>
                    <div class={styles.progressTrack}>
                      <div
                        class={styles.progressFill}
                        style={{ width: `${reading.progressPct}%` }}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {eyebrow && (
                    <span class={styles.label}>
                      {badgeRight ? `${eyebrow} · ${badgeRight}` : eyebrow}
                    </span>
                  )}
                  <div class={styles.midLine}>
                    <strong class={`${styles.num} ${styles.numMd}`} data-testid="napper-primary">
                      {primaryValue}
                    </strong>
                    {(subLine || footerLine) && (
                      <span
                        class={`${styles.sub} ${styles.midLineSub} ${phase === 'unavailable' ? styles.subError : ''}`}
                      >
                        {[subLine, phase === 'awake' ? footerLine : ''].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {phase === 'awake' && (
            <div class={styles.rowBtns}>{renderStartButtons(false, false)}</div>
          )}
          {(phase === 'nap' || phase === 'night') && (
            <div class={styles.rowBtns}>{renderStopButton(false)}</div>
          )}
        </div>
      );
    }

    /* -------------------- 2×2 (half, 2 rows) -------------------- */
    if (!effectiveFull) {
      return (
        <>
          <div class={styles.topRow}>
            <h2 id={titleId} class={styles.title}>
              {title}
            </h2>
            <span class={styles.pill}>
              <span class={styles.dot} aria-hidden="true" />
              {phaseLabel}
            </span>
          </div>

          <div class={styles.heroWrap}>
            <div class={styles.hero2x2}>
              <span class={`${styles.disc} ${styles.discLg}`}>{phaseGlyph(phase)}</span>
              <div class={styles.infoCol}>
                {eyebrow && <span class={styles.label}>{eyebrow}</span>}
                <strong class={`${styles.num} ${styles.numLg}`} data-testid="napper-primary">
                  {primaryValue}
                </strong>
                {subLine && (
                  <span class={`${styles.sub} ${phase === 'unavailable' ? styles.subError : ''}`}>
                    {subLine}
                  </span>
                )}
              </div>
            </div>

            {phase === 'nap' && reading.progressPct !== undefined ? (
              <div class={styles.progressWrap}>
                <div class={styles.progressTrack}>
                  <div class={styles.progressFill} style={{ width: `${reading.progressPct}%` }} />
                </div>
              </div>
            ) : footerLine ? (
              <span class={`${styles.sub} ${styles.subFooter}`}>{footerLine}</span>
            ) : null}
          </div>

          <div class={styles.actionsRow}>
            {phase === 'awake'
              ? renderStartButtons(false, false)
              : phase === 'nap' || phase === 'night'
                ? renderStopButton(false)
                : null}
          </div>
        </>
      );
    }

    /* -------------------- 4×2 (full, 2 rows) -------------------- */
    const scheduleRows: { label: string; value: string }[] = [];

    if (phase === 'awake') {
      if (reading.expectedDurationMinutes !== undefined && reading.nextSleepKind === 'nap') {
        scheduleRows.push({
          label: t('Expected length'),
          value: formatDuration(reading.expectedDurationMinutes),
        });
      }
      if (reading.nextBedtimeAt !== undefined && reading.nextSleepKind !== 'bedtime') {
        scheduleRows.push({ label: t('Next bedtime'), value: fmtTime(reading.nextBedtimeAt) });
      }
      if (reading.lastWakeUpAt !== undefined) {
        scheduleRows.push({ label: t('Last wake up'), value: fmtTime(reading.lastWakeUpAt) });
      }
    } else if (phase === 'nap') {
      if (reading.expectedEndAt !== undefined) {
        scheduleRows.push({
          label: t('Expected end'),
          value: `~${fmtTime(reading.expectedEndAt)}`,
        });
      }
      if (reading.expectedDurationMinutes !== undefined) {
        scheduleRows.push({
          label: t('Expected length'),
          value: formatDuration(reading.expectedDurationMinutes),
        });
      }
      if (reading.nextBedtimeAt !== undefined) {
        scheduleRows.push({ label: t('Next bedtime'), value: fmtTime(reading.nextBedtimeAt) });
      }
    }

    return (
      <>
        <div class={styles.topRow}>
          <div class={styles.topRowLeft}>
            <h2 id={titleId} class={`${styles.title} ${styles.titleLarge}`}>
              {title}
            </h2>
            <span class={`${styles.pill} ${styles.pillSpaced}`}>
              <span class={styles.dot} aria-hidden="true" />
              {phaseLabel}
            </span>
          </div>
          {badgeRight && <span class={styles.sub}>{badgeRight}</span>}
        </div>

        <div class={styles.body4x2}>
          <div class={styles.hero4x2}>
            <span class={`${styles.disc} ${styles.discXl}`}>{phaseGlyph(phase)}</span>
            <div class={styles.infoCol}>
              {eyebrow && <span class={styles.label}>{eyebrow}</span>}
              <strong class={`${styles.num} ${styles.numXl}`} data-testid="napper-primary">
                {primaryValue}
              </strong>
              {subLine && (
                <span class={`${styles.sub} ${phase === 'unavailable' ? styles.subError : ''}`}>
                  {subLine}
                </span>
              )}
              {footerLine && (
                <span class={`${styles.sub} ${styles.subFooter} ${styles.footerNarrowOnly}`}>
                  {footerLine}
                </span>
              )}
              {phase === 'nap' && reading.progressPct !== undefined && (
                <div class={`${styles.progressWrap} ${styles.progressWrapTight}`}>
                  <div class={styles.progressTrack}>
                    <div class={styles.progressFill} style={{ width: `${reading.progressPct}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>

          {scheduleRows.length > 0 && (
            <div class={styles.sched4x2}>
              {scheduleRows.slice(0, 3).map((row) => (
                <div key={row.label} class={styles.schedRow}>
                  <span>{row.label}</span>
                  <strong>{row.value}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div class={`${styles.actionsRow} ${styles.actionsRowLarge}`}>
          {phase === 'awake'
            ? renderStartButtons(false, true)
            : phase === 'nap' || phase === 'night'
              ? renderStopButton(true)
              : null}
        </div>
      </>
    );
  };

  return (
    // Card-wide tap opens the sleep details modal; an explicit keyboard-focusable button is provided below.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <section
      class={cardClass}
      aria-labelledby={titleId}
      data-phase={phase}
      data-testid="napper-card"
      onClick={onOpen ? handleCardClick : undefined}
      onMouseDown={onOpen ? handleMouseDown : undefined}
      onTouchStart={onOpen ? handleTouchStart : undefined}
      onTouchMove={onOpen ? handleTouchMove : undefined}
    >
      {onOpen && (
        <button
          type="button"
          class={styles.openTrigger}
          aria-label={t('Open {name} sleep details', { name: title })}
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
