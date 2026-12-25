import { describe, expect, it } from 'vitest';

import { type AssetForm, resolveCrySource, resolveSpriteSource } from './resolve.ts';

function form(partial: Partial<AssetForm> & Pick<AssetForm, 'id' | 'speciesId' | 'pokemonId'>): AssetForm {
  return { formSlug: null, isDefault: false, spriteFemale: false, ...partial };
}

const sprites = new Set([
  '25.png',
  'shiny/25.png',
  'female/25.png',
  'shiny/female/25.png',
  '201-a.png',
  '201-b.png',
  'shiny/201-b.png',
  '678.png',
  '10025.png',
  '10253.png',
  '666.png',
]);

describe('resolveSpriteSource', () => {
  it('uses the pokemon id for default and own-pokemon forms', () => {
    expect(resolveSpriteSource(form({ id: 25, speciesId: 25, pokemonId: 25, isDefault: true }), 'normal', sprites)).toBe(
      '25.png',
    );
    expect(
      resolveSpriteSource(form({ id: 10253, speciesId: 194, pokemonId: 10253, formSlug: 'paldea' }), 'normal', sprites),
    ).toBe('10253.png');
  });

  it('uses the female folder for forms drawn from the female sprite', () => {
    const female = form({ id: 100025, speciesId: 25, pokemonId: 25, formSlug: 'female', spriteFemale: true });
    expect(resolveSpriteSource(female, 'normal', sprites)).toBe('female/25.png');
    expect(resolveSpriteSource(female, 'shiny', sprites)).toBe('shiny/female/25.png');
  });

  it('prefers the species-form file for cosmetic forms and falls back to the plain file', () => {
    expect(resolveSpriteSource(form({ id: 10001, speciesId: 201, pokemonId: 201, formSlug: 'b' }), 'shiny', sprites)).toBe(
      'shiny/201-b.png',
    );
    expect(
      resolveSpriteSource(form({ id: 666, speciesId: 666, pokemonId: 666, formSlug: 'meadow', isDefault: true }), 'normal', sprites),
    ).toBe('666.png');
    expect(
      resolveSpriteSource(form({ id: 678, speciesId: 678, pokemonId: 678, formSlug: 'male', isDefault: true }), 'normal', sprites),
    ).toBe('678.png');
  });

  it('falls back to the official artwork when HOME has no render', () => {
    const artwork = new Set([...sprites, 'official-artwork/10080.png', 'official-artwork/shiny/10080.png']);
    const rockStar = form({ id: 10182, speciesId: 25, pokemonId: 10080 });
    expect(resolveSpriteSource(rockStar, 'normal', artwork)).toBe('official-artwork/10080.png');
    expect(resolveSpriteSource(rockStar, 'shiny', artwork)).toBe('official-artwork/shiny/10080.png');
    expect(resolveSpriteSource(form({ id: 10025, speciesId: 25, pokemonId: 10025 }), 'normal', artwork)).toBe('10025.png');
  });

  it('returns null when no file exists', () => {
    expect(resolveSpriteSource(form({ id: 9, speciesId: 9, pokemonId: 9 }), 'normal', sprites)).toBeNull();
  });
});

describe('resolveCrySource', () => {
  const cries = new Set(['latest/25.ogg', 'latest/10253.ogg', 'legacy/25.ogg']);

  it('uses the form pokemon cry when it exists', () => {
    expect(resolveCrySource(form({ id: 10253, speciesId: 194, pokemonId: 10253 }), 'latest', 194, cries)).toEqual({
      pokemonId: 10253,
      path: 'latest/10253.ogg',
    });
  });

  it('falls back to the species default cry', () => {
    expect(resolveCrySource(form({ id: 10094, speciesId: 25, pokemonId: 10094 }), 'latest', 25, cries)).toEqual({
      pokemonId: 25,
      path: 'latest/25.ogg',
    });
  });

  it('returns null when neither exists', () => {
    expect(resolveCrySource(form({ id: 194, speciesId: 194, pokemonId: 194 }), 'legacy', 194, cries)).toBeNull();
  });
});
