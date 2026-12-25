import { describe, expect, it } from 'vitest';

import { canOriginateIn, type OriginAvailability } from './origin-availability';

const data: OriginAvailability = {
  formGroups: new Map([
    [4, new Set([1, 7])],
    [10205, new Set([17])],
  ]),
  dexedGroups: new Set([1, 7, 8, 17]),
  catchable: { 8: [37, 38], 12: [196] },
};

const charmander = { id: 4, speciesId: 4, regional: false };

describe('canOriginateIn', () => {
  it('accepts a game whose dex lists the form', () => {
    expect(canOriginateIn(charmander, 7, data)).toBe(true);
  });

  it('refuses a game that neither lists nor lets you catch the species', () => {
    expect(canOriginateIn(charmander, 8, data)).toBe(false);
  });

  it('accepts a species caught outside the regional dex', () => {
    expect(canOriginateIn({ id: 37, speciesId: 37, regional: false }, 8, data)).toBe(true);
  });

  it('keeps regional forms to the games whose dex lists them', () => {
    expect(canOriginateIn({ id: 10205, speciesId: 37, regional: true }, 8, data)).toBe(false);
    expect(canOriginateIn({ id: 10205, speciesId: 37, regional: true }, 17, data)).toBe(true);
  });

  it('uses the encounters of games without a dex and accepts anything where there is no data', () => {
    expect(canOriginateIn(charmander, 12, data)).toBe(false);
    expect(canOriginateIn(charmander, 100, data)).toBe(true);
  });
});
