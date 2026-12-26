import { describe, expect, it } from 'vitest';

import {
  filterHomeDexEntries,
  homeRegistry,
  homeDexProgress,
  nationalEntries,
  NATIONAL_DEX,
  parseHomeDexId,
  pokedexEntries,
  registryFor,
} from './home-dex';

const speciesOf = (formId: number) => ({ 25: 25, 10001: 25, 26: 26, 1: 1 })[formId];
const home = new Set(['home-box']);

describe('homeRegistry', () => {
  const groupOfGame = (gameId: number) => ({ 50: 25, 51: 25, 40: 20 })[gameId];
  const registry = homeRegistry(
    [
      { formId: 10001, originGameId: 50, boxId: 'home-box' },
      { formId: 25, originGameId: 51, boxId: 'home-box' },
      { formId: 1, originGameId: 40, boxId: 'home-box' },
      { formId: 26, originGameId: null, boxId: 'home-box' },
      { formId: 26, originGameId: 50, boxId: 'bank-box' },
      { formId: 1, originGameId: 50, boxId: null },
      { formId: 999, originGameId: 50, boxId: 'home-box' },
    ],
    home,
    speciesOf,
    groupOfGame,
  );

  it('registers every species in HOME for the National dex', () => {
    expect([...registryFor(registry, null)]).toEqual([
      [25, { copies: 2 }],
      [1, { copies: 1 }],
      [26, { copies: 1 }],
    ]);
  });

  it('registers a species for a game dex only from copies that came from that game', () => {
    expect([...registryFor(registry, 25)]).toEqual([[25, { copies: 2 }]]);
    expect([...registryFor(registry, 20)]).toEqual([[1, { copies: 1 }]]);
    expect(registryFor(registry, 7).size).toBe(0);
  });
});

describe('entries', () => {
  it('numbers the National dex by species id', () => {
    expect(nationalEntries([26, 1, 25])).toEqual([
      { speciesId: 1, entryNumber: 1 },
      { speciesId: 25, entryNumber: 25 },
      { speciesId: 26, entryNumber: 26 },
    ]);
  });

  it('orders a regional dex by its own numbers', () => {
    expect(
      pokedexEntries(
        new Map([
          [25, 3],
          [1, 2],
        ]),
      ),
    ).toEqual([
      { speciesId: 1, entryNumber: 2 },
      { speciesId: 25, entryNumber: 3 },
    ]);
    expect(pokedexEntries(undefined)).toEqual([]);
  });
});

describe('progress and filters', () => {
  const entries = nationalEntries([1, 25, 26]);
  const registered = new Set([25]);

  it('counts registered species', () => {
    expect(homeDexProgress(entries, registered)).toEqual({ done: 1, total: 3 });
  });

  it('filters registered and missing species', () => {
    expect(filterHomeDexEntries(entries, registered, 'all')).toHaveLength(3);
    expect(filterHomeDexEntries(entries, registered, 'registered').map((entry) => entry.speciesId)).toEqual([
      25,
    ]);
    expect(filterHomeDexEntries(entries, registered, 'missing').map((entry) => entry.speciesId)).toEqual([
      1, 26,
    ]);
  });
});

describe('parseHomeDexId', () => {
  it('reads the National dex or a pokedex id', () => {
    expect(parseHomeDexId('national')).toBe(NATIONAL_DEX);
    expect(parseHomeDexId('31')).toBe(31);
    expect(parseHomeDexId('abc')).toBeNull();
    expect(parseHomeDexId(undefined)).toBeNull();
  });
});
