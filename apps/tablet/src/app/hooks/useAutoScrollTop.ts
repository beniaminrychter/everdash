import { useCallback, useEffect, useState } from 'preact/hooks';
import {
  DEFAULT_INACTIVITY_MS,
  useInactivityTimeout,
} from '@everdash/dashboard/shared/time/useInactivityTimeout';

function currentScrollTop(): number {
  return window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
}

function scrollWindowToTop() {
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!prefersReducedMotion && 'scrollBehavior' in document.documentElement.style) {
    try {
      window.scrollTo({ behavior: 'smooth', top: 0 });

      return;
    } catch {
      // Fall back to Safari 12 compatible scrollTo(x, y).
    }
  }

  window.scrollTo(0, 0);
}

/**
 * Scrolls the view back to the top after `timeoutMs` of inactivity whenever the user
 * has scrolled down. Pauses while a modal is open so background scroll never jumps.
 */
export function useAutoScrollTop(paused: boolean, timeoutMs = DEFAULT_INACTIVITY_MS) {
  const [scrolled, setScrolled] = useState(() => currentScrollTop() > 0);

  useEffect(() => {
    const syncScroll = () => {
      setScrolled(currentScrollTop() > 0);
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', syncScroll);
    };
  }, []);

  const handleTimeout = useCallback(() => {
    if (currentScrollTop() > 0) {
      scrollWindowToTop();
    }
  }, []);

  useInactivityTimeout(scrolled && !paused, timeoutMs, handleTimeout);
}
