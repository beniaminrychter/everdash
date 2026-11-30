import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { LanguageProvider, createTranslator, translateMessage } from '@everdash/ui/i18n/index';
import type { Language } from '@everdash/ui/i18n/index';
import type { AppConfig } from '@everdash/contracts/config';
import { viewCards } from '@everdash/contracts/config/sections';
import { forecastKey } from '@everdash/contracts/config/weatherForecast';
import type { DashboardDocument } from '@everdash/contracts/config/types';
import type { NapperCommand } from '@everdash/contracts/home-assistant/contracts';
import type { RuntimeSnapshot } from '@everdash/dashboard/features/configuration/data/api';
import { useClimate } from '@everdash/dashboard/features/climate/data/useClimate';
import { useToast } from './hooks/useToast';
import { useHomeAssistant } from '@everdash/dashboard/features/accessories/data/useHomeAssistant';
import { useDashboard } from '@everdash/dashboard/features/dashboard/data/useDashboard';
import {
  describeStaleness,
  staleSince,
} from '@everdash/dashboard/features/dashboard/data/staleness';
import { useEnvironment } from './hooks/useEnvironment';
import { useAutoScrollTop } from './hooks/useAutoScrollTop';
import { usePreferences } from '@everdash/dashboard/features/settings/hooks/usePreferences';
import { usePreventZoom } from './hooks/usePreventZoom';
import { hardReload } from './hardReload';
import { DashboardPicker } from '@everdash/dashboard/features/dashboard/components/DashboardPicker/DashboardPicker';
import { SensorBadges } from '@everdash/dashboard/features/sensors/components/SensorBadges/SensorBadges';
import { Settings } from '@everdash/dashboard/features/settings/components/Settings/Settings';
import { Toast } from '@everdash/ui/ui/Toast/Toast';
import { DashboardCards } from '@everdash/dashboard/features/dashboard/components/DashboardCards/DashboardCards';
import { Modal } from '@everdash/ui/ui/Modal/Modal';
import { ConfirmDialog } from '@everdash/ui/ui/ConfirmDialog/ConfirmDialog';
import { LightModal } from '@everdash/dashboard/features/accessories/components/LightModal/LightModal';
import { hasLightControls } from '@everdash/dashboard/features/accessories/data/model';
import { WeatherModal } from '@everdash/dashboard/features/weather/components/WeatherModal/WeatherModal';
import { NapperModal } from '@everdash/dashboard/features/napper/components/NapperModal/NapperModal';
import { EnergyModal } from '@everdash/dashboard/features/energy/components/EnergyModal/EnergyModal';
import {
  DEFAULT_INACTIVITY_MS,
  useInactivityTimeout,
} from '@everdash/dashboard/shared/time/useInactivityTimeout';
import { Icon } from '@everdash/ui/ui/Icon/Icon';
import { IconButton } from '@everdash/ui/ui/IconButton/IconButton';
import { ConnectedDataSources } from '@everdash/dashboard/features/settings/components/ConnectedDataSources/ConnectedDataSources';
import styles from './App.module.css';

type OpenModal =
  | { kind: 'light'; deviceId: string; sectionId?: string | null }
  | { kind: 'weather'; entityId: string; sectionId: string | null; index: number }
  | { kind: 'napper'; entityId: string; sectionId: string | null; index: number }
  | { kind: 'pstryk'; entityId: string; sectionId: string | null; index: number }
  | { kind: 'settings'; confirmingUnregister?: boolean }
  | null;

