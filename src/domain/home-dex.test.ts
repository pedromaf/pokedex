import { describe, expect, it } from 'vitest';

import { type CatalogGroup } from './catalog';
import {
  type DexOf,
  filterHomeDexEntries,
  homeDexResolver,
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

const origin = (
  originGameId: number | null,
  originPokedexId: number | null = null,
  originDexNational = false,
) => ({
  originGameId,
  originPokedexId,
  originDexNational,
});
const dexOfStub: DexOf = (entry) => entry.originPokedexId ?? undefined;

describe('homeRegistry', () => {
  const registry = homeRegistry(
    [
      { formId: 10001, ...origin(50, 31), boxId: 'home-box' },
      { formId: 25, ...origin(51, 31), boxId: 'home-box' },
      { formId: 1, ...origin(40, 27), boxId: 'home-box' },
      { formId: 25, ...origin(50, 32), boxId: 'home-box' },
      { formId: 26, ...origin(null, null, true), boxId: 'home-box' },
      { formId: 26, ...origin(50, 31), boxId: 'bank-box' },
      { formId: 1, ...origin(50, 31), boxId: null },
      { formId: 999, ...origin(50, 31), boxId: 'home-box' },
    ],
    home,
    speciesOf,
    dexOfStub,
  );

  it('registers every species in HOME for the National dex', () => {
    expect([...registryFor(registry, null)]).toEqual([
      [25, { copies: 3 }],
      [1, { copies: 1 }],
      [26, { copies: 1 }],
    ]);
  });

  it('registers a species for a game dex only from copies that came from that dex', () => {
    expect([...registryFor(registry, 31)]).toEqual([[25, { copies: 2 }]]);
    expect([...registryFor(registry, 32)]).toEqual([[25, { copies: 1 }]]);
    expect([...registryFor(registry, 27)]).toEqual([[1, { copies: 1 }]]);
    expect(registryFor(registry, 7).size).toBe(0);
  });
});

describe('homeDexResolver', () => {
  const dex = (id: number, versionGroupId: number, isNational = false, isDlc = false) => ({
    id,
    name: String(id),
    shortName: String(id),
    versionGroupId,
    isDlc,
    isNational,
    sortOrder: id,
  });
  const dexOf = homeDexResolver(
    [
      { id: 50, versionGroupId: 25, versionGroupSlug: 'scarlet-violet' },
      { id: 60, versionGroupId: 8, versionGroupSlug: 'diamond-pearl' },
      { id: 1, versionGroupId: 1, versionGroupSlug: 'red-blue' },
      { id: 3, versionGroupId: 2, versionGroupSlug: 'yellow' },
    ],
    [dex(32, 25, false, true), dex(31, 25), dex(212, 8, true), dex(105, 8), dex(2, 1), dex(201, 2)],
    new Map([
      [31, new Map([[194, 1]])],
      [32, new Map([[194, 2]])],
    ]),
  );

  it('uses the origin dex of the Pokémon', () => {
    expect(dexOf(origin(50, 32), 194)).toBe(32);
    expect(dexOf(origin(50, 31), 194)).toBe(31);
  });

  it('maps a shared Kanto dex to the one shown', () => {
    expect(dexOf(origin(3, 201), 25)).toBe(2);
  });

  it('counts a National origin in the national dex of its game, if the game has one', () => {
    expect(dexOf(origin(60, null, true), 25)).toBe(212);
    expect(dexOf(origin(50, null, true), 194)).toBeUndefined();
    expect(dexOf(origin(null, null, true), 194)).toBeUndefined();
  });

  it('puts an origin without a dex in the first dex of its game that lists the species', () => {
    expect(dexOf(origin(50), 194)).toBe(31);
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
  const stored = homeRegistry(
    [{ formId: 1, ...origin(1, 10), boxId: 'home' }],
    new Set(['home']),
    speciesOf,
    dexOfStub,
  );
  const rows = [
    { id: 'a', formId: 10, ...origin(2, 20) },
    { id: 'b', formId: 4, ...origin(null, null, true) },
    { id: 'c', formId: 4, ...origin(1, 10) },
    { id: 'd', formId: 4, ...origin(1, 11) },
  ];

  it('adds registered species without copies to what is stored', () => {
    const registry = withRegistrations(stored, rows, speciesOf, dexOfStub);
    expect(registry.national.get(1)).toEqual({ copies: 1 });
    expect(registry.national.get(4)).toEqual({ copies: 0 });
    expect(registryFor(registry, 10).get(4)).toEqual({ copies: 0 });
    expect(registryFor(registry, 11).get(4)).toEqual({ copies: 0 });
    expect(registryFor(registry, 20).get(1)).toEqual({ copies: 0 });
    expect(registryFor(registry, 11).has(1)).toBe(false);
    expect(stored.national.has(4)).toBe(false);
  });

  it('finds the registrations of a species in one dex or in all', () => {
    expect(speciesRegistrationIds(rows, 4, speciesOf, dexOfStub, null)).toEqual(['b', 'c', 'd']);
    expect(speciesRegistrationIds(rows, 4, speciesOf, dexOfStub, 10)).toEqual(['c']);
    expect(speciesRegistrationIds(rows, 1, speciesOf, dexOfStub, 20)).toEqual(['a']);
  });
});
