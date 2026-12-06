import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import * as m from '@everdash/ui/i18n/paraglide/messages.js';
import { useDraft } from '@/app/DraftContext';
import { CanvasIsland } from './CanvasIsland';
import { itemPreviewDocument } from './itemPreviewDocument';

const ignoreMessage = () => undefined;

/** The width of the row the tablet lays cards out in, so a card's size (1/4, 1/2, 1/1) shows. */
const stageWidth = 720;

type PreviewState = 'live' | 'on' | 'off' | 'unavailable';

function previewStateLabel(state: PreviewState): string {
  switch (state) {
    case 'live': {
      return m.admin_editor_state_live();
    }

    case 'on': {
      return m.admin_editor_state_on();
    }

    case 'off': {
      return m.admin_editor_state_off();
    }

    default: {
      return m.admin_editor_state_unavailable();
    }
  }
}

/** What each choice shows, by the kind of entity. Domains not listed offer Live and Unavailable. */
const forcedValues: Record<string, Partial<Record<PreviewState, string>>> = {
  light: { on: 'on', off: 'off' },
  switch: { on: 'on', off: 'off' },
  input_boolean: { on: 'on', off: 'off' },
  climate: { on: 'heat', off: 'off' },
};

const noValues: Partial<Record<PreviewState, string>> = {};

/** Rendered preview items whose width determines whether horizontal scrolling is needed. */
const previewItems = '[style*="grid-column"], [data-sensor]';

/**
 * A tablet-width row inside a scrollable area, so a card's share of the row (1/4, 1/2, 1/1) is
 * shown at its natural size without scaling. Trailing empty columns of the 12-column row are
 * trimmed so horizontal scrolling appears only when the item itself overflows the pane.
 */
function PreviewStage({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const [contentWidth, setContentWidth] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const content = stage.current;

    if (!content) {
      return;
    }

    const measure = () => {
      const canvas = content.querySelector('[data-canvas-preview]');

      if (!canvas) {
        setContentWidth(undefined);

        return;
      }

      const box = content.getBoundingClientRect();
      const main = canvas.querySelector('main');
      const paddingRight = main ? getComputedStyle(main).paddingRight : '';
      const padRight = paddingRight.endsWith('px') ? Number(paddingRight.slice(0, -2)) || 0 : 0;
      let needed = 0;

      for (const item of canvas.querySelectorAll(previewItems)) {
        needed = Math.max(needed, item.getBoundingClientRect().right - box.left);
      }

      setContentWidth(needed > 0 ? Math.min(stageWidth, Math.ceil(needed + padRight)) : undefined);
    };

    measure();

    const resized = new ResizeObserver(measure);
    const changed = new MutationObserver(measure);

    resized.observe(content);
    // A change of size moves a card's grid span without resizing the stage itself.
    changed.observe(content, {
      attributes: true,
      attributeFilter: ['style', 'class'],
      childList: true,
      subtree: true,
    });

    return () => {
      resized.disconnect();
      changed.disconnect();
    };
  }, []);

  return (
    <div data-preview-scroll="" className="min-h-0 min-w-0 overflow-auto">
      <div
        className="min-w-full overflow-hidden"
        style={contentWidth === undefined ? undefined : { width: contentWidth }}
      >
        <div
          ref={stage}
          style={{ '--preview-stage-width': `${stageWidth}px` } as CSSProperties}
          className="[&_[data-testid=empty-view]]:hidden [&:has([data-canvas-preview])]:w-[var(--preview-stage-width)] [&:not(:has([data-canvas-preview]))]:p-5"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** The card, badge or section being edited, drawn by the real tablet canvas without editor chrome. */
export function ItemPreview() {
  const { state } = useDraft();
  const [shown, setShown] = useState<PreviewState>('live');
  const document = useMemo(
    () => itemPreviewDocument(state.document, state.viewId, state.selection),
    [state.document, state.viewId, state.selection],
  );
  const item = document?.views[0]?.cards?.[0] ?? document?.views[0]?.badges?.[0];
  const entity = item && 'entity' in item && item.entity ? item.entity : undefined;
  const domain = entity?.split('.')[0] ?? '';
  const values = forcedValues[domain] ?? noValues;
  const choices: PreviewState[] = [
    'live',
    ...(['on', 'off'] as const).filter((choice) => values[choice] !== undefined),
    'unavailable',
  ];
  const forcedStates = useMemo(() => {
    if (!entity || shown === 'live') {
      return undefined;
    }

    return { [entity]: shown === 'unavailable' ? 'unavailable' : (values[shown] ?? 'unavailable') };
  }, [entity, shown, values]);

  if (!document) {
    return null;
  }

  return (
    <div className="flex min-h-0 flex-col">
      <div className="shrink-0 px-5 pt-5 text-xs font-medium text-slate-600">
        {m.admin_editor_preview()}
      </div>
      <PreviewStage>
        <CanvasIsland
          document={document}
          viewId={state.viewId}
          generation={state.generation}
          readOnly
          forcedStates={forcedStates}
          onMessage={ignoreMessage}
        />
      </PreviewStage>
      {entity && (
        <fieldset className="flex shrink-0 flex-wrap items-center gap-2 px-5 pt-2 pb-5">
          <legend className="sr-only">{m.admin_editor_preview_state()}</legend>
          <span className="text-xs text-slate-600" aria-hidden="true">
            {m.admin_editor_show_as()}
          </span>
          <div className="flex rounded-lg bg-slate-300/70 p-0.5">
            {choices.map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={shown === choice}
                className={`rounded-md px-3 py-1 text-xs font-medium text-slate-800 ${
                  shown === choice ? 'bg-white shadow-sm' : ''
                }`}
                onClick={() => setShown(choice)}
              >
                {previewStateLabel(choice)}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
