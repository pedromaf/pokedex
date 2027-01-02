import { describe, expect, it } from 'vitest';

import { type AddTemplate, templateDetails, type TemplateTarget, templateFrom } from './add-template';
import { type DexNumbers, type OriginPokedex } from './origin';

const pokedexes: OriginPokedex[] = [
  {
    id: 33,
    name: 'Blueberry',
    shortName: 'BB',
    versionGroupId: 25,
    isDlc: true,
    isNational: false,
    sortOrder: 9,
  },
  {
    id: 32,
    name: 'Kitakami',
    shortName: 'KI',
    versionGroupId: 25,
    isDlc: true,
    isNational: false,
    sortOrder: 8,
  },
  {
    id: 31,
    name: 'Paldea',
    shortName: 'PA',
    versionGroupId: 25,
    isDlc: false,
    isNational: false,
    sortOrder: 7,
  },
  {
    id: 27,
    name: 'Galar',
    shortName: 'GA',
    versionGroupId: 20,
    isDlc: false,
    isNational: false,
    sortOrder: 1,
  },
];

const dexNumbers: DexNumbers = new Map([
  [31, new Map([[25, 74]])],
  [
    32,
    new Map([
      [25, 57],
      [167, 1],
    ]),
  ],
  [33, new Map([[1, 100]])],
]);

const games = [
  { id: 40, versionGroupId: 25, offeredAsOrigin: true },
  { id: 30, versionGroupId: 20, offeredAsOrigin: true },
  { id: 99, versionGroupId: 99, offeredAsOrigin: false },
];

const template: AddTemplate = {
  level: 63,
  ballId: 17,
  gender: 'female',
  originGameId: 40,
  originPokedexId: 32,
  originDexNational: false,
  otName: 'Pedro',
  otId: '123456',
};

function target(overrides: Partial<TemplateTarget> = {}): TemplateTarget {
  return {
    form: { id: 25, speciesId: 25, regional: false, gender: null },
    genderRate: 4,
    saveGame: null,
    games,
    pokedexes,
    dexNumbers,
    availability: { formGroups: new Map(), dexedGroups: new Set([25, 20]), catchable: { 25: [25, 167] } },
    ...overrides,
  };
}

describe('templateFrom', () => {
  it('keeps only the remembered fields', () => {
    expect(templateFrom({ level: 5, ballId: 4, otName: 'Ash' })).toEqual({
      level: 5,
      ballId: 4,
      gender: null,
      originGameId: null,
      originPokedexId: null,
      originDexNational: false,
      otName: 'Ash',
      otId: null,
    });
  });
});

describe('templateDetails', () => {
  it('reuses level, ball, gender, origin and trainer outside saves', () => {
    expect(templateDetails(template, target())).toEqual({
      level: 63,
      ballId: 17,
      gender: 'female',
      otName: 'Pedro',
      otId: '123456',
      originGameId: 40,
      originPokedexId: 32,
      originDexNational: false,
    });
  });

  it('drops the gender when the species has no choice', () => {
    expect(templateDetails(template, target({ genderRate: -1 })).gender).toBeUndefined();
    expect(templateDetails(template, target({ genderRate: 0 })).gender).toBeUndefined();
    const fixed = target({ form: { id: 25, speciesId: 25, regional: false, gender: 'male' } });
    expect(templateDetails(template, fixed).gender).toBeUndefined();
  });

  it('falls back to the first dex when the species is not in the remembered one', () => {
    const details = templateDetails(
      { ...template, originPokedexId: 33 },
      target({ form: { id: 167, speciesId: 167, regional: false, gender: null } }),
    );
    expect(details.originPokedexId).toBe(32);
  });

  it('uses the national dex when the game dexes do not list the species', () => {
    const details = templateDetails(
      { ...template, originGameId: 30 },
      target({
        availability: { formGroups: new Map([[25, new Set([20])]]), dexedGroups: new Set(), catchable: null },
      }),
    );
    expect(details).toMatchObject({ originGameId: 30, originPokedexId: null, originDexNational: true });
  });

  it('keeps the national choice', () => {
    const details = templateDetails(
      { ...template, originDexNational: true, originPokedexId: null },
      target(),
    );
    expect(details).toMatchObject({ originPokedexId: null, originDexNational: true });
  });

  it('leaves the origin empty when the form cannot come from the remembered game', () => {
    const details = templateDetails(
      template,
      target({ form: { id: 1, speciesId: 1, regional: false, gender: null } }),
    );
    expect(details.originGameId).toBeUndefined();
    expect(details.originPokedexId).toBeUndefined();
    expect(details).toMatchObject({ level: 63, ballId: 17, otName: 'Pedro' });
  });

  it('inside a save keeps the save game and picks a dex that lists the species', () => {
    const saveGame = { id: 40, versionGroupId: 25 };
    expect(templateDetails(template, target({ saveGame }))).toEqual({
      level: 63,
      ballId: 17,
      gender: 'female',
      originGameId: 40,
      originPokedexId: 32,
    });
    const details = templateDetails(
      { ...template, originPokedexId: 33 },
      target({ saveGame, form: { id: 25, speciesId: 25, regional: false, gender: null } }),
    );
    expect(details.originPokedexId).toBe(31);
  });
});
