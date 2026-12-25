import { describe, expect, it } from 'vitest';

import { damageFactor, type PokedataCommon } from './pokedata';

const common = {
  efficacy: {
    13: { 3: 200, 11: 200, 5: 0 },
    11: { 10: 200, 11: 50 },
  },
} as unknown as PokedataCommon;

describe('damageFactor', () => {
  it('multiplies the factor against each defending type', () => {
    expect(damageFactor(common, 13, [11, 3])).toBe(4);
    expect(damageFactor(common, 13, [5, 3])).toBe(0);
    expect(damageFactor(common, 11, [11])).toBe(0.5);
  });

  it('treats a missing pair as neutral', () => {
    expect(damageFactor(common, 11, [1])).toBe(1);
  });
});
