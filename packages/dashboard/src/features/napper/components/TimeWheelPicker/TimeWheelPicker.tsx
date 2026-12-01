import { useCallback, useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { useI18n } from '@everdash/ui/i18n/index';
import { canStepClockTime, extractClockParts, stepClockTime } from '../../data/wheelTime';
import styles from './TimeWheelPicker.module.css';

const HOLD_DELAY_MS = 380;
const HOLD_REPEAT_MS = 90;
const TOUCH_GUARD_MS = 700;
const QUICK_DELTAS: readonly number[] = [-30, -15, -5, 5];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatQuickDelta(delta: number): string {
  return delta > 0 ? `+${delta}m` : `−${Math.abs(delta)}m`;
}

function ChevronUpGlyph() {
  return (
    <svg
      class={styles.chevron}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <polyline points="18 15 12 9 6 15" />
    </svg>
  );
}

function ChevronDownGlyph() {
  return (
    <svg
      class={styles.chevron}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

interface StepButtonProps {
  direction: 'up' | 'down';
  disabled: boolean;
  ariaLabel: string;
  onStep: () => void;
}

/**
 * Touch- and mouse-safe stepper button with press-and-hold repeat.
 * Cancels touchstart so iOS 12 never double-fires emulated mouse/click events or double-tap zooms.
 */
function StepButton({ direction, disabled, ariaLabel, onStep }: StepButtonProps) {
  const onStepRef = useRef(onStep);
  const disabledRef = useRef(disabled);
  const delayTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const repeatTimerRef = useRef<ReturnType<typeof setInterval>>();
  const pressedViaPointerRef = useRef(false);
  const lastTouchMsRef = useRef(0);
  const windowUpCleanupRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    onStepRef.current = onStep;
    disabledRef.current = disabled;
  }, [disabled, onStep]);

  const stopHold = useCallback(() => {
    clearTimeout(delayTimerRef.current);
    clearInterval(repeatTimerRef.current);
    delayTimerRef.current = undefined;
    repeatTimerRef.current = undefined;
    windowUpCleanupRef.current?.();
    windowUpCleanupRef.current = null;
  }, []);

  useEffect(() => {
    if (disabled) {
      stopHold();
    }
  }, [disabled, stopHold]);

  useEffect(() => () => stopHold(), [stopHold]);

  const startHold = useCallback(() => {
    stopHold();

    if (disabledRef.current) {
      return;
    }

    onStepRef.current();
    delayTimerRef.current = setTimeout(() => {
      if (disabledRef.current) {
        return;
      }

      repeatTimerRef.current = setInterval(() => {
        if (disabledRef.current) {
          stopHold();

          return;
        }

        onStepRef.current();
      }, HOLD_REPEAT_MS);
    }, HOLD_DELAY_MS);
  }, [stopHold]);

  const handleTouchStart = (event: TouchEvent) => {
    if (disabled) {
      return;
    }

    event.preventDefault();
    lastTouchMsRef.current = Date.now();
    pressedViaPointerRef.current = true;
    startHold();
  };

  const handleTouchEnd = (event: TouchEvent) => {
    event.preventDefault();
    stopHold();
  };

  const handleMouseDown = (event: MouseEvent) => {
    if (disabled || event.button !== 0) {
      return;
    }

    if (Date.now() - lastTouchMsRef.current < TOUCH_GUARD_MS) {
      return;
    }

    pressedViaPointerRef.current = true;
    startHold();

    window.addEventListener('mouseup', stopHold);
    windowUpCleanupRef.current = () => {
      window.removeEventListener('mouseup', stopHold);
    };
  };

  const handleClick = () => {
    if (pressedViaPointerRef.current) {
      pressedViaPointerRef.current = false;

      return;
    }

    if (!disabled) {
      onStepRef.current();
    }
  };

  return (
    <button
      type="button"
      class={`${styles.stepBtn} ${direction === 'up' ? styles.stepBtnUp : styles.stepBtnDown}`}
      disabled={disabled}
      aria-label={ariaLabel}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
    >
      {direction === 'up' ? <ChevronUpGlyph /> : <ChevronDownGlyph />}
    </button>
  );
}

interface StepperColumnProps {
  value: number;
  min: number;
  max: number;
  ariaLabel: string;
  disabled: boolean;
  canStepUp: boolean;
  canStepDown: boolean;
  onStepUp: () => void;
  onStepDown: () => void;
  onPageUp: () => void;
  onPageDown: () => void;
}

function StepperColumn({
  value,
  min,
  max,
  ariaLabel,
  disabled,
  canStepUp,
  canStepDown,
  onStepUp,
  onStepDown,
  onPageUp,
  onPageDown,
}: StepperColumnProps) {
  const handleKeyDown = (event: KeyboardEvent) => {
    if (disabled) {
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (canStepUp) {
        onStepUp();
      }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (canStepDown) {
        onStepDown();
      }
    } else if (event.key === 'PageUp') {
      event.preventDefault();
      if (canStepUp) {
        onPageUp();
      }
    } else if (event.key === 'PageDown') {
      event.preventDefault();
      if (canStepDown) {
        onPageDown();
      }
    }
  };

  const handleWheel = (event: WheelEvent) => {
    if (disabled || event.deltaY === 0) {
      return;
    }

    event.preventDefault();

    if (event.deltaY < 0 && canStepUp) {
      onStepUp();
    } else if (event.deltaY > 0 && canStepDown) {
      onStepDown();
    }
  };

  return (
    <div class={styles.column}>
      <StepButton
        direction="up"
        disabled={disabled || !canStepUp}
        ariaLabel={`${ariaLabel} +`}
        onStep={onStepUp}
      />
      <div
        // Time stepper readout uses ARIA spinbutton semantics with ArrowUp/ArrowDown support.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="spinbutton"
        aria-label={ariaLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={pad2(value)}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : 0}
        class={styles.valueBox}
        onKeyDown={handleKeyDown}
        onWheel={handleWheel}
      >
        <span class={styles.valueText}>{pad2(value)}</span>
      </div>
      <StepButton
        direction="down"
        disabled={disabled || !canStepDown}
        ariaLabel={`${ariaLabel} -`}
        onStep={onStepDown}
      />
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

  // Track the latest emitted timestamp synchronously so rapid taps or press-and-hold
  // on older devices never lose steps between renders.
  const latestValueRef = useRef(valueMs);
  const boundsRef = useRef({ maxMs, minMs });
  const onChangeRef = useRef(onChange);

  useLayoutEffect(() => {
    latestValueRef.current = valueMs;
    boundsRef.current = { maxMs, minMs };
    onChangeRef.current = onChange;
  }, [maxMs, minMs, onChange, valueMs]);

  const stepByMinutes = useCallback((deltaMinutes: number) => {
    const current = latestValueRef.current;
    const bounds = boundsRef.current;

    if (!canStepClockTime(current, deltaMinutes, bounds)) {
      return;
    }

    const nextMs = stepClockTime(current, deltaMinutes, bounds);
    latestValueRef.current = nextMs;
    onChangeRef.current(nextMs);
  }, []);

  const bounds = { maxMs, minMs };
  const canHourUp = canStepClockTime(valueMs, 60, bounds);
  const canHourDown = canStepClockTime(valueMs, -60, bounds);
  const canMinuteUp = canStepClockTime(valueMs, 1, bounds);
  const canMinuteDown = canStepClockTime(valueMs, -1, bounds);

  return (
    <div
      class={`${styles.picker} ${compact ? styles.compact : ''} ${disabled ? styles.disabled : ''}`}
      data-testid="napper-time-wheel"
    >
      <div class={styles.stepperRow}>
        <StepperColumn
          value={hour}
          min={0}
          max={23}
          ariaLabel={t('Hour')}
          disabled={disabled}
          canStepUp={canHourUp}
          canStepDown={canHourDown}
          onStepUp={() => stepByMinutes(60)}
          onStepDown={() => stepByMinutes(-60)}
          onPageUp={() => stepByMinutes(180)}
          onPageDown={() => stepByMinutes(-180)}
        />
        <span class={styles.colon} aria-hidden="true">
          :
        </span>
        <StepperColumn
          value={minute}
          min={0}
          max={59}
          ariaLabel={t('Minute')}
          disabled={disabled}
          canStepUp={canMinuteUp}
          canStepDown={canMinuteDown}
          onStepUp={() => stepByMinutes(1)}
          onStepDown={() => stepByMinutes(-1)}
          onPageUp={() => stepByMinutes(5)}
          onPageDown={() => stepByMinutes(-5)}
        />
      </div>

      {!compact && (
        <div class={styles.quickRow}>
          {QUICK_DELTAS.map((delta) => {
            const canApply = canStepClockTime(valueMs, delta, bounds);

            return (
              <button
                key={delta}
                type="button"
                class={styles.quickBtn}
                disabled={disabled || !canApply}
                onClick={() => stepByMinutes(delta)}
              >
                {formatQuickDelta(delta)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
