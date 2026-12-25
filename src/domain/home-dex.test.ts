import { describe, expect, it } from 'vitest';

import {
  filterHomeDexEntries,
  homeDexProgress,
  nationalEntries,
  NATIONAL_DEX,
  parseHomeDexId,
  pokedexEntries,
  registeredSpecies,
} from './home-dex';

const speciesOf = (formId: number) => ({ 25: 25, 10001: 25, 26: 26, 1: 1 })[formId];
const home = new Set(['home-box']);

describe('registeredSpecies', () => {
  it('registers a species from any form in HOME', () => {
    const registered = registeredSpecies(
      [
        { formId: 10001, boxId: 'home-box' },
        { formId: 25, boxId: 'home-box' },
        { formId: 26, boxId: 'bank-box' },
        { formId: 1, boxId: null },
      ],
      home,
      speciesOf,
    );
    expect([...registered]).toEqual([[25, { copies: 2 }]]);
  });

  it('skips forms it does not know', () => {
    expect(registeredSpecies([{ formId: 999, boxId: 'home-box' }], home, speciesOf).size).toBe(0);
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
