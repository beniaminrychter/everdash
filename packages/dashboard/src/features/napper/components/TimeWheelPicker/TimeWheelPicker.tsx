import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useI18n } from '@everdash/ui/i18n/index';
import {
  applyClockParts,
  extractClockParts,
  isClockHourOutOfRange,
  isClockMinuteOutOfRange,
} from '../../data/wheelTime';
import styles from './TimeWheelPicker.module.css';

const HOURS: readonly number[] = Array.from({ length: 24 }, (_, index) => index);
const MINUTES: readonly number[] = Array.from({ length: 60 }, (_, index) => index);

const STANDARD_ITEM_HEIGHT = 38;
const COMPACT_ITEM_HEIGHT = 34;
const SNAP_SETTLE_MS = 110;
const SNAP_DURATION_MS = 130;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function clampIndex(value: number, max: number): number {
  if (value < 0) {
    return 0;
  }

  if (value > max) {
    return max;
  }

  return value;
}

interface ColumnProps {
  values: readonly number[];
  selected: number;
  itemHeight: number;
  disabled?: boolean;
  ariaLabel: string;
  isOptionDimmed?: (value: number) => boolean;
  onSelect: (value: number) => void;
}

function WheelColumn({
  values,
  selected,
  itemHeight,
  disabled = false,
  ariaLabel,
  isOptionDimmed,
  onSelect,
}: ColumnProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [visual, setVisual] = useState(selected);
  const selectedRef = useRef(selected);
  const onSelectRef = useRef(onSelect);
  const syncingRef = useRef(false);
  const touchingRef = useRef(false);
  const draggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const bounceTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const animFrameRef = useRef<number>();
  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const cancelAnimation = useCallback(() => {
    if (animFrameRef.current !== undefined) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = undefined;
    }

    syncingRef.current = false;
  }, []);

  const animateScrollTo = useCallback(
    (targetTop: number, onComplete?: () => void) => {
      const element = listRef.current;

      if (!element) {
        return;
      }

      cancelAnimation();

      const startTop = element.scrollTop;
      const delta = targetTop - startTop;

      if (Math.abs(delta) < 1) {
        element.scrollTop = targetTop;
        onComplete?.();

        return;
      }

      syncingRef.current = true;
      const startTime = Date.now();

      const step = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(1, elapsed / SNAP_DURATION_MS);
        const eased = 1 - (1 - progress) * (1 - progress) * (1 - progress);
        element.scrollTop = startTop + delta * eased;

        if (progress < 1) {
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          element.scrollTop = targetTop;
          animFrameRef.current = undefined;
          syncingRef.current = false;
          onComplete?.();
        }
      };

      animFrameRef.current = requestAnimationFrame(step);
    },
    [cancelAnimation],
  );

  // Position the wheel immediately on mount without visible jump.
  useLayoutEffect(() => {
    const element = listRef.current;

    if (element) {
      element.scrollTop = selectedRef.current * itemHeight;
    }
  }, [itemHeight]);

  // Smoothly align the wheel whenever the controlled `selected` value changes externally
  // (for example, resetting to Now or bouncing back from an out-of-range future time).
  useEffect(() => {
    setVisual(selected);
    const element = listRef.current;

    if (!element || touchingRef.current || draggingRef.current) {
      return;
    }

    const targetTop = selected * itemHeight;

    if (Math.abs(element.scrollTop - targetTop) > 1) {
      animateScrollTo(targetTop);
    }
  }, [animateScrollTo, itemHeight, selected]);

  useEffect(
    () => () => {
      clearTimeout(settleTimerRef.current);
      clearTimeout(bounceTimerRef.current);
      cancelAnimation();
      dragCleanupRef.current?.();
    },
    [cancelAnimation],
  );

  const emitAndVerify = useCallback(
    (value: number) => {
      onSelectRef.current(value);
      clearTimeout(bounceTimerRef.current);
      bounceTimerRef.current = setTimeout(() => {
        if (touchingRef.current || draggingRef.current) {
          return;
        }

        const current = selectedRef.current;
        const currentIndex = values.indexOf(current);

        if (current !== value && currentIndex !== -1) {
          setVisual(current);
          animateScrollTo(currentIndex * itemHeight);
        }
      }, 24);
    },
    [animateScrollTo, itemHeight, values],
  );

  const commitCurrentScroll = useCallback(() => {
    const element = listRef.current;

    if (!element || disabled) {
      return;
    }

    const index = clampIndex(Math.round(element.scrollTop / itemHeight), values.length - 1);
    const value = values[index];
    setVisual(value);
    animateScrollTo(index * itemHeight, () => {
      emitAndVerify(value);
    });
  }, [animateScrollTo, disabled, emitAndVerify, itemHeight, values]);

  const scheduleSettle = useCallback(() => {
    clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      if (!touchingRef.current && !draggingRef.current) {
        commitCurrentScroll();
      }
    }, SNAP_SETTLE_MS);
  }, [commitCurrentScroll]);

  const handleScroll = () => {
    const element = listRef.current;

    if (!element || syncingRef.current || disabled) {
      return;
    }

    const index = clampIndex(Math.round(element.scrollTop / itemHeight), values.length - 1);
    setVisual(values[index]);

    if (!touchingRef.current && !draggingRef.current) {
      scheduleSettle();
    }
  };

  const handleTouchStart = () => {
    if (disabled) {
      return;
    }

    touchingRef.current = true;
    clearTimeout(settleTimerRef.current);
    cancelAnimation();
  };

  const handleTouchEnd = () => {
    touchingRef.current = false;
    scheduleSettle();
  };

  const handleMouseDown = (event: MouseEvent) => {
    if (disabled || event.button !== 0 || !listRef.current) {
      return;
    }

    const element = listRef.current;
    const startY = event.clientY;
    const startTop = element.scrollTop;
    draggingRef.current = true;
    dragMovedRef.current = false;
    clearTimeout(settleTimerRef.current);
    cancelAnimation();

    const handleMove = (moveEvent: MouseEvent) => {
      const deltaY = moveEvent.clientY - startY;

      if (Math.abs(deltaY) > 4) {
        dragMovedRef.current = true;
      }

      if (dragMovedRef.current) {
        moveEvent.preventDefault();
        element.scrollTop = startTop - deltaY;
      }
    };

    const handleUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      dragCleanupRef.current = null;

      if (dragMovedRef.current) {
        commitCurrentScroll();
      }
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    dragCleanupRef.current = () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  };

  const handlePick = (value: number, index: number) => {
    if (disabled || dragMovedRef.current) {
      dragMovedRef.current = false;

      return;
    }

    clearTimeout(settleTimerRef.current);
    clearTimeout(bounceTimerRef.current);
    setVisual(value);
    animateScrollTo(index * itemHeight, () => {
      emitAndVerify(value);
    });
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (disabled) {
      return;
    }

    const currentIndex = values.indexOf(selectedRef.current);
    let nextIndex = currentIndex;

    if (event.key === 'ArrowUp') {
      nextIndex = clampIndex(currentIndex - 1, values.length - 1);
    } else if (event.key === 'ArrowDown') {
      nextIndex = clampIndex(currentIndex + 1, values.length - 1);
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = values.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    handlePick(values[nextIndex], nextIndex);
  };

  return (
    <div
      ref={listRef}
      // Scrollable time wheel column uses ARIA spinbutton semantics with ArrowUp/ArrowDown support.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="spinbutton"
      aria-label={ariaLabel}
      aria-valuemin={values[0]}
      aria-valuemax={values[values.length - 1]}
      aria-valuenow={selected}
      aria-valuetext={pad2(selected)}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      class={styles.column}
      style={{ height: `${itemHeight * 3}px` }}
      onScroll={handleScroll}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onKeyDown={handleKeyDown}
    >
      <div class={styles.spacer} style={{ height: `${itemHeight}px` }} aria-hidden="true" />
      {values.map((value, index) => {
        const active = value === visual;
        const dimmed = Boolean(isOptionDimmed?.(value));

        return (
          <button
            key={value}
            type="button"
            aria-pressed={value === selected}
            tabIndex={-1}
            disabled={disabled}
            class={`${styles.item} ${active ? styles.itemActive : ''} ${dimmed ? styles.itemDimmed : ''}`}
            style={{ height: `${itemHeight}px` }}
            onClick={() => handlePick(value, index)}
          >
            {pad2(value)}
          </button>
        );
      })}
      <div class={styles.spacer} style={{ height: `${itemHeight}px` }} aria-hidden="true" />
    </div>
  );
}

