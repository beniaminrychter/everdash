import {
  cardEntityDomains,
  hasCardEntity,
  isCardEntity,
} from '@everdash/contracts/config/cardDomains';
import type {
  CardConfig,
  DashboardDocument,
  SectionConfig,
  ViewConfig,
} from '@everdash/contracts/config/types';
import * as m from '@everdash/ui/i18n/paraglide/messages.js';

export type CardKind = CardConfig['type'];

export function moveItem<T>(items: readonly T[], index: number, offset: -1 | 1): T[] {
  const destination = index + offset;
  if (index < 0 || index >= items.length || destination < 0 || destination >= items.length) {
    return [...items];
  }
  const next = [...items];
  [next[index], next[destination]] = [next[destination], next[index]];
  return next;
}

export function createView(id: string, title: string): ViewConfig {
  return { id, title, cards: [], badges: [] };
}

/** A new empty section for the view, with an id no other section of the view uses. */
export function createSection(view: ViewConfig): SectionConfig {
  const taken = new Set((view.sections ?? []).map((section) => section.id));
  let id = `section-${Date.now().toString(36)}`;

  while (taken.has(id)) {
    id = `${id}-1`;
  }

  return { id, title: m.admin_default_new_section(), cards: [] };
}

function createCard(type: CardKind): CardConfig {
  switch (type) {
    case 'light': {
      return { type, entity: 'light.select_entity' };
    }
    case 'outlet': {
      return { type, entity: 'switch.select_entity' };
    }
    case 'climate': {
      return { type, entity: 'climate.select_entity' };
    }
    case 'weather': {
      return { type, entity: 'weather.select_entity' };
    }
    case 'clock': {
      return { type };
    }
    case 'spacer': {
      return { type };
    }
    case 'pstryk': {
      return { type, entity: 'sensor.select_entity' };
    }
    case 'value': {
      return { type, entity: 'sensor.select_entity' };
    }
    case 'toggle': {
      return { type, entity: 'input_boolean.select_entity' };
    }
    case 'scene': {
      return { type, entity: 'scene.select_entity' };
    }
    case 'napper': {
      return { type, entity: 'binary_sensor.select_entity' };
    }
    default: {
      throw new Error(`Unsupported card type: ${String(type)}`);
    }
  }
}

/** A card the user is still adding: an entity card starts with no entity chosen. */
export function createPendingCard(type: CardKind): CardConfig {
  const card = createCard(type);

  // The empty entity is deliberately invalid until one is picked.
  return hasCardEntity(card) ? ({ ...card, entity: '' } as unknown as CardConfig) : card;
}

/** The entity a card of this type shows in the preview until a real one is chosen. */
export function placeholderEntity(type: CardKind): string {
  const card = createCard(type);

  return hasCardEntity(card) ? card.entity : '';
}

/** Turns a card into another type, keeping its name and its entity when the new type accepts it. */
export function convertCard(card: CardConfig, type: CardKind): CardConfig {
  if (card.type === type) {
    return card;
  }

  const name = 'name' in card && card.name && type !== 'spacer' ? { name: card.name } : {};
  const newRow = card.newRow ? { newRow: true } : {};

  if (cardEntityDomains(type).length === 0) {
    return { ...createCard(type), ...name, ...newRow } as CardConfig;
  }

  const entity = hasCardEntity(card) && isCardEntity(type, card.entity) ? card.entity : '';

  return { ...createCard(type), entity, ...name, ...newRow } as CardConfig;
}

export function toDocument(value: DashboardDocument): DashboardDocument {
  return structuredClone(value);
}
