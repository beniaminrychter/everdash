import { useI18n } from '@everdash/ui/i18n/index';
import { useMinuteClock } from '../../hooks/useMinuteClock';
import styles from './HeaderClock.module.css';

export function HeaderClock() {
  const { locale } = useI18n();
  const now = useMinuteClock();
  const date = new Date(now);
  const time = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const day = date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  });

  return (
    <time class={styles.clock} dateTime={date.toISOString()} data-testid="header-clock">
      <strong class={styles.time}>{time}</strong>
      <span class={styles.date}>{day}</span>
    </time>
  );
}
