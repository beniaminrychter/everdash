import { useEffect, useState } from 'react';
import { ChevronDownIcon, RotateCcwIcon, ZapIcon } from 'lucide-react';
import type { PstrykConfig } from '@everdash/contracts/config/types';
import * as m from '@everdash/ui/i18n/paraglide/messages.js';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { api } from '@/lib/api';
import type { EntityOption } from '@/lib/api';
import { cn } from '@/lib/utils';
import { EntityCombobox } from './EntityCombobox';
import { InspectorField } from './InspectorPanel';
import {
  PSTRYK_AUTO_FIELDS,
  applyPstrykPreset,
  discoverPstrykPresets,
  hasPstrykOverrides,
} from './pstrykDiscovery';
import type { PstrykAutoField, PstrykPreset } from './pstrykDiscovery';

interface PstrykEntityFieldsProps {
  card: PstrykConfig;
  entityInvalid: boolean;
  onChange: (next: PstrykConfig) => void;
}

const customValue = '__custom__';

function optionalSensorLabels(): readonly (readonly [PstrykAutoField, string])[] {
  return [
    ['sellPrice', m.admin_inspector_pstryk_sell_price()],
    ['nextPrice', m.admin_inspector_pstryk_next_price()],
    ['schedule', m.admin_inspector_pstryk_schedule()],
    ['sellSchedule', m.admin_inspector_pstryk_sell_schedule()],
    ['monthlyAvg', m.admin_inspector_pstryk_monthly_avg()],
    ['dailyBalance', m.admin_inspector_pstryk_daily_balance()],
    ['monthlyBalance', m.admin_inspector_pstryk_monthly_balance()],
  ];
}

function configuredEntityCount(card: PstrykConfig): number {
  let count = card.entity ? 1 : 0;

  for (const field of PSTRYK_AUTO_FIELDS) {
    if (card[field]) {
      count += 1;
    }
  }

  return count;
}

