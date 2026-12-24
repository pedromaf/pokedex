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

function specimen(formId: number, extra: Partial<LivingSpecimen> = {}): LivingSpecimen {
  return {
    id: `p${formId}`,
    formId,
    isShiny: false,
    countsForLivingDex: true,
    boxId: 'box',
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
  it('counts only the mode asked for and Pokémon marked for the living dex', () => {
    const pokemon = [
      specimen(25),
      specimen(26, { isShiny: true }),
      specimen(1, { countsForLivingDex: false }),
    ];
    expect([...obtainedForms(pokemon, 'normal').keys()]).toEqual([25]);
    expect([...obtainedForms(pokemon, 'shiny').keys()]).toEqual([26]);
  });

  it('prefers a Pokémon that is in a box', () => {
    const pokemon = [specimen(25, { id: 'loose', boxId: null, slot: null }), specimen(25, { id: 'boxed' })];
    expect(obtainedForms(pokemon, 'normal').get(25)?.id).toBe('boxed');
  });
});

describe('livingDexProgress and filters', () => {
  const entries = livingDexEntries(forms, new Set(['gender', 'regional']), order);
  const obtained = obtainedForms([specimen(1), specimen(25)], 'normal');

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
      25,
    ]);
  });
});
