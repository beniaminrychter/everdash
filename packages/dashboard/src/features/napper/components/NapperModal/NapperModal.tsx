import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { NapperCommand } from '@everdash/contracts/home-assistant/contracts';
import { useI18n } from '@everdash/ui/i18n/index';
import { Modal } from '@everdash/ui/ui/Modal/Modal';
import type { Entity } from '../../../../shared/home-assistant/entities';
import { useInactivityTimeout } from '../../../../shared/time/useInactivityTimeout';
import {
  formatClockTime,
  formatCountdown,
  formatDuration,
  formatLogDayLabel,
} from '../../data/format';
import {
  buildEditLogCommand,
  findActiveLog,
  formatIsoWithOffset,
  groupLogsByDay,
  napperDayKey,
} from '../../data/logs';
import type { NapperLogCategory, NapperLogEntry } from '../../data/logs';
import {
  applyOptimisticAction,
  buildNapperCommand,
  expectedPhaseForAction,
  mapNapper,
} from '../../data/model';
import type { NapperAction, NapperPhase, OptimisticNapperState } from '../../data/model';
import {
  CloudGlyph,
  CloudNapGlyph,
  EditGlyph,
  MoonGlyph,
  MoonSimpleGlyph,
  StopGlyph,
  SunGlyph,
  SunriseGlyph,
  TrashGlyph,
} from '../NapperCard/NapperIcons';
import { TimeWheelPicker } from '../TimeWheelPicker/TimeWheelPicker';
import { isSameClockMinute } from '../../data/wheelTime';
import styles from './NapperModal.module.css';

export const NAPPER_MODAL_INACTIVITY_MS = 60_000;

const MAX_LOOKBACK_MS = 18 * 60 * 60_000;
const OPTIMISTIC_GRACE_MS = 45_000;

interface Props {
  title: string;
  eyebrow?: string;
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
  onClose: () => void;
  onRunCommands: (commands: readonly NapperCommand[]) => Promise<void>;
  onLoadLogs: () => Promise<NapperLogEntry[]>;
}

interface EditDraft {
  id: string;
  source: 'hero' | 'row';
  startMs: number;
  endMs?: number;
}

function phaseGlyph(phase: NapperPhase) {
  if (phase === 'nap') {
    return <CloudNapGlyph className={styles.discIcon} />;
  }

  if (phase === 'night') {
    return <MoonGlyph className={styles.discIcon} />;
  }

  return <SunGlyph className={styles.discIcon} />;
}

function categoryGlyph(category: NapperLogCategory) {
  if (category === 'NAP') {
    return <CloudGlyph className={styles.logIcon} />;
  }

  if (category === 'BED_TIME') {
    return <MoonSimpleGlyph className={styles.logIcon} />;
  }

  return <SunriseGlyph className={styles.logIcon} />;
}

function categoryToneClass(category: NapperLogCategory): string {
  if (category === 'NAP') {
    return styles.logToneNap;
  }

  if (category === 'BED_TIME') {
    return styles.logToneNight;
  }

  return styles.logToneAwake;
}

