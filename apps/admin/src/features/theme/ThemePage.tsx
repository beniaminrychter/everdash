import * as m from '@everdash/ui/i18n/paraglide/messages.js';
import { useDraft } from '@/app/DraftContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

export function ThemePage() {
  const { state, dispatch } = useDraft();
  const compact = Boolean(state.document.theme?.compact);
  const hideViewSwitcher = Boolean(state.document.theme?.hideViewSwitcher);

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
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="theme-hide-view-switcher">
                {m.admin_theme_hide_view_switcher_label()}
              </Label>
              <p className="text-muted-foreground text-sm">
                {m.admin_theme_hide_view_switcher_hint()}
              </p>
            </div>
            <Switch
              id="theme-hide-view-switcher"
              checked={hideViewSwitcher}
              onCheckedChange={(checked) =>
                dispatch({
                  type: 'update-home',
                  home: { theme: { hideViewSwitcher: checked || undefined } },
                })
              }
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
