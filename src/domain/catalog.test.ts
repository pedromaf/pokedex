import { describe, expect, it } from 'vitest';

import { buildCatalog, findGroupByGame, saveGameGroups, saveGames } from './catalog';

const versionGroups = [
  {
    id: 20,
    slug: 'sword-shield',
    name: 'Sword & Shield',
    generationId: 8,
    sortOrder: 20,
    supportsSaves: true,
  },
  {
    id: 25,
    slug: 'scarlet-violet',
    name: 'Scarlet & Violet',
    generationId: 9,
    sortOrder: 25,
    supportsSaves: true,
  },
  {
    id: 26,
    slug: 'the-teal-mask',
    name: 'The Teal Mask',
    generationId: 9,
    sortOrder: 26,
    supportsSaves: false,
  },
  {
    id: 5,
    slug: 'ruby-sapphire',
    name: 'Ruby & Sapphire',
    generationId: 3,
    sortOrder: 5,
    supportsSaves: true,
  },
  { id: 32, slug: 'champions', name: 'Champions', generationId: 9, sortOrder: 32, supportsSaves: false },
];

const traits = {
  platform: 'switch',
  boxCount: 32,
  slotsPerBox: 30,
  receivesTransfers: true,
  supportsSaves: true,
} as const;

const games = [
  { id: 41, slug: 'violet', name: 'Violet', versionGroupId: 25, sortOrder: 2, ...traits },
  { id: 40, slug: 'scarlet', name: 'Scarlet', versionGroupId: 25, sortOrder: 1, ...traits },
  { id: 33, slug: 'sword', name: 'Sword', versionGroupId: 20, sortOrder: 1, ...traits },
  {
    id: 34,
    slug: 'shield',
    name: 'Shield',
    versionGroupId: 20,
    sortOrder: 2,
    ...traits,
    supportsSaves: false,
  },
];

const pokedexes = [
  { id: 32, slug: 'kitakami', name: 'Kitakami', versionGroupId: 25, dlcVersionGroupId: 26, sortOrder: 2 },
  { id: 31, slug: 'paldea', name: 'Paldea', versionGroupId: 25, dlcVersionGroupId: null, sortOrder: 1 },
  { id: 27, slug: 'galar', name: 'Galar', versionGroupId: 20, dlcVersionGroupId: null, sortOrder: 1 },
  {
    id: 99,
    slug: 'champions-dex',
    name: 'Champions',
    versionGroupId: 32,
    dlcVersionGroupId: null,
    sortOrder: 1,
  },
];

describe('buildCatalog', () => {
  const catalog = buildCatalog(versionGroups, games, pokedexes);

  it('lists only version groups that take saves and have dexes, newest first', () => {
    expect(catalog.map((group) => group.slug)).toEqual(['scarlet-violet', 'sword-shield']);
  });

  it('orders games and puts the base dex before DLC dexes', () => {
    expect(catalog[0].games.map((game) => game.slug)).toEqual(['scarlet', 'violet']);
    expect(catalog[0].games[0]).toEqual({ id: 40, slug: 'scarlet', name: 'Scarlet', ...traits });
    expect(catalog[0].pokedexes).toEqual([
      { id: 31, slug: 'paldea', name: 'Paldea', dlcName: null },
      { id: 32, slug: 'kitakami', name: 'Kitakami', dlcName: 'The Teal Mask' },
    ]);
  });

  it('keeps games without saves in the catalog but out of the save list', () => {
    expect(catalog[1].games.map((game) => game.slug)).toEqual(['sword', 'shield']);
    expect(saveGames(catalog[1]).map((game) => game.slug)).toEqual(['sword']);
  });

  it('narrows groups to their save games, renaming the ones that lost a game', () => {
    const withoutSaves = { ...catalog[0], id: 99, slug: 'blue-japan', games: [{ ...catalog[1].games[1] }] };
    const groups = saveGameGroups([...catalog, withoutSaves]);
    expect(groups.map((group) => group.slug)).toEqual(['scarlet-violet', 'sword-shield']);
    expect(groups[0]).toBe(catalog[0]);
    expect(groups[1].name).toBe('Sword');
    expect(groups[1].games.map((game) => game.slug)).toEqual(['sword']);
  });

  it('finds the version group of a game', () => {
    expect(findGroupByGame(catalog, 41)?.slug).toBe('scarlet-violet');
    expect(findGroupByGame(catalog, 999)).toBeUndefined();
  });
});
