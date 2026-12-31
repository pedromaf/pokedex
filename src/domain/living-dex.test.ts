import { describe, expect, it } from 'vitest';

import {
  filterLivingEntries,
  livingDexEntries,
  livingDexProgress,
  obtainedForms,
  type LivingSpecimen,
} from './living-dex';

const forms = [
  { id: 25, speciesId: 25, kind: 'default', isStorable: true },
  { id: 10001, speciesId: 25, kind: 'gender', isStorable: true },
  { id: 10002, speciesId: 25, kind: 'gigantamax', isStorable: false },
  { id: 26, speciesId: 26, kind: 'default', isStorable: true },
  { id: 10003, speciesId: 26, kind: 'regional', isStorable: true },
  { id: 1, speciesId: 1, kind: 'default', isStorable: true },
];
const order = (formId: number) => formId;
const home = new Set(['home-box']);

function specimen(formId: number, extra: Partial<LivingSpecimen> = {}): LivingSpecimen {
  return {
    id: `p${formId}`,
    formId,
    isShiny: false,
    boxId: 'home-box',
    slot: 0,
    ...extra,
  };
}

describe('livingDexEntries', () => {
  it('groups the storable forms of the chosen kinds by species in national order', () => {
    const entries = livingDexEntries(forms, new Set(['gender']), order);
    expect(entries).toEqual([
      { speciesId: 1, entryNumber: 1, formIds: [1] },
      { speciesId: 25, entryNumber: 25, formIds: [25, 10001] },
      { speciesId: 26, entryNumber: 26, formIds: [26] },
    ]);
  });

  it('leaves forms that are never shiny out of the shiny living dex', () => {
    const capForms = [
      { id: 25, speciesId: 25, kind: 'default', isStorable: true },
      { id: 10196, speciesId: 25, kind: 'alternate', isStorable: true, shinyAvailable: false },
    ];
    const kinds = new Set(['alternate']);
    expect(livingDexEntries(capForms, kinds, order, 'shiny')[0].formIds).toEqual([25]);
    expect(livingDexEntries(capForms, kinds, order)[0].formIds).toEqual([25, 10196]);
  });
});

describe('obtainedForms', () => {
  it('counts only the mode asked for and Pokémon in HOME', () => {
    const pokemon = [
      specimen(25),
      specimen(26, { isShiny: true }),
      specimen(1, { boxId: 'bank-box' }),
      specimen(4, { boxId: null, slot: null }),
    ];
    expect([...obtainedForms(pokemon, 'normal', home).keys()]).toEqual([25]);
    expect([...obtainedForms(pokemon, 'shiny', home).keys()]).toEqual([26]);
  });

  it('stops counting a Pokémon that left HOME', () => {
    const pokemon = [specimen(25, { id: 'save', boxId: 'save-box' }), specimen(25, { id: 'home' })];
    expect(obtainedForms(pokemon, 'normal', home).get(25)?.id).toBe('home');
    expect(obtainedForms([pokemon[0]], 'normal', home).has(25)).toBe(false);
  });
});

describe('livingDexProgress and filters', () => {
  const entries = livingDexEntries(forms, new Set(['gender', 'regional']), order);
  const obtained = obtainedForms([specimen(1), specimen(25)], 'normal', home);

  it('counts complete species and obtained forms', () => {
    expect(livingDexProgress(entries, obtained)).toEqual({
      species: { done: 1, total: 3 },
      forms: { done: 2, total: 5 },
    });
  });

  it('filters missing and incomplete species', () => {
    expect(filterLivingEntries(entries, obtained, 'missing').map((entry) => entry.speciesId)).toEqual([
      25, 26,
    ]);
    expect(filterLivingEntries(entries, obtained, 'incomplete').map((entry) => entry.speciesId)).toEqual([
      25, 26,
    ]);
  });

  it('lists every species with several forms as incomplete when nothing is stored', () => {
    expect(filterLivingEntries(entries, new Map(), 'incomplete').map((entry) => entry.speciesId)).toEqual([
      25, 26,
    ]);
  });
});
