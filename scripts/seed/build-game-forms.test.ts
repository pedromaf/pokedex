import { describe, expect, it } from 'vitest';

import { buildGameForms } from './build-game-forms.ts';
import { type ShowdownData } from './showdown.ts';

const form = (id: number, speciesId: number, introduced: number, isDefault = true) => ({
  id,
  species_id: speciesId,
  form_slug: isDefault ? null : 'alola',
  kind: isDefault ? 'default' : 'regional',
  is_default: isDefault,
  is_storable: true,
  introduced_in_version_group_id: introduced,
});

const showdown: ShowdownData = {
  species: [
    { id: 'bulbasaur', num: 1, baseSpecies: null, forme: null },
    { id: 'mew', num: 151, baseSpecies: null, forme: null },
    { id: 'sprigatito', num: 906, baseSpecies: null, forme: null },
  ],
  available: {
    letsGo: new Set(),
    swordShield: new Set(),
    brilliantDiamondShiningPearl: new Set(),
    legendsArceus: new Set(),
    scarletViolet: new Set(['mew', 'sprigatito']),
    legendsZA: new Set(),
  },
};

const input = {
  versionGroups: [
    { id: 1, slug: 'red-blue', generation_id: 1, sort_order: 1 },
    { id: 17, slug: 'sun-moon', generation_id: 7, sort_order: 19 },
    { id: 25, slug: 'scarlet-violet', generation_id: 9, sort_order: 27 },
    { id: 100, slug: 'pokemon-go', generation_id: 7, sort_order: 100 },
  ],
  games: [
    { id: 1, version_group_id: 1 },
    { id: 20, version_group_id: 17 },
    { id: 40, version_group_id: 25 },
    { id: 90, version_group_id: 100 },
  ],
  species: [
    { id: 1, generation_id: 1 },
    { id: 151, generation_id: 1 },
    { id: 906, generation_id: 9 },
    { id: 19, generation_id: 1 },
  ],
  forms: [form(1, 1, 1), form(151, 151, 1), form(906, 906, 25), form(19, 19, 1), form(10091, 19, 17, false)],
  pokedexes: [{ id: 31, version_group_id: 25 }],
  entryForms: [{ pokedex_id: 31, form_id: 1 }],
  showdownGames: new Map([['scarlet-violet', 'scarletViolet' as const]]),
  showdown,
};

function formsOf(groupId: number) {
  return buildGameForms(input)
    .filter((row) => row.version_group_id === groupId)
    .map((row) => row.form_id);
}

describe('buildGameForms', () => {
  it('lets older games hold every species up to their generation', () => {
    expect(formsOf(1)).toEqual([1, 19, 151]);
    expect(formsOf(17)).toEqual([1, 19, 151, 10091]);
  });

  it('uses Showdown for newer games and keeps the dex forms', () => {
    expect(formsOf(25)).toEqual([1, 151, 906]);
  });

  it('leaves games without a known roster open', () => {
    expect(formsOf(100)).toEqual([]);
  });
});
