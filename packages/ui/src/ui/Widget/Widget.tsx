import type { ComponentChildren } from 'preact';
import styles from './Widget.module.css';

interface WidgetProps {
  title: string;
  titleId: string;
  headerAction?: ComponentChildren;
  className?: string;
  /** Keeps the title as the card's accessible name but takes no room for it. */
  hideTitle?: boolean;
  onClick?: (event: MouseEvent) => void;
  onMouseDown?: (event: MouseEvent) => void;
  onTouchStart?: (event: TouchEvent) => void;
  onTouchMove?: (event: TouchEvent) => void;
  children: ComponentChildren;
}

export function Widget({
  title,
  titleId,
  headerAction,
  className,
  hideTitle = false,
  onClick,
  onMouseDown,
  onTouchStart,
  onTouchMove,
  children,
}: WidgetProps) {
  const classes = [styles.widget, className].filter(Boolean).join(' ');

  return (
    // Optional click handlers are paired with an explicit keyboard-focusable button inside the caller.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <section
      class={classes}
      aria-labelledby={titleId}
      onClick={onClick}
      onMouseDown={onMouseDown}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
    >
      <div class={hideTitle ? `${styles.header} ${styles.titleless}` : styles.header}>
        <h2 id={titleId} class={hideTitle ? styles.hiddenTitle : undefined}>
          {title}
        </h2>
        {headerAction}
      </div>
      {children}
    </section>
  );
}