export function NapperModal({
  title,
  eyebrow,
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
  onClose,
  onRunCommands,
  onLoadLogs,
}: Props) {
  const { t, locale } = useI18n();
  const [customActionMs, setCustomActionMs] = useState<number | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useState<OptimisticNapperState | null>(null);
  const [logs, setLogs] = useState<NapperLogEntry[]>([]);
  const [logsState, setLogsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const mounted = useRef(true);
  const graceTimer = useRef<ReturnType<typeof setTimeout>>();
  const loadSeq = useRef(0);
  const onLoadLogsRef = useRef(onLoadLogs);

  useEffect(() => {
    onLoadLogsRef.current = onLoadLogs;
  }, [onLoadLogs]);

  useInactivityTimeout(true, NAPPER_MODAL_INACTIVITY_MS, onClose);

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

  useEffect(() => {
    if (optimistic && liveReading.phase === expectedPhaseForAction(optimistic.action)) {
      clearTimeout(graceTimer.current);
      setOptimistic(null);
    }
  }, [liveReading.phase, optimistic]);

  const reading = applyOptimisticAction(liveReading, optimistic, now);
  const phase = reading.phase;
  const interactive = online && !disabled && phase !== 'loading' && phase !== 'unavailable';
  const isBusy = busyKey !== null;

  const reloadLogs = useCallback(
    (showSpinner = false) => {
      if (!online || disabled) {
        setLogsState('error');

        return;
      }

      const seq = ++loadSeq.current;
      if (showSpinner) {
        setLogsState('loading');
      }

      void onLoadLogsRef
        .current()
        .then((entries) => {
          if (!mounted.current || loadSeq.current !== seq) {
            return;
          }

          setLogs(entries);
          setLogsState('ready');
        })
        .catch(() => {
          if (!mounted.current || loadSeq.current !== seq) {
            return;
          }

          setLogsState('error');
        });
    },
    [disabled, online],
  );

  useEffect(() => {
    reloadLogs(true);
  }, [reloadLogs]);

  const activeLog = findActiveLog(logs, phase, reading.currentNapLogId);
  const fmtTime = (ms: number) => formatClockTime(ms, locale, timeZone);

  const todayKey = napperDayKey(now, timeZone);
  const yesterdayKey = napperDayKey(now - 86_400_000, timeZone);
  const dayGroups = groupLogsByDay(logs, now, timeZone);
  const resolvedDayIndex = selectedDayKey
    ? Math.max(
        0,
        dayGroups.findIndex((group) => group.dayKey === selectedDayKey),
      )
    : 0;
  const activeDay = dayGroups[resolvedDayIndex] ?? { dayKey: todayKey, entries: [] };
  const dayLabel = formatLogDayLabel(activeDay.dayKey, todayKey, yesterdayKey, locale, t);
  const hasOlderDay = resolvedDayIndex < dayGroups.length - 1;
  const hasNewerDay = resolvedDayIndex > 0;

  const actionTimeHeading =
    phase === 'nap' ? t('End time') : phase === 'night' ? t('Wake-up time') : t('Start time');

  const actionMinMs =
    phase === 'nap' || phase === 'night'
      ? (activeLog?.startMs ?? reading.startedAt ?? now - MAX_LOOKBACK_MS)
      : now - MAX_LOOKBACK_MS;
  const selectedActionMs =
    customActionMs !== null ? Math.max(actionMinMs, Math.min(now, customActionMs)) : now;
  const handleActionTimeChange = useCallback(
    (nextMs: number) => {
      if (isSameClockMinute(nextMs, now)) {
        setCustomActionMs(null);

        return;
      }

      setCustomActionMs(nextMs);
    },
    [now],
  );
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

  let heroPrimary = '—';
  let heroSub = '';

  if (phase === 'awake') {
    const isBedtimeNext = reading.nextSleepKind === 'bedtime';

    if (reading.nextSleepAt !== undefined) {
      heroPrimary = fmtTime(reading.nextSleepAt);
      const countdown =
        reading.nextSleepInMinutes !== undefined
          ? formatCountdown(reading.nextSleepInMinutes, t)
          : '';
      const nextPart = isBedtimeNext
        ? countdown
          ? t('Bedtime {countdown}', { countdown })
          : t('Next bedtime')
        : countdown
          ? t('Next nap {countdown}', { countdown })
          : t('Next nap');
      const bedtimePart =
        !isBedtimeNext && reading.nextBedtimeAt !== undefined
          ? t('Bedtime {time}', { time: fmtTime(reading.nextBedtimeAt) })
          : '';
      heroSub = [nextPart, bedtimePart].filter(Boolean).join(' · ');
    } else {
      heroPrimary = t('No schedule');
      heroSub = t('No upcoming sleep scheduled');
    }
  } else if (phase === 'nap') {
    heroPrimary =
      reading.elapsedMinutes !== undefined ? formatDuration(reading.elapsedMinutes) : '0m';
    const sinceText =
      reading.startedAt !== undefined
        ? t('Since {time}', { time: fmtTime(reading.startedAt) })
        : '';
    const endText =
      reading.expectedEndAt !== undefined
        ? t('Ends ~{time}', { time: fmtTime(reading.expectedEndAt) })
        : '';
    heroSub = [sinceText, endText].filter(Boolean).join(' · ');
  } else if (phase === 'night') {
    heroPrimary =
      reading.elapsedMinutes !== undefined ? formatDuration(reading.elapsedMinutes) : '0m';
    heroSub =
      reading.startedAt !== undefined
        ? t('Since {time}', { time: fmtTime(reading.startedAt) })
        : '';
  } else if (phase === 'loading') {
    heroPrimary = '…';
    heroSub = t('Connecting to Home Assistant…');
  } else {
    heroPrimary = t('Unavailable');
    heroSub = online ? t('Entity not found') : t('Offline');
  }

  const runAction = (action: NapperAction) => {
    if (!interactive || isBusy) {
      return;
    }

    const timestamp = customActionMs !== null ? formatIsoWithOffset(selectedActionMs) : undefined;
    const command = buildNapperCommand(action, reading, timestamp);
    setBusyKey(action);
    setEditDraft(null);
    setConfirmDeleteId(null);

    void onRunCommands([command])
      .then(() => {
        if (!mounted.current) {
          return;
        }

        setOptimistic({ action, at: selectedActionMs });
        setCustomActionMs(null);
        clearTimeout(graceTimer.current);
        graceTimer.current = setTimeout(() => {
          if (mounted.current) {
            setOptimistic(null);
          }
        }, OPTIMISTIC_GRACE_MS);
        reloadLogs(false);
      })
      .catch(() => {
        // Parent displays a toast notification; show what Napper really holds now.
        if (mounted.current) {
          reloadLogs(false);
        }
      })
      .finally(() => {
        if (mounted.current) {
          setBusyKey(null);
        }
      });
  };

  const openEditor = (entry: NapperLogEntry, source: 'hero' | 'row') => {
    setConfirmDeleteId(null);
    setEditDraft({
      id: entry.id,
      source,
      startMs: entry.startMs,
      endMs: entry.category === 'NAP' && !entry.isOpen ? (entry.endMs ?? entry.startMs) : undefined,
    });
  };

  const updateEditStart = useCallback((nextStartMs: number) => {
    setEditDraft((current) => (current ? { ...current, startMs: nextStartMs } : null));
  }, []);

  const updateEditEnd = useCallback((nextEndMs: number) => {
    setEditDraft((current) =>
      current && current.endMs !== undefined ? { ...current, endMs: nextEndMs } : current,
    );
  }, []);

  const saveEdit = (entry: NapperLogEntry) => {
    if (!editDraft || editDraft.id !== entry.id || !interactive || isBusy) {
      return;
    }

    const unchanged =
      editDraft.startMs === entry.startMs &&
      (editDraft.endMs === undefined || editDraft.endMs === (entry.endMs ?? entry.startMs));

    if (unchanged) {
      setEditDraft(null);

      return;
    }

    const command = buildEditLogCommand(entry, editDraft.startMs, editDraft.endMs);
    setBusyKey(`edit:${entry.id}`);

    void onRunCommands([command])
      .then(() => {
        if (!mounted.current) {
          return;
        }

        setEditDraft(null);
        reloadLogs(false);
      })
      .catch(() => {
        // Parent displays a toast notification; show what Napper really holds now.
        if (mounted.current) {
          reloadLogs(false);
        }
      })
      .finally(() => {
        if (mounted.current) {
          setBusyKey(null);
        }
      });
  };

  const confirmDelete = (entry: NapperLogEntry) => {
    if (!interactive || isBusy) {
      return;
    }

    const command: NapperCommand = {
      domain: 'napper',
      service: 'delete_log',
      data: { log_id: entry.id },
    };
    setBusyKey(`delete:${entry.id}`);

    void onRunCommands([command])
      .then(() => {
        if (!mounted.current) {
          return;
        }

        setConfirmDeleteId(null);
        if (editDraft?.id === entry.id) {
          setEditDraft(null);
        }

        reloadLogs(false);
      })
      .catch(() => {
        // Parent displays a toast notification; show what Napper really holds now.
        if (mounted.current) {
          reloadLogs(false);
        }
      })
      .finally(() => {
        if (mounted.current) {
          setBusyKey(null);
        }
      });
  };

  const categoryTitle = (category: NapperLogCategory) => {
    if (category === 'NAP') {
      return t('Nap');
    }

    if (category === 'BED_TIME') {
      return t('Night sleep');
    }

    return t('Wake up');
  };

  const formatEntryMeta = (entry: NapperLogEntry) => {
    const startText = fmtTime(entry.startMs);

    if (entry.category !== 'NAP') {
      return startText;
    }

    if (entry.isOpen) {
      return t('Since {time}', { time: startText });
    }

    if (entry.endMs !== undefined) {
      const durationMin = Math.max(0, Math.round((entry.endMs - entry.startMs) / 60_000));

      return `${startText} – ${fmtTime(entry.endMs)} · ${formatDuration(durationMin)}`;
    }

    return startText;
  };

  const showControls = phase === 'awake' || phase === 'nap' || phase === 'night';
  const heroEditing = Boolean(
    activeLog && editDraft?.id === activeLog.id && editDraft.source === 'hero',
  );

  return (
    <Modal title={title} eyebrow={eyebrow} closeLabel={t('Close')} onClose={onClose}>
      <div class={styles.body} data-phase={phase} data-testid="napper-modal">
        {/* Live status hero */}
        <div class={styles.hero}>
          <div class={styles.heroTop}>
            <div class={styles.heroMain}>
              <span class={styles.disc}>{phaseGlyph(phase)}</span>
              <div class={styles.heroText}>
                <strong class={styles.heroNum}>{heroPrimary}</strong>
                {heroSub && (
                  <span
                    class={`${styles.heroSub} ${phase === 'unavailable' ? styles.errorText : ''}`}
                  >
                    {heroSub}
                  </span>
                )}
              </div>
            </div>
            <span class={styles.pill}>
              <span class={styles.dot} aria-hidden="true" />
              {phaseLabel}
            </span>
          </div>

          {phase === 'nap' && reading.progressPct !== undefined && (
            <div class={styles.progressTrack}>
              <div class={styles.progressFill} style={{ width: `${reading.progressPct}%` }} />
            </div>
          )}

          {(phase === 'nap' || phase === 'night') && activeLog && !heroEditing && (
            <div class={styles.heroActions}>
              <button
                type="button"
                class={styles.subtleAction}
                disabled={!interactive || isBusy}
                onClick={() => openEditor(activeLog, 'hero')}
                data-testid="napper-edit-active-start"
              >
                <EditGlyph className={styles.subtleIcon} />
                <span>{t('Edit start ({time})', { time: fmtTime(activeLog.startMs) })}</span>
              </button>
            </div>
          )}

          {heroEditing && activeLog && editDraft && (
            <div class={styles.inlineEditor}>
              <span class={styles.wheelFieldLabel}>{t('Start time')}</span>
              <TimeWheelPicker
                valueMs={editDraft.startMs}
                timeZone={timeZone}
                minMs={activeLog.startMs - MAX_LOOKBACK_MS}
                maxMs={now}
                disabled={isBusy}
                compact
                onChange={updateEditStart}
              />
              <div class={styles.editorButtons}>
                <button
                  type="button"
                  class={styles.secondaryBtn}
                  disabled={isBusy}
                  onClick={() => setEditDraft(null)}
                >
                  {t('Cancel')}
                </button>
                <button
                  type="button"
                  class={styles.saveBtn}
                  disabled={!interactive || isBusy}
                  onClick={() => saveEdit(activeLog)}
                >
                  {busyKey === `edit:${activeLog.id}` ? t('Saving…') : t('Save')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Timestamp wheel + primary sleep actions */}
        {showControls && (
          <div class={styles.section}>
            <div class={styles.sectionHead}>
              <span class={styles.sectionTitle}>{actionTimeHeading}</span>
              {customActionMs !== null && (
                <button
                  type="button"
                  class={styles.nowResetBtn}
                  disabled={!interactive || isBusy}
                  onClick={() => setCustomActionMs(null)}
                >
                  {t('Now')}
                </button>
              )}
            </div>

            <TimeWheelPicker
              valueMs={selectedActionMs}
              timeZone={timeZone}
              minMs={actionMinMs}
              maxMs={now}
              disabled={!interactive || isBusy}
              onChange={handleActionTimeChange}
            />

            <div class={styles.primaryActions}>
              {phase === 'awake' ? (
                <>
                  <button
                    type="button"
                    class={`${styles.actionBtn} ${styles.btnNap}`}
                    disabled={!interactive || isBusy}
                    aria-busy={busyKey === 'start-nap' || undefined}
                    onClick={() => runAction('start-nap')}
                    data-napper-modal-action="start-nap"
                  >
                    <CloudGlyph className={styles.actionIcon} />
                    <span>{busyKey === 'start-nap' ? t('Starting…') : t('Start nap')}</span>
                  </button>
                  <button
                    type="button"
                    class={`${styles.actionBtn} ${styles.btnNight}`}
                    disabled={!interactive || isBusy}
                    aria-busy={busyKey === 'start-night' || undefined}
                    onClick={() => runAction('start-night')}
                    data-napper-modal-action="start-night"
                  >
                    <MoonSimpleGlyph className={styles.actionIcon} />
                    <span>{busyKey === 'start-night' ? t('Starting…') : t('Night sleep')}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  class={`${styles.actionBtn} ${styles.btnStop}`}
                  disabled={!interactive || isBusy}
                  aria-busy={busyKey === (phase === 'nap' ? 'end-nap' : 'wake-up') || undefined}
                  onClick={() => runAction(phase === 'nap' ? 'end-nap' : 'wake-up')}
                  data-napper-modal-action={phase === 'nap' ? 'end-nap' : 'wake-up'}
                >
                  {phase === 'nap' ? (
                    <StopGlyph className={styles.actionIconSm} />
                  ) : (
                    <SunriseGlyph className={styles.actionIcon} />
                  )}
                  <span>
                    {busyKey === (phase === 'nap' ? 'end-nap' : 'wake-up')
                      ? t('Stopping…')
                      : phase === 'nap'
                        ? t('End nap')
                        : t('Log wake up')}
                  </span>
                </button>
              )}
            </div>

            {(phase === 'nap' || phase === 'night') && activeLog && (
              <div class={styles.undoWrap}>
                {confirmDeleteId === `active:${activeLog.id}` ? (
                  <div class={styles.confirmRow}>
                    <span class={styles.confirmPrompt}>{t('Delete this entry?')}</span>
                    <div class={styles.confirmBtns}>
                      <button
                        type="button"
                        class={styles.secondaryBtn}
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        {t('Cancel')}
                      </button>
                      <button
                        type="button"
                        class={styles.dangerBtn}
                        disabled={!interactive || isBusy}
                        onClick={() => confirmDelete(activeLog)}
                      >
                        {busyKey === `delete:${activeLog.id}` ? t('Deleting…') : t('Delete')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    class={styles.undoLink}
                    disabled={!interactive || isBusy}
                    onClick={() => {
                      setEditDraft(null);
                      setConfirmDeleteId(`active:${activeLog.id}`);
                    }}
                  >
                    <TrashGlyph className={styles.subtleIcon} />
                    <span>
                      {phase === 'nap' ? t('Delete active nap') : t('Delete bedtime entry')}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Day-filtered sleep logs */}
        <div class={styles.section}>
          <div class={styles.sectionHead}>
            <div class={styles.dayTitleGroup}>
              <span class={styles.sectionTitle}>{dayLabel}</span>
              {logsState === 'ready' && activeDay.entries.length > 0 && (
                <span class={styles.countBadge}>{activeDay.entries.length}</span>
              )}
            </div>
            <div class={styles.dayPager}>
              <button
                type="button"
                class={styles.dayNavBtn}
                disabled={logsState !== 'ready' || !hasOlderDay}
                aria-label={t('Previous day')}
                onClick={() => {
                  const target = dayGroups[resolvedDayIndex + 1];

                  if (target) {
                    setEditDraft(null);
                    setConfirmDeleteId(null);
                    setSelectedDayKey(target.dayKey);
                  }
                }}
              >
                ‹
              </button>
              <button
                type="button"
                class={styles.dayNavBtn}
                disabled={logsState !== 'ready' || !hasNewerDay}
                aria-label={t('Next day')}
                onClick={() => {
                  const target = dayGroups[resolvedDayIndex - 1];

                  if (target) {
                    setEditDraft(null);
                    setConfirmDeleteId(null);
                    setSelectedDayKey(target.dayKey === todayKey ? null : target.dayKey);
                  }
                }}
              >
                ›
              </button>
            </div>
          </div>

          {logsState === 'loading' ? (
            <p class={styles.emptyText}>{t('Loading entries…')}</p>
          ) : logsState === 'error' ? (
            <div class={styles.errorBox}>
              <span class={styles.emptyText}>{t("Could not load today's entries.")}</span>
              <button
                type="button"
                class={styles.retryBtn}
                disabled={!online || disabled}
                onClick={() => reloadLogs(true)}
              >
                {t('Retry')}
              </button>
            </div>
          ) : activeDay.entries.length === 0 ? (
            <p class={styles.emptyText}>
              {activeDay.dayKey === todayKey
                ? t('No sleep entries logged today.')
                : t('No sleep entries for this day.')}
            </p>
          ) : (
            <div class={styles.logList}>
              {activeDay.entries.map((entry) => {
                const isActive = activeLog?.id === entry.id;
                const isEditingRow = editDraft?.id === entry.id && editDraft.source === 'row';
                const isConfirmingRow = confirmDeleteId === entry.id;

                return (
                  <div key={entry.id} class={styles.logItem}>
                    <div class={styles.logRow}>
                      <span class={`${styles.logBadge} ${categoryToneClass(entry.category)}`}>
                        {categoryGlyph(entry.category)}
                      </span>
                      <div class={styles.logInfo}>
                        <div class={styles.logTitleRow}>
                          <strong class={styles.logTitle}>{categoryTitle(entry.category)}</strong>
                          {isActive && <span class={styles.activeTag}>{t('Active')}</span>}
                        </div>
                        <span class={styles.logMeta}>{formatEntryMeta(entry)}</span>
                      </div>
                      <div class={styles.logActions}>
                        <button
                          type="button"
                          class={styles.iconBtn}
                          disabled={!interactive || isBusy}
                          aria-label={t('Edit entry')}
                          onClick={() => openEditor(entry, 'row')}
                        >
                          <EditGlyph className={styles.rowGlyph} />
                        </button>
                        <button
                          type="button"
                          class={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                          disabled={!interactive || isBusy}
                          aria-label={t('Delete entry')}
                          onClick={() => {
                            setEditDraft(null);
                            setConfirmDeleteId(isConfirmingRow ? null : entry.id);
                          }}
                        >
                          <TrashGlyph className={styles.rowGlyph} />
                        </button>
                      </div>
                    </div>

                    {isEditingRow && editDraft && (
                      <div class={styles.inlineEditor}>
                        <div class={styles.wheelPair}>
                          <div class={styles.wheelField}>
                            <span class={styles.wheelFieldLabel}>
                              {entry.category === 'NAP' ? t('Start') : t('Time')}
                            </span>
                            <TimeWheelPicker
                              valueMs={editDraft.startMs}
                              timeZone={timeZone}
                              minMs={entry.startMs - MAX_LOOKBACK_MS}
                              maxMs={
                                editDraft.endMs !== undefined ? Math.min(now, editDraft.endMs) : now
                              }
                              disabled={isBusy}
                              compact
                              onChange={updateEditStart}
                            />
                          </div>

                          {editDraft.endMs !== undefined && (
                            <div class={styles.wheelField}>
                              <span class={styles.wheelFieldLabel}>{t('End')}</span>
                              <TimeWheelPicker
                                valueMs={editDraft.endMs}
                                timeZone={timeZone}
                                minMs={editDraft.startMs}
                                maxMs={now}
                                disabled={isBusy}
                                compact
                                onChange={updateEditEnd}
                              />
                            </div>
                          )}
                        </div>

                        <div class={styles.editorButtons}>
                          <button
                            type="button"
                            class={styles.secondaryBtn}
                            disabled={isBusy}
                            onClick={() => setEditDraft(null)}
                          >
                            {t('Cancel')}
                          </button>
                          <button
                            type="button"
                            class={styles.saveBtn}
                            disabled={!interactive || isBusy}
                            onClick={() => saveEdit(entry)}
                          >
                            {busyKey === `edit:${entry.id}` ? t('Saving…') : t('Save')}
                          </button>
                        </div>
                      </div>
                    )}

                    {isConfirmingRow && (
                      <div class={styles.confirmRow}>
                        <span class={styles.confirmPrompt}>{t('Delete this entry?')}</span>
                        <div class={styles.confirmBtns}>
                          <button
                            type="button"
                            class={styles.secondaryBtn}
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            {t('Cancel')}
                          </button>
                          <button
                            type="button"
                            class={styles.dangerBtn}
                            disabled={!interactive || isBusy}
                            onClick={() => confirmDelete(entry)}
                          >
                            {busyKey === `delete:${entry.id}` ? t('Deleting…') : t('Delete')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
