export const formatEnergyValue = (value: number | null, locale: string) =>
  value === null
    ? '—'
    : value.toLocaleString(locale, {
        maximumFractionDigits: 2,
        minimumFractionDigits: 2,
      });

export function formatSignedEnergyValue(value: number | null, locale: string): string {
  if (value === null) {
    return '—';
  }

  const formatted = Math.abs(value).toLocaleString(locale, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });

  if (value > 0) {
    return `+${formatted}`;
  }

  if (value < 0) {
    return `-${formatted}`;
  }

  return formatted;
}

export function formatHourClock(time: number, locale: string, timeZone?: string): string {
  return new Date(time).toLocaleTimeString(locale, {
    hour: '2-digit',
    hour12: false,
    minute: '2-digit',
    timeZone,
  });
}

export function formatHourTick(time: number, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: 'numeric',
    hour12: false,
    timeZone,
  }).formatToParts(new Date(time));
  const hourPart = parts.find((part) => part.type === 'hour')?.value;

  if (!hourPart) {
    return '';
  }

  const numeric = Number(hourPart);

  return Number.isFinite(numeric) ? String(numeric % 24) : hourPart;
}

export function formatHourRange(
  start: number,
  end: number,
  locale: string,
  timeZone?: string,
): string {
  return `${formatHourClock(start, locale, timeZone)} – ${formatHourClock(end, locale, timeZone)}`;
}
