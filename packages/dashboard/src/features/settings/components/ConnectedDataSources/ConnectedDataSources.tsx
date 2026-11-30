import { viewCards } from '@everdash/contracts/config/sections';
import { useI18n } from '@everdash/ui/i18n';
import { Disclosure } from '@everdash/ui/ui/Disclosure/Disclosure';
import type { EntityReadings } from '../../../../shared/home-assistant/entities';
import type { LiveClimate } from '../../../climate/data/model';
import type { ResolvedView } from '../../../dashboard/data/types';
import type { LiveDevice } from '../../../accessories/data/model';
import styles from './ConnectedDataSources.module.css';

interface Props {
  view: ResolvedView;
  sunEntityId?: string;
  devices: readonly Pick<LiveDevice, 'id' | 'availability'>[];
  climates: readonly Pick<LiveClimate, 'entityId' | 'availability'>[];
  readings: EntityReadings;
}

export function ConnectedDataSources({ view, sunEntityId, devices, climates, readings }: Props) {
  const { t } = useI18n();
  const entityIds = new Set([
    ...view.badges.map((badge) => badge.entity),
    ...viewCards(view).flatMap((card) =>
      card.type === 'pstryk'
        ? [
            card.entity,
            card.sellPrice,
            card.nextPrice,
            card.usage,
            card.schedule,
            card.sellSchedule,
            card.monthlyAvg,
            card.dailyBalance,
            card.monthlyBalance,
          ].filter((id): id is `sensor.${string}` => Boolean(id))
        : card.type === 'napper'
          ? [
              card.entity,
              card.currentNap,
              card.nextNap,
              card.nextBedtime,
              card.lastBedtime,
              card.lastWakeUp,
              card.expectedDuration,
              card.expectedEndTime,
            ].filter((id): id is `binary_sensor.${string}` | `sensor.${string}` => Boolean(id))
          : card.type === 'clock' || card.type === 'spacer'
            ? []
            : [card.entity],
    ),
    ...(sunEntityId ? [sunEntityId] : []),
  ]);

  return (
    <Disclosure summary={t('Connected data sources')}>
      <ul class={styles.sources}>
        {[...entityIds].map((entityId) => (
          <li key={entityId}>
            <strong>{entityId}</strong>
            <span>
              {devices.some(
                (device) => device.id === entityId && device.availability === 'available',
              ) ||
              climates.some(
                (item) => item.entityId === entityId && item.availability === 'available',
              ) ||
              readings[entityId]
                ? t('Found')
                : t('Not found')}
            </span>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}