function modalEyebrow(viewTitle: string, sectionTitle?: string): string {
  const trimmed = sectionTitle?.trim();

  if (trimmed) {
    return `${viewTitle} - ${trimmed}`;
  }

  return viewTitle;
}
interface Props {
  config: AppConfig;
  mode?: 'direct' | 'management';
  revision: string;
  dashboardDocument: DashboardDocument;
  onConfigPublished: (snapshot: RuntimeSnapshot) => void;
  sessionAuthorized: boolean;
  pinEnabled?: boolean;
  defaultLanguage?: Language;
}
export function App({
  config,
  mode = 'direct',
  revision,
  dashboardDocument,
  onConfigPublished,
  sessionAuthorized: _sessionAuthorized,
  pinEnabled = false,
  defaultLanguage = 'en',
}: Props) {
  usePreventZoom();
  const dashboard = useDashboard(config);
  const commandPage = useMemo(
    () => ({ cards: dashboard.resolved.cards, pollIntervalMs: config.polling.controlsMs }),
    [config.polling.controlsMs, dashboard.resolved.cards],
  );
  const home = useHomeAssistant(commandPage);
  const climate = useClimate(dashboard.resolved.climates, config.polling.controlsMs);
  const { toast, notify } = useToast();
  useEffect(() => {
    if (home.actionFailure) {
      notify(home.actionFailure.message);
    }
  }, [home.actionFailure, notify]);
  useEffect(() => {
    if (climate.actionFailure) {
      notify(climate.actionFailure.message);
    }
  }, [climate.actionFailure, notify]);
  const { online, now } = useEnvironment();
  const reading = (id: string | undefined) => (id ? dashboard.readings[id] : undefined);
  const sun = online ? reading(dashboard.resolved.sun?.entityId)?.state : undefined;
  const { preferences, setPreferences, storageError } = usePreferences(
    config.views,
    sun,
    defaultLanguage,
  );
  const t = useMemo(() => createTranslator(preferences.language), [preferences.language]);
  useEffect(() => {
    document.documentElement.lang = preferences.language;
    document.title = t('EverDash');
  }, [preferences.language, t]);
  const page =
    dashboard.resolved.views.find((item) => item.id === preferences.page) ||
    dashboard.resolved.views[0];
  const [modal, setModal] = useState<OpenModal>(null);
  const closeModal = useCallback(() => setModal(null), []);
  const openState =
    modal?.kind === 'light'
      ? home.devices.find((device) => device.id === modal.deviceId)
      : undefined;
  const openLightLocation = (() => {
    if (!openState || modal?.kind !== 'light') {
      return undefined;
    }

    const matchesEntity = (card: (typeof page.cards)[number]) =>
      card.type !== 'clock' && card.type !== 'spacer' && card.entity === openState.id;

    if (typeof modal.sectionId === 'string') {
      const section = page.sections.find((item) => item.id === modal.sectionId);
      const match = section?.cards.find(matchesEntity);

      if (match) {
        return { card: match, sectionTitle: section?.title };
      }
    }

    if (modal.sectionId === null) {
      const match = page.cards.find(matchesEntity);

      if (match) {
        return { card: match, sectionTitle: undefined };
      }
    }

    const unsectioned = page.cards.find(matchesEntity);

    if (unsectioned) {
      return { card: unsectioned, sectionTitle: undefined };
    }

    for (const section of page.sections) {
      const match = section.cards.find(matchesEntity);

      if (match) {
        return { card: match, sectionTitle: section.title };
      }
    }

    const fallback = viewCards(page).find(matchesEntity);

    return fallback ? { card: fallback, sectionTitle: undefined } : undefined;
  })();
  const openDefinition = openLightLocation?.card;
  const openDevice =
    openState && openDefinition && hasLightControls(openState)
      ? {
          ...openState,
          icon: ('icon' in openDefinition ? openDefinition.icon : undefined) ?? openState.icon,
          name: openDefinition.name,
          room: modalEyebrow(page.title, openLightLocation.sectionTitle),
        }
      : undefined;
  const openWeather = (() => {
    if (modal?.kind !== 'weather') {
      return undefined;
    }

    const findInSection = (
      cards: readonly (typeof page.cards)[number][],
      sectionTitle?: string,
    ) => {
      const indexed = cards[modal.index];

      if (indexed && indexed.type === 'weather' && indexed.entity === modal.entityId) {
        return { card: indexed, sectionTitle };
      }

      const found = cards.find(
        (card): card is Extract<typeof card, { type: 'weather' }> =>
          card.type === 'weather' && card.entity === modal.entityId,
      );

      return found ? { card: found, sectionTitle } : undefined;
    };

    if (modal.sectionId === null) {
      const match = findInSection(page.cards);

      if (match) {
        return match;
      }
    } else {
      const section = page.sections.find((item) => item.id === modal.sectionId);

      if (section) {
        const match = findInSection(section.cards, section.title);

        if (match) {
          return match;
        }
      }
    }

    const unsectioned = findInSection(page.cards);

    if (unsectioned) {
      return unsectioned;
    }

    for (const section of page.sections) {
      const match = findInSection(section.cards, section.title);

      if (match) {
        return match;
      }
    }

    return undefined;
  })();
  const openNapper = (() => {
    if (modal?.kind !== 'napper') {
      return undefined;
    }

    const findInSection = (
      cards: readonly (typeof page.cards)[number][],
      sectionTitle?: string,
    ) => {
      const indexed = cards[modal.index];

      if (indexed && indexed.type === 'napper' && indexed.entity === modal.entityId) {
        return { card: indexed, sectionTitle };
      }

      const found = cards.find(
        (card): card is Extract<typeof card, { type: 'napper' }> =>
          card.type === 'napper' && card.entity === modal.entityId,
      );

      return found ? { card: found, sectionTitle } : undefined;
    };

    if (modal.sectionId === null) {
      const match = findInSection(page.cards);

      if (match) {
        return match;
      }
    } else {
      const section = page.sections.find((item) => item.id === modal.sectionId);

      if (section) {
        const match = findInSection(section.cards, section.title);

        if (match) {
          return match;
        }
      }
    }

    const unsectioned = findInSection(page.cards);

    if (unsectioned) {
      return unsectioned;
    }

    for (const section of page.sections) {
      const match = findInSection(section.cards, section.title);

      if (match) {
        return match;
      }
    }

    return undefined;
  })();
  const openPstryk = (() => {
    if (modal?.kind !== 'pstryk') {
      return undefined;
    }

    const findInSection = (
      cards: readonly (typeof page.cards)[number][],
      sectionTitle?: string,
    ) => {
      const indexed = cards[modal.index];

      if (indexed && indexed.type === 'pstryk' && indexed.entity === modal.entityId) {
        return { card: indexed, sectionTitle };
      }

      const found = cards.find(
        (card): card is Extract<typeof card, { type: 'pstryk' }> =>
          card.type === 'pstryk' && card.entity === modal.entityId,
      );

      return found ? { card: found, sectionTitle } : undefined;
    };

    if (modal.sectionId === null) {
      const match = findInSection(page.cards);

      if (match) {
        return match;
      }
    } else {
      const section = page.sections.find((item) => item.id === modal.sectionId);

      if (section) {
        const match = findInSection(section.cards, section.title);

        if (match) {
          return match;
        }
      }
    }

    const unsectioned = findInSection(page.cards);

    if (unsectioned) {
      return unsectioned;
    }

    for (const section of page.sections) {
      const match = findInSection(section.cards, section.title);

      if (match) {
        return match;
      }
    }

    return undefined;
  })();
  const showingModal =
    modal?.kind === 'settings' ||
    Boolean(openDevice) ||
    Boolean(openWeather) ||
    Boolean(openNapper) ||
    Boolean(openPstryk);
  const hasOpenDevice = Boolean(openDevice);
  const hasOpenWeather = Boolean(openWeather);
  const hasOpenNapper = Boolean(openNapper);
  const hasOpenPstryk = Boolean(openPstryk);
  useAutoScrollTop(showingModal, DEFAULT_INACTIVITY_MS);
  useInactivityTimeout(modal?.kind === 'settings', DEFAULT_INACTIVITY_MS, closeModal);
  useEffect(() => {
    if (modal?.kind === 'light' && !hasOpenDevice) {
      setModal(null);
    } else if (modal?.kind === 'weather' && !hasOpenWeather) {
      setModal(null);
    } else if (modal?.kind === 'napper' && !hasOpenNapper) {
      setModal(null);
    } else if (modal?.kind === 'pstryk' && !hasOpenPstryk) {
      setModal(null);
    }
  }, [modal, hasOpenDevice, hasOpenWeather, hasOpenNapper, hasOpenPstryk]);
  const toggle = (id: string) => {
    const device = home.devices.find((item) => item.id === id);
    if (device && online) {
      home.update(id, { on: !device.on });
    }
  };
  const { getNapperLogs: fetchNapperLogs, runNapperCommands: execNapperCommands } = dashboard;
  const runNapperCommands = useCallback(
    async (commands: readonly NapperCommand[]) => {
      try {
        await execNapperCommands(commands);
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Home Assistant request failed.');
        throw error;
      }
    },
    [execNapperCommands, notify],
  );
  const runNapperAction = useCallback(
    (command: NapperCommand) => runNapperCommands([command]),
    [runNapperCommands],
  );
  const loadNapperLogs = useCallback(
    () => fetchNapperLogs(config.timeZone),
    [config.timeZone, fetchNapperLogs],
  );
  const refresh = () => {
    dashboard.refresh();
    home.refresh();
    climate.refresh();
  };
  const connectionReady =
    dashboard.ready &&
    (home.updatedAt !== null || dashboard.resolved.cards.length === 0) &&
    (climate.updatedAt !== null || dashboard.resolved.climates.length === 0);
  const connectionMessage = online
    ? home.error ||
      climate.error ||
      dashboard.error ||
      (connectionReady ? 'Connected to Home Assistant' : 'Connecting to Home Assistant…')
    : 'You’re offline. Controls will reconnect when the network returns.';
  const connectionProblem = !online || Boolean(home.error || climate.error || dashboard.error);
  const staleness = connectionProblem
    ? describeStaleness(staleSince([dashboard, home, climate]), now)
    : null;
  const hideViewSwitcher = Boolean(config.theme?.hideViewSwitcher);
  return (
    <LanguageProvider language={preferences.language}>
      {toast.visible && <Toast message={translateMessage(toast.message, t)} visible />}
      <main
        class={styles.mainContent}
        data-compact={config.theme?.compact ? '' : undefined}
        data-hide-view-switcher={hideViewSwitcher ? '' : undefined}
        aria-hidden={showingModal || undefined}
      >
        <header
          class={`${styles.dashboardHeader} ${hideViewSwitcher ? styles.headerInline : ''}`}
          data-testid="dashboard-header"
        >
          {hideViewSwitcher ? (
            <>
              <h1 class={styles.srOnly}>{page.title}</h1>
              {page.badges.length > 0 && (
                <div class={styles.headerBadges}>
                  <SensorBadges
                    badges={page.badges}
                    readings={dashboard.readings}
                    online={online}
                    inline
                  />
                </div>
              )}
            </>
          ) : (
            <DashboardPicker
              pages={config.views}
              selected={page.id}
              onSelect={(id) => setPreferences((previous) => ({ ...previous, page: id }))}
            />
          )}
          <div class={styles.headerActions}>
            <IconButton
              label={t('Settings')}
              onClick={() => setModal({ kind: 'settings' })}
              className={styles.settingsButton}
            >
              <span
                class={`${styles.connectionDot} ${connectionProblem ? styles.connectionProblem : connectionReady ? styles.connectionReady : ''}`}
                aria-hidden="true"
              />
              <Icon name="more" />
            </IconButton>
          </div>
        </header>
        {!hideViewSwitcher && (
          <SensorBadges badges={page.badges} readings={dashboard.readings} online={online} />
        )}
        {connectionProblem && (
          <button
            type="button"
            class={styles.connectionNotice}
            onClick={() => setModal({ kind: 'settings' })}
          >
            {online ? t('Connection needs attention') : t('Offline')}
            {staleness ? ` · ${t(staleness.key, staleness.values)}` : ''} · {t('Open Settings')}
          </button>
        )}
        <DashboardCards
          view={page}
          devices={home.devices}
          climates={climate.climates}
          onClimateChange={climate.update}
          readings={dashboard.readings}
          forecasts={dashboard.forecasts}
          online={online}
          ready={dashboard.ready}
          now={now}
          timeZone={config.timeZone}
          onToggle={toggle}
          onActivate={home.activate}
          onNapperAction={runNapperAction}
          onNapperDetails={({ entityId, index, sectionId }) => {
            setModal({ entityId, index, kind: 'napper', sectionId });
          }}
          onPstrykDetails={({ entityId, index, sectionId }) => {
            setModal({ entityId, index, kind: 'pstryk', sectionId });
          }}
          onDetails={(id, sectionId) => {
            const device = home.devices.find((item) => item.id === id);

            if (device && hasLightControls(device)) {
              setModal({ deviceId: id, kind: 'light', sectionId });
            } else {
              toggle(id);
            }
          }}
          onWeatherDetails={({ entityId, index, sectionId }) => {
            setModal({ entityId, index, kind: 'weather', sectionId });
          }}
        />
      </main>
      {openDevice && (
        <LightModal
          device={openDevice}
          disabled={!online}
          onToggle={() => toggle(openDevice.id)}
          onBrightness={(value) => home.update(openDevice.id, { brightness: value }, 250)}
          onColor={(value) => home.update(openDevice.id, { color: value }, 250)}
          onColorTemp={(kelvin) => home.update(openDevice.id, { colorTempKelvin: kelvin }, 250)}
          onRestore={(desired) => home.update(openDevice.id, desired)}
          onClose={closeModal}
        />
      )}
      {openWeather && (
        <WeatherModal
          title={openWeather.card.defaultTitle ? t('Current weather') : openWeather.card.name}
          eyebrow={modalEyebrow(page.title, openWeather.sectionTitle)}
          entityId={openWeather.card.entity}
          entity={reading(openWeather.card.entity)}
          hourlyForecast={dashboard.forecasts[forecastKey(openWeather.card.entity, 'hourly')]}
          dailyForecast={dashboard.forecasts[forecastKey(openWeather.card.entity, 'daily')]}
          online={online}
          now={now}
          timeZone={config.timeZone}
          onLoadForecast={dashboard.loadForecast}
          onClose={closeModal}
        />
      )}
      {openNapper && (
        <NapperModal
          title={openNapper.card.name}
          eyebrow={modalEyebrow(page.title, openNapper.sectionTitle)}
          sleepingEntity={reading(openNapper.card.entity)}
          currentNapEntity={reading(openNapper.card.currentNap)}
          nextNapEntity={reading(openNapper.card.nextNap)}
          nextBedtimeEntity={reading(openNapper.card.nextBedtime)}
          lastBedtimeEntity={reading(openNapper.card.lastBedtime)}
          lastWakeUpEntity={reading(openNapper.card.lastWakeUp)}
          expectedDurationEntity={reading(openNapper.card.expectedDuration)}
          expectedEndTimeEntity={reading(openNapper.card.expectedEndTime)}
          online={online}
          ready={dashboard.ready}
          disabled={!online}
          now={now}
          timeZone={config.timeZone}
          onClose={closeModal}
          onRunCommands={runNapperCommands}
          onLoadLogs={loadNapperLogs}
        />
      )}
      {openPstryk && (
        <EnergyModal
          title={openPstryk.card.defaultTitle ? t('Energy') : openPstryk.card.name}
          eyebrow={modalEyebrow(page.title, openPstryk.sectionTitle)}
          buyEntity={reading(openPstryk.card.entity)}
          sellEntity={reading(openPstryk.card.sellPrice)}
          nextEntity={reading(openPstryk.card.nextPrice)}
          scheduleEntity={reading(openPstryk.card.schedule)}
          sellScheduleEntity={reading(openPstryk.card.sellSchedule)}
          usageEntity={reading(openPstryk.card.usage)}
          monthlyAvgEntity={reading(openPstryk.card.monthlyAvg)}
          dailyBalanceEntity={reading(openPstryk.card.dailyBalance)}
          monthlyBalanceEntity={reading(openPstryk.card.monthlyBalance)}
          hasUsageConfig={Boolean(openPstryk.card.usage)}
          online={online}
          now={now}
          timeZone={config.timeZone}
          onClose={closeModal}
        />
      )}
      {modal?.kind === 'settings' && (
        <Modal title={t('Settings')} closeLabel={t('Close settings')} onClose={closeModal}>
          <Settings
            language={preferences.language}
            onLanguage={(language) => setPreferences((previous) => ({ ...previous, language }))}
            appearance={preferences.appearance}
            onAppearance={(appearance) =>
              setPreferences((previous) => ({ ...previous, appearance }))
            }
            views={hideViewSwitcher ? config.views : undefined}
            selectedView={page.id}
            onSelectView={(id) => {
              setPreferences((previous) => ({ ...previous, page: id }));
              closeModal();
            }}
            connection={translateMessage(connectionMessage, t)}
            online={online}
            onRefresh={refresh}
            sunAvailable={sun === 'above_horizon' || sun === 'below_horizon'}
            storageError={storageError}
            onHardReload={hardReload}
            accessMode={mode}
            configRevision={revision}
            dashboardDocument={dashboardDocument}
            onConfigPublished={onConfigPublished}
            canLogout={pinEnabled}
            onRequestUnregister={() => setModal({ kind: 'settings', confirmingUnregister: true })}
          >
            <ConnectedDataSources
              view={page}
              sunEntityId={config.sun}
              devices={home.devices}
              climates={climate.climates}
              readings={dashboard.readings}
            />
          </Settings>
        </Modal>
      )}
      {modal?.kind === 'settings' && modal.confirmingUnregister && (
        <ConfirmDialog
          title={t('Unregister device?')}
          description={t(
            'This tablet will return to the registration screen and need a new code from administration.',
          )}
          confirmLabel={t('Unregister')}
          cancelLabel={t('Cancel')}
          closeLabel={t('Close')}
          tone="danger"
          onCancel={() => setModal({ kind: 'settings' })}
          onConfirm={() => {
            setModal(null);
            window.dispatchEvent(new Event('everdash-lock'));
          }}
        />
      )}
    </LanguageProvider>
  );
}
