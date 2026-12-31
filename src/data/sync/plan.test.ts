import { describe, expect, it } from 'vitest';

import { backupSummary, planSync } from './plan';

const empty = { saves: 0, pokemon: 0, progress: 0 };

describe('sync plan', () => {
  it('summarises a backup', () => {
    expect(
      backupSummary({
        saves: [{ progress: [{}, {}], megaProgress: [{}] }, { progress: [] }],
        pokemon: [{}, {}, {}],
      }),
    ).toEqual({ saves: 2, pokemon: 3, progress: 3 });
    expect(backupSummary(null)).toEqual(empty);
  });

  it('sends the side with data to the empty one and asks when both have data', () => {
    const filled = { saves: 1, pokemon: 0, progress: 0 };
    expect(planSync(empty, empty)).toBe('nothing');
    expect(planSync(filled, empty)).toBe('upload');
    expect(planSync(empty, filled)).toBe('download');
    expect(planSync(filled, { ...filled, pokemon: 4 })).toBe('choose');
  });
});
