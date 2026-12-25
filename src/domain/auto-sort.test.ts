import { describe, expect, it } from 'vitest';

import { autoSort, type SortablePokemon, type SortContext } from './auto-sort';

const context: SortContext = {
  speciesOf: (formId) => (formId > 10000 ? formId - 10000 : formId),
  formOrder: (formId) => formId,
  gameOrder: (gameId) => gameId,
  livingTargets: [1, 2, 3, 4, 10004],
  originDex: (pokemon) => {
    if (pokemon.originGameId === null) return null;
    if (pokemon.originPokedexId === null) return { group: pokemon.originGameId, dex: 99, number: null };
    return { group: pokemon.originGameId, dex: pokemon.originPokedexId, number: 100 - pokemon.formId };
  },
};

function mon(id: string, formId: number, extra: Partial<SortablePokemon> = {}): SortablePokemon {
  return {
    id,
    formId,
    isShiny: false,
    originGameId: null,
    originPokedexId: null,
    countsForLivingDex: true,
    ...extra,
  };
}

const at = (placements: ReturnType<typeof autoSort>) =>
  Object.fromEntries(
    (placements ?? []).map((placement) => [placement.id, `${placement.box}:${placement.slot}`]),
  );

describe('autoSort', () => {
  it('packs in national order with forms and shinies after the regular one', () => {
    const pokemon = [mon('d', 4, { isShiny: true }), mon('c', 10004), mon('b', 4), mon('a', 1)];
    expect(at(autoSort(pokemon, ['x', 'y'], 3, 'national', context))).toEqual({
      a: 'x:0',
      b: 'x:1',
      d: 'x:2',
      c: 'y:0',
    });
  });

  it('reserves a slot for every living dex target and puts the rest after them', () => {
    const pokemon = [mon('a', 1), mon('dup', 1), mon('f', 10004), mon('s', 2, { isShiny: true })];
    expect(at(autoSort(pokemon, ['x', 'y', 'z'], 3, 'livingDex', context))).toEqual({
      a: 'x:0',
      f: 'y:1',
      dup: 'z:0',
      s: 'z:1',
    });
  });

  it('starts every origin game on a new box with unknown origins last', () => {
    const pokemon = [mon('a', 1, { originGameId: 2 }), mon('b', 2), mon('c', 3, { originGameId: 1 })];
    expect(at(autoSort(pokemon, ['x', 'y', 'z'], 30, 'originGame', context))).toEqual({
      c: 'x:0',
      a: 'y:0',
      b: 'z:0',
    });
  });

  it('groups by origin game and dex, ordered by regional number, with no dex after and no origin last', () => {
    const pokemon = [
      mon('none', 1),
      mon('dlc', 2, { originGameId: 1, originPokedexId: 2 }),
      mon('low', 4, { originGameId: 1, originPokedexId: 1 }),
      mon('high', 3, { originGameId: 1, originPokedexId: 1 }),
      mon('go', 1, { originGameId: 1 }),
      mon('other', 1, { originGameId: 2, originPokedexId: 5 }),
    ];
    expect(at(autoSort(pokemon, ['v', 'w', 'x', 'y', 'z'], 30, 'originDex', context))).toEqual({
      low: 'v:0',
      high: 'v:1',
      dlc: 'w:0',
      go: 'x:0',
      other: 'y:0',
      none: 'z:0',
    });
  });

  it('puts shinies on their own boxes', () => {
    const pokemon = [mon('a', 1, { isShiny: true }), mon('b', 2)];
    expect(at(autoSort(pokemon, ['x', 'y'], 30, 'shinyApart', context))).toEqual({ b: 'x:0', a: 'y:0' });
  });

  it('gives up when the result does not fit', () => {
    const pokemon = [mon('a', 1, { originGameId: 1 }), mon('b', 2, { originGameId: 2 })];
    expect(autoSort(pokemon, ['x'], 30, 'originGame', context)).toBeNull();
  });
});
