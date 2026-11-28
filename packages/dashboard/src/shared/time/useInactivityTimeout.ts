import { useEffect, useRef } from 'preact/hooks';

export const DEFAULT_INACTIVITY_MS = 30_000;

const ACTIVITY_EVENTS = [
  'mousedown',
  'mousemove',
  'mouseup',
  'touchstart',
  'touchmove',
  'touchend',
  'keydown',
  'wheel',
  'scroll',
  'input',
  'click',
] as const;

/**
 * Invokes `onTimeout` after `timeoutMs` of user inactivity while `active` is true.
 * Uses capture-phase document listeners so interactions inside modals, sliders, scroll
 * containers, and canvas drag gestures all reset the timer cleanly, including on Safari 12.
 */
export function useInactivityTimeout(active: boolean, timeoutMs: number, onTimeout: () => void) {
  const callback = useRef(onTimeout);

  useEffect(() => {
    callback.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    if (!active || timeoutMs <= 0) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const reset = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }

      timer = setTimeout(() => {
        callback.current();
      }, timeoutMs);
    };

    reset();

    for (const eventName of ACTIVITY_EVENTS) {
      document.addEventListener(eventName, reset, true);
    }

    return () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }

      for (const eventName of ACTIVITY_EVENTS) {
        document.removeEventListener(eventName, reset, true);
      }
    };
  }, [active, timeoutMs]);
}
