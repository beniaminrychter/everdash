import * as m from '@everdash/ui/i18n/paraglide/messages.js';
import type { HeaderStyle } from '@everdash/contracts/config/types';
import { useDraft } from '@/app/DraftContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface HeaderOption {
  value: HeaderStyle;
  label: () => string;
  description: () => string;
}

const headerOptions: readonly HeaderOption[] = [
  {
    value: 'default',
    label: () => m.admin_theme_header_default_label(),
    description: () => m.admin_theme_header_default_hint(),
  },
  {
    value: 'inline',
    label: () => m.admin_theme_header_inline_label(),
    description: () => m.admin_theme_header_inline_hint(),
  },
  {
    value: 'tabs',
    label: () => m.admin_theme_header_tabs_label(),
    description: () => m.admin_theme_header_tabs_hint(),
  },
  {
    value: 'status',
    label: () => m.admin_theme_header_status_label(),
    description: () => m.admin_theme_header_status_hint(),
  },
];

function HeaderPreview({ style }: { style: HeaderStyle }) {
  if (style === 'default') {
    return (
      <div className="bg-muted/60 space-y-1.5 rounded-md border p-2.5" aria-hidden="true">
        <div className="flex items-center justify-between">
          <span className="bg-foreground/70 h-2.5 w-14 rounded-sm" />
          <span className="bg-foreground/25 size-3 rounded-full" />
        </div>
        <div className="flex items-center gap-1">
          <span className="bg-foreground/20 h-2 w-10 rounded-full" />
          <span className="bg-foreground/20 h-2 w-10 rounded-full" />
        </div>
      </div>
    );
  }

  if (style === 'inline') {
    return (
      <div className="bg-muted/60 rounded-md border p-2.5" aria-hidden="true">
        <div className="flex items-center gap-1.5">
          <span className="bg-foreground/70 h-2.5 w-11 rounded-sm" />
          <span className="bg-foreground/20 h-2 w-9 rounded-full" />
          <span className="bg-foreground/20 h-2 w-9 rounded-full" />
          <span className="bg-foreground/25 ml-auto size-3 rounded-full" />
        </div>
      </div>
    );
  }

  if (style === 'tabs') {
    return (
      <div className="bg-muted/60 rounded-md border p-2.5" aria-hidden="true">
        <div className="flex items-center gap-1">
          <span className="bg-foreground/70 h-2.5 w-8 rounded-full" />
          <span className="bg-foreground/25 h-2.5 w-8 rounded-full" />
          <span className="bg-foreground/20 ml-1 h-2 w-8 rounded-full" />
          <span className="bg-foreground/25 ml-auto size-3 rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-muted/60 rounded-md border p-2.5" aria-hidden="true">
      <div className="flex items-center gap-1.5">
        <span className="bg-foreground/70 h-2.5 w-10 rounded-sm" />
        <span className="bg-foreground/20 h-2 w-8 rounded-full" />
        <span className="bg-foreground/45 ml-auto h-2 w-10 rounded-sm" />
        <span className="bg-foreground/25 size-3 rounded-full" />
      </div>
    </div>
  );
}

export function ThemePage() {
  const { state, dispatch } = useDraft();
  const compact = Boolean(state.document.theme?.compact);
  const headerStyle: HeaderStyle = state.document.theme?.headerStyle ?? 'default';

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{m.admin_theme_layout_title()}</CardTitle>
          <CardDescription>{m.admin_theme_layout_description()}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="theme-compact">{m.admin_theme_compact_label()}</Label>
              <p className="text-muted-foreground text-sm">{m.admin_theme_compact_hint()}</p>
            </div>
            <Switch
              id="theme-compact"
              checked={compact}
              onCheckedChange={(checked) =>
                dispatch({
                  type: 'update-home',
                  home: { theme: { compact: checked || undefined } },
                })
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{m.admin_theme_header_title()}</CardTitle>
          <CardDescription>{m.admin_theme_header_description()}</CardDescription>
        </CardHeader>
        <CardContent>
          <fieldset
            className="grid gap-3 border-0 p-0 sm:grid-cols-2"
            aria-label={m.admin_theme_header_title()}
          >
            {headerOptions.map((option) => {
              const selected = headerStyle === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  className={cn(
                    'flex flex-col gap-2.5 rounded-lg border p-3 text-left transition-colors',
                    selected
                      ? 'border-primary bg-primary/5 ring-primary/20 ring-2'
                      : 'border-border hover:bg-muted/40',
                  )}
                  onClick={() =>
                    dispatch({
                      type: 'update-home',
                      home: { theme: { headerStyle: option.value } },
                    })
                  }
                >
                  <HeaderPreview style={option.value} />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium">{option.label()}</div>
                    <p className="text-muted-foreground text-xs">{option.description()}</p>
                  </div>
                </button>
              );
            })}
          </fieldset>
        </CardContent>
      </Card>
    </div>
  );
}
