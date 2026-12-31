import { describe, expect, it } from 'vitest';

import { generationRegions, groupByRegion, speciesRegion } from './species-regions';

describe('speciesRegion', () => {
  it('uses the region of the generation', () => {
    expect(speciesRegion({ id: 1, generationId: 1 })).toBe('Kanto');
    expect(speciesRegion({ id: 906, generationId: 9 })).toBe('Paldea');
  });

  it('puts the Pokémon introduced in Legends: Arceus in Hisui', () => {
    expect(speciesRegion({ id: 898, generationId: 8 })).toBe('Galar');
    expect(speciesRegion({ id: 899, generationId: 8 })).toBe('Hisui');
    expect(speciesRegion({ id: 905, generationId: 8 })).toBe('Hisui');
  });
});

describe('generationRegions', () => {
  it('lists the regions of the species of each generation', () => {
    expect(generationRegions(1)).toEqual(['Kanto']);
    expect(generationRegions(8)).toEqual(['Galar', 'Hisui']);
  });
});

describe('groupByRegion', () => {
  it('groups species by region in national order', () => {
    const sections = groupByRegion([
      { id: 899, generationId: 8 },
      { id: 152, generationId: 2 },
      { id: 1, generationId: 1 },
      { id: 810, generationId: 8 },
      { id: 4, generationId: 1 },
    ]);
    expect(sections.map(({ region, species }) => [region, species.map(({ id }) => id)])).toEqual([
      ['Kanto', [1, 4]],
      ['Johto', [152]],
      ['Galar', [810]],
      ['Hisui', [899]],
    ]);
  });
});
