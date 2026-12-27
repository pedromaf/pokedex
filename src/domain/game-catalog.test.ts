import { describe, expect, it } from 'vitest';

import { type CatalogGame, type CatalogGroup, type GamePlatform } from './catalog';
import {
  catalogEntries,
  type CatalogFilter,
  catalogGenerations,
  catalogPlatforms,
  filterCatalog,
} from './game-catalog';

function game(
  id: number,
  slug: string,
  name: string,
  platform: GamePlatform,
  supportsSaves = true,
): CatalogGame {
  return { id, slug, name, platform, supportsSaves, boxCount: 30, slotsPerBox: 30, receivesTransfers: true };
}

function group(
  id: number,
  name: string,
  generationId: number,
  games: CatalogGame[],
  dexes: string[],
): CatalogGroup {
  return {
    id,
    slug: name.toLowerCase(),
    name,
    generationId,
    games,
    pokedexes: dexes.map((dex, index) => ({ id: id * 10 + index, slug: dex, name: dex, dlcName: null })),
  };
}

const groups = [
  group(
    25,
    'Scarlet & Violet',
    9,
    [game(1, 'scarlet', 'Scarlet', 'switch'), game(2, 'violet', 'Violet', 'switch')],
    ['Paldea', 'Kitakami'],
  ),
  group(
    7,
    'FireRed & LeafGreen',
    3,
    [
      game(3, 'firered', 'FireRed', 'gba'),
      game(4, 'firered-switch', 'FireRed (Switch)', 'switch'),
      game(5, 'leafgreen', 'LeafGreen', 'gba', false),
    ],
    ['Kanto', 'National'],
  ),
];

const none: CatalogFilter = { query: '', generation: null, platform: null };

describe('catalogEntries', () => {
  it('lists games that take saves, plus any game that already has one', () => {
    expect(catalogEntries(groups, new Set()).map(({ game }) => game.slug)).toEqual([
      'scarlet',
      'violet',
      'firered',
      'firered-switch',
    ]);
    expect(catalogEntries(groups, new Set([5])).map(({ game }) => game.slug)).toContain('leafgreen');
  });
});

describe('filterCatalog', () => {
  const entries = catalogEntries(groups, new Set());

  it('keeps everything without filters', () => {
    expect(filterCatalog(entries, none)).toHaveLength(4);
  });

  it('filters by generation and platform together', () => {
    const slugs = (filter: Partial<CatalogFilter>) =>
      filterCatalog(entries, { ...none, ...filter }).map(({ game }) => game.slug);
    expect(slugs({ platform: 'switch' })).toEqual(['scarlet', 'violet', 'firered-switch']);
    expect(slugs({ generation: 3 })).toEqual(['firered', 'firered-switch']);
    expect(slugs({ generation: 3, platform: 'switch' })).toEqual(['firered-switch']);
  });

  it('searches game names and regions, ignoring case and accents', () => {
    expect(filterCatalog(entries, { ...none, query: 'VIOLET' }).map(({ game }) => game.slug)).toEqual([
      'violet',
    ]);
    expect(filterCatalog(entries, { ...none, query: 'kantó' }).map(({ game }) => game.slug)).toEqual([
      'firered',
      'firered-switch',
    ]);
  });
});

describe('catalog options', () => {
  it('offers only the generations and platforms that have games, newest generation first and platforms by release', () => {
    const entries = catalogEntries(groups, new Set());
    expect(catalogGenerations(entries)).toEqual([9, 3]);
    expect(catalogPlatforms(entries)).toEqual(['gba', 'switch']);
  });
});