export interface TimeWheelPickerProps {
  valueMs: number;
  timeZone?: string;
  minMs?: number;
  maxMs?: number;
  disabled?: boolean;
  compact?: boolean;
  onChange: (nextMs: number) => void;
}

export function TimeWheelPicker({
  valueMs,
  timeZone,
  minMs,
  maxMs,
  disabled = false,
  compact = false,
  onChange,
}: TimeWheelPickerProps) {
  const { t } = useI18n();
  const { hour, minute } = extractClockParts(valueMs, timeZone);
  const itemHeight = compact ? COMPACT_ITEM_HEIGHT : STANDARD_ITEM_HEIGHT;
  const bounds = { maxMs, minMs, timeZone };

  const handleHourSelect = useCallback(
    (nextHour: number) => {
      const nextMs = applyClockParts(valueMs, nextHour, minute, { maxMs, minMs, timeZone });
      onChange(nextMs);
    },
    [maxMs, minMs, minute, onChange, timeZone, valueMs],
  );

  const handleMinuteSelect = useCallback(
    (nextMinute: number) => {
      const nextMs = applyClockParts(valueMs, hour, nextMinute, { maxMs, minMs, timeZone });
      onChange(nextMs);
    },
    [hour, maxMs, minMs, onChange, timeZone, valueMs],
  );

  return (
    <div
      class={`${styles.wheel} ${compact ? styles.compact : ''} ${disabled ? styles.disabled : ''}`}
      style={{ height: `${itemHeight * 3}px` }}
      data-testid="napper-time-wheel"
    >
      <div
        class={styles.selectionBand}
        style={{ height: `${itemHeight}px`, top: `${itemHeight}px` }}
        aria-hidden="true"
      />
      <WheelColumn
        values={HOURS}
        selected={hour}
        itemHeight={itemHeight}
        disabled={disabled}
        ariaLabel={t('Hour')}
        isOptionDimmed={(candidate) => isClockHourOutOfRange(valueMs, candidate, bounds)}
        onSelect={handleHourSelect}
      />
      <span class={styles.colon} aria-hidden="true">
        :
      </span>
      <WheelColumn
        values={MINUTES}
        selected={minute}
        itemHeight={itemHeight}
        disabled={disabled}
        ariaLabel={t('Minute')}
        isOptionDimmed={(candidate) => isClockMinuteOutOfRange(valueMs, hour, candidate, bounds)}
        onSelect={handleMinuteSelect}
      />
    </div>
  );
}
