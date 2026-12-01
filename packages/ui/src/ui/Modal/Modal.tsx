import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './Modal.module.css';

interface ModalProps {
  title: string;
  eyebrow?: string;
  closeLabel: string;
  onClose: () => void;
  hideHeader?: boolean;
  fullscreen?: boolean;
  className?: string;
  children: ComponentChildren;
}

export function Modal({
  title,
  eyebrow,
  closeLabel,
  onClose,
  hideHeader = false,
  fullscreen = false,
  className = '',
  children,
}: ModalProps) {
  const titleId = useId();
  const sheet = useRef<HTMLElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const close = useRef(onClose);
  const [scrolled, setScrolled] = useState(false);
  close.current = onClose;

  useLayoutEffect(() => {
    returnFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const controls = () =>
      [
        ...(sheet.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], summary, [tabindex="0"]',
        ) || []),
      ].filter(
        (element) =>
          element.getAttribute('tabindex') !== '-1' && element.getClientRects().length > 0,
      );
    const focusable = controls();
    (focusable?.[0] || sheet.current)?.focus();

    const handleKey = (event: KeyboardEvent) => {
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (dialogs.length > 0 && dialogs[dialogs.length - 1] !== sheet.current) {
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        close.current();
        return;
      }
      if (event.key !== 'Tab') {
        return;
      }
      const items = controls();
      if (!items?.length) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) {
        event.preventDefault();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
      if (returnFocus.current && document.contains(returnFocus.current)) {
        returnFocus.current.focus();
      }
    };
  }, []);

  return (
    // Escape and the close button provide keyboard dismissal; only direct backdrop clicks dismiss.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      class={`${styles.modalBackdrop} ${fullscreen ? styles.fullscreenBackdrop : ''}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        class={`${styles.sheet} ${fullscreen ? styles.fullscreenSheet : ''} ${className}`}
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby={hideHeader ? undefined : titleId}
        aria-label={hideHeader ? title : undefined}
        tabIndex={-1}
      >
        {!hideHeader && (
          <div
            class={`${styles.sheetHeaderWrap} ${fullscreen ? styles.fullscreenHeaderWrap : ''} ${scrolled ? styles.sheetHeaderScrolled : ''}`}
          >
            <div class={`${styles.sheetHeader} ${fullscreen ? styles.fullscreenInner : ''}`}>
              <div class={styles.sheetHeading}>
                {eyebrow && <span class={styles.sheetEyebrow}>{eyebrow}</span>}
                <h2 id={titleId}>{title}</h2>
              </div>
              <IconButton label={closeLabel} onClick={onClose} className={styles.roundButton}>
                <Icon name="close" />
              </IconButton>
            </div>
          </div>
        )}
        <div
          class={`${styles.sheetBody} ${hideHeader ? styles.sheetBodyNoHeader : ''} ${fullscreen ? styles.fullscreenBody : ''}`}
          data-testid="modal-body"
          onScroll={(event) => {
            const next = event.currentTarget.scrollTop > 0;
            setScrolled((current) => (current === next ? current : next));
          }}
        >
          <div class={fullscreen ? styles.fullscreenInner : undefined}>{children}</div>
        </div>
      </section>
    </div>
  );
}
