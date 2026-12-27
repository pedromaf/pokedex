import { describe, expect, it } from 'vitest';

import { gameRegion } from './game-regions';

describe('gameRegion', () => {
  it('uses the main region of the generation', () => {
    expect(gameRegion({ slug: 'emerald', generationId: 3 })).toBe('Hoenn');
    expect(gameRegion({ slug: 'scarlet-violet', generationId: 9 })).toBe('Paldea');
  });

  it('uses the region where remakes and Legends games take place', () => {
    expect(gameRegion({ slug: 'firered-leafgreen', generationId: 3 })).toBe('Kanto');
    expect(gameRegion({ slug: 'brilliant-diamond-shining-pearl', generationId: 8 })).toBe('Sinnoh');
    expect(gameRegion({ slug: 'legends-arceus', generationId: 8 })).toBe('Hisui');
    expect(gameRegion({ slug: 'legends-za', generationId: 9 })).toBe('Kalos');
  });
});
