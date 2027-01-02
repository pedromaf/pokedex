import { describe, expect, it } from 'vitest';

import { type DexNumbers, type OriginPokedex, originDexOptions, resolveOrigin } from './origin';

const scarletViolet = { id: 25, name: 'Scarlet / Violet', shortName: 'SV' };
const go = { id: 100, name: 'Pokémon GO', shortName: 'GO' };

const pokedexes: OriginPokedex[] = [
  {
    id: 33,
    name: 'Blueberry',
    shortName: 'BB',
    versionGroupId: 25,
    isDlc: true,
    isNational: false,
    sortOrder: 9,
  },
  {
    id: 32,
    name: 'Kitakami',
    shortName: 'KI',
    versionGroupId: 25,
    isDlc: true,
    isNational: false,
    sortOrder: 8,
  },
  {
    id: 31,
    name: 'Paldea',
    shortName: 'PA',
    versionGroupId: 25,
    isDlc: false,
    isNational: false,
    sortOrder: 7,
  },
  {
    id: 27,
    name: 'Galar',
    shortName: 'GA',
    versionGroupId: 20,
    isDlc: false,
    isNational: false,
    sortOrder: 1,
  },
];

const numbers: DexNumbers = new Map([
  [
    31,
    new Map([
      [25, 74],
      [194, 113],
    ]),
  ],
  [
    32,
    new Map([
      [25, 57],
      [194, 5],
      [167, 1],
    ]),
  ],
  [33, new Map([[1, 1]])],
  [27, new Map([[25, 194]])],
]);

describe('originDexOptions', () => {
  it('lists the dexes of the game that have the species, base before DLC', () => {
    expect(originDexOptions(pokedexes, numbers, 25, 25).map((dex) => dex.id)).toEqual([31, 32]);
    expect(originDexOptions(pokedexes, numbers, 25, 167).map((dex) => dex.id)).toEqual([32]);
    expect(originDexOptions(pokedexes, numbers, 25, 999)).toEqual([]);
  });
});

describe('resolveOrigin', () => {
  it('defaults to the first dex with the species and shows only the game', () => {
    expect(
      resolveOrigin({ versionGroup: scarletViolet, pokedexId: null }, 25, pokedexes, numbers),
    ).toMatchObject({
      pokedex: { id: 31 },
      number: 74,
      badge: 'SV',
    });
  });

  it('uses the chosen DLC dex and adds it to the badge', () => {
    expect(
      resolveOrigin({ versionGroup: scarletViolet, pokedexId: 32 }, 194, pokedexes, numbers),
    ).toMatchObject({
      pokedex: { id: 32 },
      number: 5,
      badge: 'SV·KI',
    });
  });

  it('falls to a DLC dex when the base dex lacks the species', () => {
    expect(
      resolveOrigin({ versionGroup: scarletViolet, pokedexId: null }, 167, pokedexes, numbers),
    ).toMatchObject({
      number: 1,
      badge: 'SV·KI',
    });
  });

  it('ignores a chosen dex that does not list the species', () => {
    expect(
      resolveOrigin({ versionGroup: scarletViolet, pokedexId: 33 }, 25, pokedexes, numbers).pokedex?.id,
    ).toBe(31);
  });

  it('keeps a dex from another game the Pokémon passed through', () => {
    expect(resolveOrigin({ versionGroup: go, pokedexId: 27 }, 25, pokedexes, numbers)).toMatchObject({
      pokedex: { id: 27 },
      number: 194,
      badge: 'GO·GA',
    });
  });

  it('shows the national number for games without dexes', () => {
    expect(resolveOrigin({ versionGroup: go, pokedexId: null }, 25, pokedexes, numbers)).toMatchObject({
      pokedex: null,
      number: 25,
      national: true,
      badge: 'GO',
    });
  });

  it('uses the national number when it is chosen over the game dexes', () => {
    expect(
      resolveOrigin({ versionGroup: scarletViolet, pokedexId: 32, national: true }, 194, pokedexes, numbers),
    ).toMatchObject({
      pokedex: null,
      number: 194,
      national: true,
      badge: 'SV',
    });
  });
});
