import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { useI18n, translateMessage } from '@everdash/ui/i18n/index';
import { Disclosure } from '@everdash/ui/ui/Disclosure/Disclosure';
import type { Language } from '@everdash/ui/i18n/index';
import type { Appearance } from '../../data/preferences';
import { About } from '../About/About';
import { ConfigurationEditor } from '../../../configuration/components/ConfigurationEditor/ConfigurationEditor';
import type { DashboardDocument } from '@everdash/contracts/config/types';
import type { RuntimeSnapshot } from '../../../configuration/data/api';
import styles from './Settings.module.css';

interface Props {
  appearance: Appearance;
  onAppearance: (mode: Appearance) => void;
  language: Language;
  onLanguage: (language: Language) => void;
  views?: readonly { id: string; title: string }[];
  selectedView?: string;
  onSelectView?: (id: string) => void;
  connection: string;
  online: boolean;
  onRefresh: () => void;
  sunAvailable: boolean;
  storageError: boolean;
  onHardReload: () => Promise<void>;
  accessMode: 'direct' | 'management';
  configRevision: string;
  dashboardDocument: DashboardDocument;
  onConfigPublished: (snapshot: RuntimeSnapshot) => void;
  canLogout: boolean;
  onRequestUnregister: () => void;
  children?: ComponentChildren;
}
export function Settings({
  appearance,
  onAppearance,
  language,
  onLanguage,
  views,
  selectedView,
  onSelectView,
  connection,
  online,
  onRefresh,
  sunAvailable,
  storageError,
  onHardReload,
  accessMode,
  configRevision,
  dashboardDocument,
  onConfigPublished,
  canLogout,
  onRequestUnregister,
  children,
}: Props) {
  const { t } = useI18n();
  const [reloading, setReloading] = useState(false);
  const [reloadError, setReloadError] = useState<string | null>(null);
  const reload = async () => {
    if (reloading) {
      return;
    }
    setReloading(true);
    setReloadError(null);
    try {
      await onHardReload();
    } catch (error) {
      setReloadError(error instanceof Error ? error.message : 'Hard reload failed. Please retry.');
      setReloading(false);
    }
  };
  const modes = [
    { label: t('Auto'), value: 'auto' },
    { label: t('Light'), value: 'light' },
    { label: t('Dark'), value: 'dark' },
  ] as const;
  return (
    <div class={styles.settings}>
      {views && views.length > 0 && onSelectView && (
        <>
          <h3>{t('View')}</h3>
          <fieldset class={styles.views} aria-label={t('Dashboard selection')}>
            {views.map((view) => (
              <button
                key={view.id}
                type="button"
                class={styles.viewOption}
                aria-pressed={view.id === selectedView}
                onClick={() => onSelectView(view.id)}
              >
                <span>{view.title}</span>
                <span class={styles.viewCheck} aria-hidden="true">
                  {view.id === selectedView ? '✓' : ''}
                </span>
              </button>
            ))}
          </fieldset>
        </>
      )}
      <h3>{t('Language')}</h3>
      <fieldset class={styles.modes} aria-label={t('Language')}>
        <div class={styles.modeOptions}>
          {(['en', 'pl'] as const).map((value) => (
            <button
              key={value}
              type="button"
              lang={value}
              aria-pressed={language === value}
              onClick={() => onLanguage(value)}
            >
              {value === 'pl' ? 'Polski' : 'English'}
            </button>
          ))}
        </div>
      </fieldset>
      <h3>{t('Appearance')}</h3>
      <fieldset class={styles.modes} aria-label={t('Appearance')}>
        <div class={styles.modeOptions}>
          {modes.map((mode) => (
            <button
              key={mode.value}
              type="button"
              aria-pressed={mode.value === appearance}
              onClick={() => onAppearance(mode.value)}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </fieldset>
      <p>
        {appearance === 'auto'
          ? sunAvailable
            ? t('Light at sunrise. Dark at sunset. Uses your Home Assistant sun state.')
            : t('Sun state unavailable. Auto follows this device’s appearance until it reconnects.')
          : appearance === 'dark'
            ? t('Always use dark appearance.')
            : t('Always use light appearance.')}
      </p>
      {storageError && (
        <p role="alert">
          {t('Preferences could not be saved on this device. They will reset after reopening.')}
        </p>
      )}
      <h3>Home Assistant</h3>
      <output aria-label={t('Home Assistant connection')} aria-live="polite">
        {connection}
      </output>
      <p class={styles.url}>{t('Connected through EverDash')}</p>
      <button type="button" class={styles.refresh} disabled={!online} onClick={onRefresh}>
        {t('Refresh')}
      </button>
      {accessMode === 'management' && (
        <>
          <h3>{t('Dashboard configuration')}</h3>
          <ConfigurationEditor
            initial={{ revision: configRevision, config: dashboardDocument }}
            onPublished={onConfigPublished}
          />
        </>
      )}
      <h3>{t('App')}</h3>
      <button type="button" class={styles.refresh} disabled={!online || reloading} onClick={reload}>
        {reloading ? t('Reloading…') : t('Hard reload app')}
      </button>
      <p>
        {t(
          'Download the latest version and reset the app’s offline cache. Your dashboard and appearance stay saved.',
        )}
      </p>
      {reloadError && <p role="alert">{translateMessage(reloadError, t)}</p>}
      <Disclosure summary={t('Installation & about')}>
        <About />
      </Disclosure>
      {children}
      {canLogout && (
        <div class={styles.unregisterSection}>
          <button type="button" class={styles.unregisterButton} onClick={onRequestUnregister}>
            {t('Unregister device')}
          </button>
        </div>
      )}
    </div>
  );
}
