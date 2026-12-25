import { describe, expect, it } from 'vitest';

import { availableForms, type FormRef, introducedForms, matchShowdownIds } from './form-availability.ts';
import { type ShowdownSpecies } from './showdown.ts';

function form(id: number, speciesId: number, formSlug: string | null, extra: Partial<FormRef> = {}): FormRef {
  return { id, speciesId, formSlug, kind: 'alternate', isDefault: false, isStorable: true, ...extra };
}

const wooper = [
  form(194, 194, null, { kind: 'default', isDefault: true }),
  form(100194, 194, 'female', { kind: 'gender' }),
  form(10253, 194, 'paldea', { kind: 'regional' }),
];
const tauros = [
  form(128, 128, null, { kind: 'default', isDefault: true }),
  form(10250, 128, 'paldea-combat-breed', { kind: 'regional' }),
  form(10251, 128, 'paldea-blaze-breed', { kind: 'regional' }),
];
const necrozma = [form(800, 800, null, { kind: 'default', isDefault: true }), form(10155, 800, 'dusk')];
const indeedee = [
  form(876, 876, 'male', { kind: 'default', isDefault: true }),
  form(10355, 876, 'female', { kind: 'gender' }),
];
const darmanitan = [
  form(555, 555, 'standard', { kind: 'default', isDefault: true }),
  form(10177, 555, 'galar-standard', { kind: 'regional' }),
  form(10178, 555, 'galar-zen', { kind: 'battle_only', isStorable: false }),
];
const vivillon = [
  form(666, 666, 'meadow', { kind: 'default', isDefault: true }),
  form(10001, 666, 'polar', { kind: 'cosmetic' }),
];

const sneasel = [
  form(215, 215, null, { kind: 'default', isDefault: true }),
  form(100215, 215, 'female', { kind: 'gender' }),
  form(10404, 215, 'hisui', { kind: 'regional' }),
  form(210404, 215, 'hisui-female', { kind: 'gender' }),
];

const showdown: ShowdownSpecies[] = [
  { id: 'sneasel', num: 215, baseSpecies: null, forme: null },
  { id: 'sneaselhisui', num: 215, baseSpecies: 'Sneasel', forme: 'Hisui' },
  { id: 'wooper', num: 194, baseSpecies: null, forme: null },
  { id: 'wooperpaldea', num: 194, baseSpecies: 'Wooper', forme: 'Paldea' },
  { id: 'tauros', num: 128, baseSpecies: null, forme: null },
  { id: 'taurospaldeacombat', num: 128, baseSpecies: 'Tauros', forme: 'Paldea-Combat' },
  { id: 'taurospaldeablaze', num: 128, baseSpecies: 'Tauros', forme: 'Paldea-Blaze' },
  { id: 'necrozma', num: 800, baseSpecies: null, forme: null },
  { id: 'necrozmaduskmane', num: 800, baseSpecies: 'Necrozma', forme: 'Dusk-Mane' },
  { id: 'indeedee', num: 876, baseSpecies: null, forme: null },
  { id: 'indeedeef', num: 876, baseSpecies: 'Indeedee', forme: 'F' },
  { id: 'darmanitan', num: 555, baseSpecies: null, forme: null },
  { id: 'darmanitangalar', num: 555, baseSpecies: 'Darmanitan', forme: 'Galar' },
  { id: 'darmanitangalarzen', num: 555, baseSpecies: 'Darmanitan', forme: 'Galar-Zen' },
  { id: 'vivillon', num: 666, baseSpecies: null, forme: null },
];

const allForms = [...sneasel, ...wooper, ...tauros, ...necrozma, ...indeedee, ...darmanitan, ...vivillon];

describe('matchShowdownIds', () => {
  const ids = matchShowdownIds(allForms, showdown);

  it('matches default forms and exact formes', () => {
    expect(ids.get(194)).toBe('wooper');
    expect(ids.get(10253)).toBe('wooperpaldea');
  });

  it('matches formes that are a prefix of the PokeAPI form slug', () => {
    expect(ids.get(10250)).toBe('taurospaldeacombat');
    expect(ids.get(10251)).toBe('taurospaldeablaze');
    expect(ids.get(10355)).toBe('indeedeef');
    expect(ids.get(10177)).toBe('darmanitangalar');
  });

  it('matches PokeAPI form slugs that are a prefix of the Showdown forme', () => {
    expect(ids.get(10155)).toBe('necrozmaduskmane');
  });

  it('never matches forms that cannot be stored', () => {
    expect(ids.has(10178)).toBe(false);
  });

  it('leaves forms without a Showdown entry unmatched', () => {
    expect(ids.has(100194)).toBe(false);
    expect(ids.has(10001)).toBe(false);
  });
});

describe('availableForms', () => {
  const ids = matchShowdownIds(allForms, showdown);
  const slugs = (forms: FormRef[]) => forms.map((entry) => entry.formSlug);

  it('keeps only the regional form when the original is not in the game', () => {
    expect(slugs(availableForms(wooper, ids, new Set(['wooperpaldea'])))).toEqual(['paldea']);
  });

  it('lets unmatched gender and cosmetic forms follow the default form', () => {
    expect(slugs(availableForms(wooper, ids, new Set(['wooper'])))).toEqual([null, 'female']);
    expect(slugs(availableForms(vivillon, ids, new Set(['vivillon'])))).toEqual(['meadow', 'polar']);
  });

  it('drops forms that cannot be stored', () => {
    expect(
      slugs(
        availableForms(darmanitan, ids, new Set(['darmanitan', 'darmanitangalar', 'darmanitangalarzen'])),
      ),
    ).toEqual(['standard', 'galar-standard']);
  });

  it('lets the female variant of a regional form follow that regional form', () => {
    expect(slugs(availableForms(sneasel, ids, new Set(['sneaselhisui'])))).toEqual(['hisui', 'hisui-female']);
    expect(slugs(availableForms(sneasel, ids, new Set(['sneasel'])))).toEqual([null, 'female']);
  });
});

describe('introducedForms', () => {
  const order = new Map([
    [215, 3],
    [100215, 12],
    [10404, 26],
    [210404, 26],
    [666, 17],
    [10001, 17],
    [555, 15],
    [10177, 22],
    [10178, 22],
  ]);
  const introduced = (form: FormRef) => order.get(form.id) ?? 0;
  const slugs = (forms: FormRef[]) => forms.map((entry) => entry.formSlug);

  it('keeps the forms introduced up to the game and always the default form', () => {
    expect(slugs(introducedForms(sneasel, introduced, 5))).toEqual([null]);
    expect(slugs(introducedForms(sneasel, introduced, 14))).toEqual([null, 'female']);
    expect(slugs(introducedForms(vivillon, introduced, 17))).toEqual(['meadow', 'polar']);
  });

  it('drops forms that cannot be stored', () => {
    expect(slugs(introducedForms(darmanitan, introduced, 30))).toEqual(['standard', 'galar-standard']);
  });
});
