import { describe, expect, it } from 'vitest';

import { groupByLocation, groupEncounters } from './encounters';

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

describe('groupByLocation', () => {
  it('keeps the rows of each location together in their first order', () => {
    const rows = groupEncounters([
      ['Route 2', 'Walking', 4, 4, 5, ''],
      ['Route 3', 'Walking', 6, 6, 10, ''],
      ['Route 2', 'Surfing', 10, 20, 30, ''],
    ]);
    expect(
      groupByLocation(rows).map(({ location, rows: entries }) => [
        location,
        entries.map(({ method }) => method),
      ]),
    ).toEqual([
      ['Route 2', ['Walking', 'Surfing']],
      ['Route 3', ['Walking']],
    ]);
  });
});
