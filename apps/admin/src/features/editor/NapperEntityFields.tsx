import { useEffect, useState } from 'react';
import { BabyIcon, ChevronDownIcon, RotateCcwIcon } from 'lucide-react';
import type { NapperConfig } from '@everdash/contracts/config/types';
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
  NAPPER_SENSOR_FIELDS,
  applyBabyPreset,
  discoverNapperBabies,
  extractBabyQueryStem,
  hasNapperOverrides,
} from './napperDiscovery';
import type { NapperBabyPreset, NapperSensorField } from './napperDiscovery';

interface NapperEntityFieldsProps {
  card: NapperConfig;
  entityInvalid: boolean;
  onChange: (next: NapperConfig) => void;
}

const customValue = '__custom__';

function optionalSensorLabels(): readonly (readonly [NapperSensorField, string])[] {
  return [
    ['currentNap', m.admin_inspector_napper_current_nap()],
    ['nextNap', m.admin_inspector_napper_next_nap()],
    ['nextBedtime', m.admin_inspector_napper_next_bedtime()],
    ['lastBedtime', m.admin_inspector_napper_last_bedtime()],
    ['lastWakeUp', m.admin_inspector_napper_last_wake_up()],
    ['expectedDuration', m.admin_inspector_napper_expected_duration()],
    ['expectedEndTime', m.admin_inspector_napper_expected_end_time()],
  ];
}

function configuredEntityCount(card: NapperConfig): number {
  let count = card.entity ? 1 : 0;

  for (const field of NAPPER_SENSOR_FIELDS) {
    if (card[field]) {
      count += 1;
    }
  }

  return count;
}

export function NapperEntityFields({ card, entityInvalid, onChange }: NapperEntityFieldsProps) {
  const [presets, setPresets] = useState<NapperBabyPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overridesOpen, setOverridesOpen] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadBabies() {
      setLoading(true);

      try {
        const sleepingResult = await api.getEntities('sleeping', 'binary_sensor');
        const stems = [
          ...new Set(
            sleepingResult.entities
              .map((item) => extractBabyQueryStem(item.entityId))
              .filter((stem): stem is string => Boolean(stem)),
          ),
        ];

        const sensorResults = await Promise.all(
          stems.map((stem) => api.getEntities(stem, 'sensor')),
        );
        const sensorMap = new Map<string, EntityOption>();

        for (const result of sensorResults) {
          for (const item of result.entities) {
            sensorMap.set(item.entityId, item);
          }
        }

        const discovered = discoverNapperBabies(sleepingResult.entities, [...sensorMap.values()]);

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

    void loadBabies();

    return () => {
      active = false;
    };
  }, []);

  const selectedPreset = presets.find((item) => item.entity === card.entity);
  const overridden = hasNapperOverrides(card, selectedPreset);
  const linkedCount = configuredEntityCount(card);
  const selectValue = selectedPreset ? selectedPreset.entity : card.entity ? customValue : '';
  const showOverrides = overridesOpen || entityInvalid;
  const sensorFields = optionalSensorLabels();

  const patchField = (updates: Record<string, unknown>) => {
    onChange({ ...card, ...updates } as NapperConfig);
  };

  let babyHint: string | undefined;

  if (error) {
    babyHint = error;
  } else if (!loading && presets.length === 0) {
    babyHint = m.admin_inspector_napper_no_babies();
  } else if (selectedPreset && !overridden) {
    babyHint = m.admin_inspector_napper_auto_linked({ count: String(selectedPreset.matchedCount) });
  } else if (selectedPreset && overridden) {
    babyHint = m.admin_inspector_napper_custom_overrides_hint();
  }

  return (
    <div className="space-y-3">
      <InspectorField
        label={m.admin_inspector_napper_baby()}
        htmlFor="card-napper-baby"
        hint={babyHint}
        error={
          entityInvalid && !showOverrides
            ? m.admin_inspector_choose_domain_entity({ domains: 'binary_sensor' })
            : undefined
        }
      >
        <Select
          value={selectValue}
          disabled={loading || presets.length === 0}
          onValueChange={(value) => {
            const preset = presets.find((item) => item.entity === value);

            if (preset) {
              onChange(applyBabyPreset(card, preset, selectedPreset));
            }
          }}
        >
          <SelectTrigger id="card-napper-baby" className="w-full">
            <SelectValue
              placeholder={
                loading
                  ? m.admin_inspector_napper_detecting()
                  : presets.length > 0
                    ? m.admin_inspector_napper_choose_baby()
                    : m.admin_inspector_napper_manual_only()
              }
            >
              {selectedPreset ? (
                <span className="flex items-center gap-2">
                  <BabyIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{selectedPreset.name}</span>
                </span>
              ) : selectValue === customValue ? (
                <span>{m.admin_inspector_napper_custom_selection()}</span>
              ) : null}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {presets.map((preset) => (
              <SelectItem key={preset.entity} value={preset.entity} textValue={preset.name}>
                <BabyIcon className="size-4 shrink-0" aria-hidden="true" />
                <span className="flex flex-col">
                  <span>{preset.name}</span>
                  <span className="text-muted-foreground text-xs">
                    {m.admin_inspector_napper_matched_count({ count: String(preset.matchedCount) })}
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </InspectorField>

      <div className="rounded-lg border">
        <button
          type="button"
          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-medium"
          aria-expanded={showOverrides}
          onClick={() => setOverridesOpen((open) => !open)}
        >
          <span>{m.admin_inspector_napper_overrides()}</span>
          <span className="flex items-center gap-2">
            {overridden ? (
              <Badge variant="secondary" className="text-[11px]">
                {m.admin_inspector_napper_custom_badge()}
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
              label={m.admin_inspector_napper_sleeping_sensor()}
              htmlFor="card-entity"
              error={
                entityInvalid
                  ? m.admin_inspector_choose_domain_entity({ domains: 'binary_sensor' })
                  : undefined
              }
            >
              <EntityCombobox
                id="card-entity"
                value={card.entity}
                domain="binary_sensor"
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
                onClick={() => onChange(applyBabyPreset(card, selectedPreset, selectedPreset))}
              >
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                {m.admin_inspector_napper_reset_detected()}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
