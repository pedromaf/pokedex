import { type TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';

import { evolutionTexts } from './evolution-text';

const t = ((key: string, options?: Record<string, unknown>) => {
  const short = key.replace('pokedex.evolution.', '');
  const values = Object.entries(options ?? {})
    .map(([name, value]) => `${name}=${value}`)
    .join(' ');
  return values ? `${short}(${values})` : short;
}) as unknown as TFunction;

const names = {
  species: (id: number) => `species-${id}`,
  type: (id: number) => `type-${id}`,
};

describe('evolutionTexts', () => {
  it('describes level, item and trade triggers with their modifiers', () => {
    expect(
      evolutionTexts(
        [
          { trigger: 'level-up', minLevel: 16 },
          { trigger: 'use-item', item: 'Thunder Stone' },
          { trigger: 'trade', heldItem: "King's Rock" },
          { trigger: 'level-up', minHappiness: 160, timeOfDay: 'night' },
          { trigger: 'trade', tradeSpecies: 588 },
        ],
        t,
        names,
      ),
    ).toEqual([
      'triggers.level(level=16)',
      'triggers.useItem(item=Thunder Stone)',
      "triggers.trade, modifiers.heldItem(item=King's Rock)",
      'triggers.levelUp, modifiers.happiness, modifiers.night',
      'triggers.trade, modifiers.tradeSpecies(species=species-588)',
    ]);
  });

  it('names the region a regional evolution needs', () => {
    expect(
      evolutionTexts([{ trigger: 'use-item', item: 'Thunder Stone', region: 'Alola' }], t, names),
    ).toEqual(['triggers.useItem(item=Thunder Stone), modifiers.region(region=Alola)']);
  });

  it('collapses conditions that read the same', () => {
    expect(
      evolutionTexts(
        [
          { trigger: 'spin', heldItem: 'Strawberry Sweet', timeOfDay: 'day' },
          { trigger: 'spin', heldItem: 'Love Sweet', timeOfDay: 'night' },
        ],
        t,
        names,
      ),
    ).toEqual(['triggers.spin']);
  });

  it('joins the locations of conditions that only differ by place', () => {
    expect(
      evolutionTexts(
        [
          { trigger: 'level-up', location: 'Eterna Forest' },
          { trigger: 'level-up', location: 'Route 20' },
          { trigger: 'use-item', item: 'Leaf Stone' },
        ],
        t,
        names,
      ),
    ).toEqual([
      'triggers.levelUp, modifiers.location(location=Eterna Forest / Route 20)',
      'triggers.useItem(item=Leaf Stone)',
    ]);
  });

  it('falls back to a generic text for unknown triggers', () => {
    expect(evolutionTexts([{ trigger: 'unclassified' }], t, names)).toEqual(['triggers.other']);
  });
});
