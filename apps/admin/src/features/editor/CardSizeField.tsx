import { cardSizes } from '@everdash/contracts/config/cardSize';
import type { CardSize } from '@everdash/contracts/config/cardSize';
import * as m from '@everdash/ui/i18n/paraglide/messages.js';
import { Button } from '@/components/ui/button';
import { InspectorField } from './InspectorPanel';

const sizeLabels: Record<CardSize, string> = { quarter: '1/4', half: '1/2', full: '1/1' };

interface CardSizeFieldProps {
  /** The size in effect, including the default of a card whose configuration leaves it unset. */
  value: CardSize;
  /** Supported sizes for this card; defaults to all three sizes. */
  sizes?: readonly CardSize[];
  onChange: (size: CardSize) => void;
}

/** How much of the row a widget card takes, for any widget card that supports a size. */
export function CardSizeField({ value, sizes = cardSizes, onChange }: CardSizeFieldProps) {
  return (
    <InspectorField label={m.admin_inspector_size()} hint={m.admin_inspector_size_hint()}>
      <fieldset
        className={sizes.length === 2 ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-3 gap-1.5'}
      >
        <legend className="sr-only">{m.admin_inspector_size()}</legend>
        {sizes.map((size) => {
          const selected = value === size;

          return (
            <Button
              key={size}
              type="button"
              aria-pressed={selected}
              variant={selected ? 'default' : 'outline'}
              size="sm"
              onClick={() => onChange(size)}
            >
              {sizeLabels[size]}
            </Button>
          );
        })}
      </fieldset>
    </InspectorField>
  );
}
