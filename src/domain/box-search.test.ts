import { describe, expect, it } from 'vitest';

import {
  type BoxFilter,
  countActiveFilters,
  EMPTY_FILTER,
  isFilterActive,
  matchesBoxFilter,
  type SearchablePokemon,
  type SearchFacts,
  searchStorage,
} from './box-search';

const names: Record<number, [number, string]> = {
  25: [25, 'Pikachu'],
  10080: [25, 'Pikachu Rock Star'],
  669: [669, 'Flabébé'],
  133: [133, 'Eevee'],
};

const facts: SearchFacts = {
  speciesOf: (formId) => names[formId]?.[0],
  nameOf: (formId) => names[formId]?.[1] ?? '',
};

function pokemon(overrides: Partial<SearchablePokemon> = {}): SearchablePokemon {
  return {
    id: 'p1',
    formId: 25,
    gender: 'male',
    isShiny: false,
    level: 50,
    isAlpha: false,
    hasGigantamax: false,
    ballId: 4,
    originGameId: 1,
    otName: 'Pedro',
    otId: '123456',
    nickname: null,
    boxId: 'b1',
    slot: 0,
    ...overrides,
  };
}

const filter = (overrides: Partial<BoxFilter>): BoxFilter => ({ ...EMPTY_FILTER, ...overrides });

describe('isFilterActive', () => {
  it('is off for the empty filter and blank text', () => {
    expect(isFilterActive(EMPTY_FILTER)).toBe(false);
    expect(isFilterActive(filter({ text: '   ' }))).toBe(false);
  });

  it('counts each criterion, with the level range as one', () => {
    expect(countActiveFilters(filter({ shiny: true, levelMin: 10, levelMax: 20, alpha: true }))).toBe(3);
    expect(isFilterActive(filter({ text: 'pika' }))).toBe(true);
  });
});

describe('matchesBoxFilter', () => {
  it('matches species names ignoring case and accents, and form names', () => {
    expect(matchesBoxFilter(pokemon({ formId: 669 }), filter({ text: 'flabebe' }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon({ formId: 10080 }), filter({ text: 'rock' }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon(), filter({ text: 'eevee' }), facts)).toBe(false);
  });

  it('matches the national number with or without #', () => {
    expect(matchesBoxFilter(pokemon({ formId: 10080 }), filter({ text: '#25' }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon(), filter({ text: '025' }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon(), filter({ text: '26' }), facts)).toBe(false);
  });

  it('matches nickname, OT name and the exact OT ID', () => {
    expect(matchesBoxFilter(pokemon({ nickname: 'Sparky' }), filter({ text: 'spark' }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon(), filter({ text: 'ped' }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon(), filter({ text: '123456' }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon(), filter({ text: '1234' }), facts)).toBe(false);
  });

  it('filters by species or exact form', () => {
    expect(matchesBoxFilter(pokemon({ formId: 10080 }), filter({ speciesId: 25 }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon({ formId: 10080 }), filter({ formId: 25 }), facts)).toBe(false);
  });

  it('filters by shiny, gender, ball and origin', () => {
    expect(matchesBoxFilter(pokemon(), filter({ shiny: true }), facts)).toBe(false);
    expect(matchesBoxFilter(pokemon(), filter({ shiny: false }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon(), filter({ gender: 'female' }), facts)).toBe(false);
    expect(matchesBoxFilter(pokemon(), filter({ ballId: 4, originGameId: 1 }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon(), filter({ ballId: 1 }), facts)).toBe(false);
  });

  it('filters by alpha, Gigantamax and level range', () => {
    expect(matchesBoxFilter(pokemon(), filter({ alpha: true }), facts)).toBe(false);
    expect(matchesBoxFilter(pokemon({ hasGigantamax: true }), filter({ gmax: true }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon(), filter({ levelMin: 50, levelMax: 50 }), facts)).toBe(true);
    expect(matchesBoxFilter(pokemon(), filter({ levelMin: 51 }), facts)).toBe(false);
    expect(matchesBoxFilter(pokemon({ level: null }), filter({ levelMax: 100 }), facts)).toBe(false);
  });
});

describe('searchStorage', () => {
  const boxes = [{ id: 'b1' }, { id: 'b2' }];

  it('lists matches in box and slot order with counts per box', () => {
    const found = searchStorage(
      boxes,
      [
        pokemon({ id: 'c', boxId: 'b2', slot: 3 }),
        pokemon({ id: 'a', boxId: 'b1', slot: 7 }),
        pokemon({ id: 'b', boxId: 'b1', slot: 2 }),
        pokemon({ id: 'eevee', formId: 133, boxId: 'b1', slot: 0 }),
        pokemon({ id: 'elsewhere', boxId: 'other', slot: 0 }),
      ],
      filter({ text: 'pikachu' }),
      facts,
    );
    expect(found.results.map((result) => result.pokemon.id)).toEqual(['b', 'a', 'c']);
    expect([...found.matches].sort()).toEqual(['a', 'b', 'c']);
    expect(Object.fromEntries(found.perBox)).toEqual({ b1: 2, b2: 1 });
  });
});
