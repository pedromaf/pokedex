import { describe, expect, it } from 'vitest';

import { groupEncounters } from './encounters';

describe('groupEncounters', () => {
  it('merges rows that only differ by condition', () => {
    expect(
      groupEncounters([
        ['Route 2', 'Walking', 4, 4, 5, 'During the day'],
        ['Route 2', 'Walking', 4, 4, 5, 'At night'],
        ['Route 2', 'Walking', 4, 4, 5, 'At night'],
        ['Route 2', 'Surfing', 10, 20, 30, ''],
      ]),
    ).toEqual([
      {
        location: 'Route 2',
        method: 'Walking',
        minLevel: 4,
        maxLevel: 4,
        chance: 5,
        conditions: ['During the day', 'At night'],
      },
      { location: 'Route 2', method: 'Surfing', minLevel: 10, maxLevel: 20, chance: 30, conditions: [] },
    ]);
  });
});
