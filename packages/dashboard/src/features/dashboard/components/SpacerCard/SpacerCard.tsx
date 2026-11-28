import * as m from '@everdash/ui/i18n/paraglide/messages.js';
import { useI18n } from '@everdash/ui/i18n/index';
import styles from './SpacerCard.module.css';

interface SpacerCardProps {
  editorMode?: boolean;
}

export function SpacerCard({ editorMode = false }: SpacerCardProps) {
  const { language } = useI18n();

  if (editorMode) {
    return (
      <div class={`${styles.spacer} ${styles.editorSpacer}`} data-spacer-card="editor">
        <span>{m.editor_spacer_label({}, { locale: language })}</span>
      </div>
    );
  }

  return <div class={styles.spacer} aria-hidden="true" data-spacer-card="tablet" />;
}