export function PstrykEntityFields({ card, entityInvalid, onChange }: PstrykEntityFieldsProps) {
  const [presets, setPresets] = useState<PstrykPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overridesOpen, setOverridesOpen] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadPstryk() {
      setLoading(true);

      try {
        const [pstrykResult, buyPriceResult] = await Promise.all([
          api.getEntities('pstryk', 'sensor'),
          api.getEntities('current_buy_price', 'sensor'),
        ]);
        const sensorMap = new Map<string, EntityOption>();

        for (const result of [pstrykResult, buyPriceResult]) {
          for (const item of result.entities) {
            sensorMap.set(item.entityId, item);
          }
        }

        const discovered = discoverPstrykPresets([...sensorMap.values()]);

        if (active) {
          setPresets(discovered);
          setError('');

          if (discovered.length === 0) {
            setOverridesOpen(true);
          }
        }
      } catch (error) {
        if (active) {
          setPresets([]);
          setError(error instanceof Error ? error.message : m.admin_entity_search_failed());
          setOverridesOpen(true);
        }
      }

      if (active) {
        setLoading(false);
      }
    }

    void loadPstryk();

    return () => {
      active = false;
    };
  }, []);

  const selectedPreset = presets.find((item) => item.entity === card.entity);
  const overridden = hasPstrykOverrides(card, selectedPreset);
  const linkedCount = configuredEntityCount(card);
  const selectValue = selectedPreset ? selectedPreset.entity : card.entity ? customValue : '';
  const showOverrides = overridesOpen || entityInvalid;
  const sensorFields = optionalSensorLabels();

  const patchField = (updates: Record<string, unknown>) => {
    onChange({ ...card, ...updates } as PstrykConfig);
  };

  let integrationHint: string | undefined;

  if (error) {
    integrationHint = error;
  } else if (!loading && presets.length === 0) {
    integrationHint = m.admin_inspector_pstryk_no_integration();
  } else if (selectedPreset && !overridden) {
    integrationHint = m.admin_inspector_pstryk_auto_linked({
      count: String(selectedPreset.matchedCount),
    });
  } else if (selectedPreset && overridden) {
    integrationHint = m.admin_inspector_pstryk_custom_overrides_hint();
  }

  return (
    <div className="space-y-3">
      <InspectorField
        label={m.admin_inspector_pstryk_integration()}
        htmlFor="card-pstryk-preset"
        hint={integrationHint}
        error={
          entityInvalid && !showOverrides
            ? m.admin_inspector_choose_domain_entity({ domains: 'sensor' })
            : undefined
        }
      >
        <Select
          value={selectValue}
          disabled={loading || presets.length === 0}
          onValueChange={(value) => {
            const preset = presets.find((item) => item.entity === value);

            if (preset) {
              onChange(applyPstrykPreset(card, preset, selectedPreset));
            }
          }}
        >
          <SelectTrigger id="card-pstryk-preset" className="w-full">
            <SelectValue
              placeholder={
                loading
                  ? m.admin_inspector_pstryk_detecting()
                  : presets.length > 0
                    ? m.admin_inspector_pstryk_choose()
                    : m.admin_inspector_pstryk_manual_only()
              }
            >
              {selectedPreset ? (
                <span className="flex items-center gap-2">
                  <ZapIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{selectedPreset.name}</span>
                </span>
              ) : selectValue === customValue ? (
                <span>{m.admin_inspector_pstryk_custom_selection()}</span>
              ) : null}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {presets.map((preset) => (
              <SelectItem key={preset.entity} value={preset.entity} textValue={preset.name}>
                <ZapIcon className="size-4 shrink-0" aria-hidden="true" />
                <span className="flex flex-col">
                  <span>{preset.name}</span>
                  <span className="text-muted-foreground text-xs">
                    {m.admin_inspector_pstryk_matched_count({ count: String(preset.matchedCount) })}
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </InspectorField>

      <InspectorField
        label={m.admin_inspector_pstryk_usage()}
        htmlFor="card-usage"
        hint={m.admin_inspector_pstryk_usage_hint()}
      >
        <EntityCombobox
          id="card-usage"
          value={card.usage ?? ''}
          domain="sensor"
          clearable
          onChange={(next) => patchField({ usage: next || undefined })}
        />
      </InspectorField>

      <div className="rounded-lg border">
        <button
          type="button"
          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-medium"
          aria-expanded={showOverrides}
          onClick={() => setOverridesOpen((open) => !open)}
        >
          <span>{m.admin_inspector_pstryk_overrides()}</span>
          <span className="flex items-center gap-2">
            {overridden ? (
              <Badge variant="secondary" className="text-[11px]">
                {m.admin_inspector_pstryk_custom_badge()}
              </Badge>
            ) : linkedCount > 0 ? (
              <Badge variant="outline" className="font-mono text-[11px]">
                {`${linkedCount}/8`}
              </Badge>
            ) : null}
            <ChevronDownIcon
              className={cn(
                'text-muted-foreground size-4 transition-transform',
                showOverrides && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </span>
        </button>

        {showOverrides && (
          <div className="space-y-4 border-t px-3 py-3">
            <InspectorField
              label={m.admin_inspector_pstryk_buy_price()}
              htmlFor="card-entity"
              error={
                entityInvalid
                  ? m.admin_inspector_choose_domain_entity({ domains: 'sensor' })
                  : undefined
              }
            >
              <EntityCombobox
                id="card-entity"
                value={card.entity}
                domain="sensor"
                onChange={(next) => patchField({ entity: next })}
              />
            </InspectorField>

            {sensorFields.map(([field, label]) => (
              <InspectorField key={field} label={label} htmlFor={`card-${field}`}>
                <EntityCombobox
                  id={`card-${field}`}
                  value={card[field] ?? ''}
                  domain="sensor"
                  clearable
                  onChange={(next) => patchField({ [field]: next || undefined })}
                />
              </InspectorField>
            ))}

            {selectedPreset && overridden && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => onChange(applyPstrykPreset(card, selectedPreset, selectedPreset))}
              >
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                {m.admin_inspector_pstryk_reset_detected()}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
