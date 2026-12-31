import { describe, expect, it } from 'vitest';

import { type CatalogGroup } from './catalog';
import {
  filterHomeDexEntries,
  homeRegistry,
  homeDexProgress,
  mergeSharedGroups,
  nationalEntries,
  NATIONAL_DEX,
  parseHomeDexId,
  pokedexEntries,
  registryFor,
  sharedGroupIds,
  speciesRegistrationIds,
  withRegistrations,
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

describe('shared dex groups', () => {
  const group = (id: number, slug: string, games: string[], dexId: number): CatalogGroup => ({
    id,
    slug,
    name: games.join(' / '),
    generationId: 1,
    games: games.map((name, index) => ({
      id: id * 10 + index,
      slug: name.toLowerCase(),
      name,
      platform: 'gb',
      boxCount: 12,
      slotsPerBox: 20,
      receivesTransfers: false,
      supportsSaves: true,
    })),
    pokedexes: [{ id: dexId, slug: `kanto-${slug}`, name: 'Kanto', dlcName: null }],
  });

  it('maps every Kanto version group to the first one present', () => {
    const shared = sharedGroupIds([
      { versionGroupId: 2, versionGroupSlug: 'yellow' },
      { versionGroupId: 1, versionGroupSlug: 'red-blue' },
      { versionGroupId: 28, versionGroupSlug: 'red-green-japan' },
      { versionGroupId: 29, versionGroupSlug: 'blue-japan' },
      { versionGroupId: 3, versionGroupSlug: 'gold-silver' },
    ]);
    expect([...shared.entries()].sort((a, b) => a[0] - b[0])).toEqual([
      [1, 1],
      [2, 1],
      [28, 1],
      [29, 1],
    ]);
  });

  it('merges the Kanto games into one card with the Red / Blue dex', () => {
    const merged = mergeSharedGroups([
      group(3, 'gold-silver', ['Gold', 'Silver'], 3),
      group(28, 'red-green-japan', ['Green'], 203),
      group(2, 'yellow', ['Yellow'], 201),
      group(1, 'red-blue', ['Red', 'Blue'], 2),
    ]);
    expect(merged.map((entry) => entry.slug)).toEqual(['gold-silver', 'red-blue']);
    expect(merged[1].name).toBe('Red / Blue / Yellow / Green');
    expect(merged[1].pokedexes.map((dex) => dex.id)).toEqual([2]);
    expect(merged[1].games.map((game) => game.name)).toEqual(['Red', 'Blue', 'Yellow', 'Green']);
  });

  it('keeps a lone member unchanged', () => {
    const yellow = group(2, 'yellow', ['Yellow'], 201);
    expect(mergeSharedGroups([yellow])).toEqual([yellow]);
  });
});

describe('registered HOME dex', () => {
  const speciesOf = (formId: number) => (formId === 10 ? 1 : formId);
  const groupOfGame = (gameId: number) => gameId * 10;
  const stored = homeRegistry(
    [{ formId: 1, originGameId: 1, boxId: 'home' }],
    new Set(['home']),
    speciesOf,
    groupOfGame,
  );
  const rows = [
    { id: 'a', formId: 10, originGameId: 2 },
    { id: 'b', formId: 4, originGameId: null },
    { id: 'c', formId: 4, originGameId: 1 },
  ];

  it('adds registered species without copies to what is stored', () => {
    const registry = withRegistrations(stored, rows, speciesOf, groupOfGame);
    expect(registry.national.get(1)).toEqual({ copies: 1 });
    expect(registry.national.get(4)).toEqual({ copies: 0 });
    expect(registryFor(registry, 10).get(4)).toEqual({ copies: 0 });
    expect(registryFor(registry, 20).get(1)).toEqual({ copies: 0 });
    expect(stored.national.has(4)).toBe(false);
  });

  it('finds the registrations of a species in one dex or in all', () => {
    expect(speciesRegistrationIds(rows, 4, speciesOf, groupOfGame, null)).toEqual(['b', 'c']);
    expect(speciesRegistrationIds(rows, 4, speciesOf, groupOfGame, 10)).toEqual(['c']);
    expect(speciesRegistrationIds(rows, 1, speciesOf, groupOfGame, 20)).toEqual(['a']);
  });
});
