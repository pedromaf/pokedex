import { describe, expect, it } from 'vitest';

import { classifyForm, type FormFacts, type FormOverrides } from './classify.ts';

const overrides: FormOverrides = {
  heldItem: ['giratina-origin'],
  heldItemPrefixes: ['arceus-'],
  battleOnly: ['koraidon-limited-build', 'minior-red'],
  unobtainable: ['pikachu-cosplay', 'eternatus-eternamax'],
  unobtainablePrefixes: ['scatterbug-'],
  maleOnly: ['pikachu-original-cap'],
  femaleRegional: ['sneasel-hisui'],
  noShiny: [],
};

function facts(partial: Partial<FormFacts> & Pick<FormFacts, 'slug'>): FormFacts {
  return {
    formSlug: '',
    isSpeciesDefault: false,
    hasOwnPokemon: false,
    isBattleOnly: false,
    isMega: false,
    speciesHasFemaleForm: false,
    ...partial,
  };
}

describe('classifyForm', () => {
  it('classifies the species default form as storable default', () => {
    expect(classifyForm(facts({ slug: 'bulbasaur', isSpeciesDefault: true }), overrides)).toEqual({
      kind: 'default',
      regionSlug: null,
      gender: null,
      isStorable: true,
    });
  });

  it('marks the default form as male when the species has a female form', () => {
    const result = classifyForm(
      facts({ slug: 'meowstic-male', formSlug: 'male', isSpeciesDefault: true, speciesHasFemaleForm: true }),
      overrides,
    );
    expect(result).toMatchObject({ kind: 'default', gender: 'male' });
  });

  it('classifies female forms as gender forms', () => {
    expect(
      classifyForm(facts({ slug: 'indeedee-female', formSlug: 'female', hasOwnPokemon: true }), overrides),
    ).toMatchObject({ kind: 'gender', gender: 'female', isStorable: true });
  });

  it.each([
    ['raichu-alola', 'alola', 'alola'],
    ['darmanitan-galar-standard', 'galar-standard', 'galar'],
    ['tauros-paldea-aqua-breed', 'paldea-aqua-breed', 'paldea'],
    ['zorua-hisui', 'hisui', 'hisui'],
  ])('classifies %s as a regional form of %s', (slug, formSlug, region) => {
    expect(classifyForm(facts({ slug, formSlug, hasOwnPokemon: true }), overrides)).toMatchObject({
      kind: 'regional',
      regionSlug: region,
      isStorable: true,
    });
  });

  it('does not treat the Alola cap Pikachu as a regional form', () => {
    expect(
      classifyForm(facts({ slug: 'pikachu-alola-cap', formSlug: 'alola-cap', hasOwnPokemon: true }), overrides),
    ).toMatchObject({ kind: 'alternate', regionSlug: null });
  });

  it('puts battle-only, mega and gigantamax forms out of boxes', () => {
    expect(classifyForm(facts({ slug: 'darmanitan-galar-zen', formSlug: 'galar-zen', isBattleOnly: true }), overrides))
      .toMatchObject({ kind: 'battle_only', isStorable: false });
    expect(classifyForm(facts({ slug: 'venusaur-mega', formSlug: 'mega', isMega: true }), overrides)).toMatchObject({
      kind: 'mega',
      isStorable: false,
    });
    expect(classifyForm(facts({ slug: 'pikachu-gmax', formSlug: 'gmax', hasOwnPokemon: true }), overrides)).toMatchObject({
      kind: 'gigantamax',
      isStorable: false,
    });
    expect(classifyForm(facts({ slug: 'koraidon-limited-build', formSlug: 'limited-build' }), overrides)).toMatchObject({
      kind: 'battle_only',
    });
  });

  it('marks overridden, totem and indistinguishable forms as unobtainable', () => {
    for (const slug of ['pikachu-cosplay', 'raticate-totem-alola', 'mimikyu-totem-disguised', 'scatterbug-polar']) {
      expect(classifyForm(facts({ slug }), overrides)).toMatchObject({ kind: 'unobtainable', isStorable: false });
    }
    expect(
      classifyForm(facts({ slug: 'scatterbug-icy-snow', formSlug: 'icy-snow', isSpeciesDefault: true }), overrides)
        .kind,
    ).toBe('default');
  });

  it('classifies forms that depend on a held item', () => {
    expect(classifyForm(facts({ slug: 'arceus-fire', formSlug: 'fire' }), overrides)).toMatchObject({
      kind: 'held_item',
      isStorable: true,
    });
    expect(
      classifyForm(facts({ slug: 'giratina-origin', formSlug: 'origin', hasOwnPokemon: true }), overrides).kind,
    ).toBe('held_item');
    expect(classifyForm(facts({ slug: 'arceus-normal', isSpeciesDefault: true }), overrides).kind).toBe('default');
  });

  it('separates alternate forms with their own data from cosmetic forms', () => {
    expect(classifyForm(facts({ slug: 'rotom-wash', formSlug: 'wash', hasOwnPokemon: true }), overrides).kind).toBe(
      'alternate',
    );
    expect(classifyForm(facts({ slug: 'vivillon-polar', formSlug: 'polar' }), overrides).kind).toBe('cosmetic');
  });

  it('marks male-only alternate forms as male', () => {
    expect(
      classifyForm(facts({ slug: 'pikachu-original-cap', formSlug: 'original-cap', hasOwnPokemon: true }), overrides),
    ).toMatchObject({ kind: 'alternate', gender: 'male' });
  });

  it('marks regional forms with a female variant as male', () => {
    expect(
      classifyForm(facts({ slug: 'sneasel-hisui', formSlug: 'hisui', hasOwnPokemon: true }), overrides),
    ).toMatchObject({ kind: 'regional', gender: 'male' });
  });
});
