import type { Translator } from '@everdash/ui/i18n/index';

export function formatClockTime(ms: number, locale: string, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      ...(timeZone ? { timeZone } : {}),
    }).format(new Date(ms));
  } catch {
    const date = new Date(ms);
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${hours}:${minutes}`;
  }
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;

  if (hours <= 0) {
    return `${mins}m`;
  }

  if (mins === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${mins}m`;
}

export function formatCountdown(minutes: number, t: Translator): string {
  if (minutes <= 0) {
    if (minutes > -1) {
      return t('Due now');
    }

    return t('{duration} overdue', { duration: formatDuration(Math.abs(minutes)) });
  }

  return t('in {duration}', { duration: formatDuration(minutes) });
}

export function formatLogDayLabel(
  dayKey: string,
  todayKey: string,
  yesterdayKey: string,
  locale: string,
  t: Translator,
): string {
  if (dayKey === todayKey) {
    return t('Today');
  }

  if (dayKey === yesterdayKey) {
    return t('Yesterday');
  }

  const match = dayKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return dayKey;
  }

  const noonUtc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0);

  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(noonUtc));
  } catch {
    return dayKey;
  }
}
