import { describe, expect, it } from 'vitest';

import { sortSavesByRecent } from './save-order';

describe('sortSavesByRecent', () => {
  it('puts the save opened last first', () => {
    const saves = [
      { id: 'a', lastOpenedAt: '2026-12-01T10:00:00.000Z', createdAt: '2026-11-01T10:00:00.000Z' },
      { id: 'b', lastOpenedAt: '2026-12-20T10:00:00.000Z', createdAt: '2026-11-02T10:00:00.000Z' },
      { id: 'c', lastOpenedAt: '2026-12-05T10:00:00.000Z', createdAt: '2026-11-03T10:00:00.000Z' },
    ];
    expect(sortSavesByRecent(saves).map((save) => save.id)).toEqual(['b', 'c', 'a']);
  });

  it('breaks ties with the newest save and leaves the input untouched', () => {
    const saves = [
      { id: 'old', lastOpenedAt: '2026-12-01T10:00:00.000Z', createdAt: '2026-11-01T10:00:00.000Z' },
      { id: 'new', lastOpenedAt: '2026-12-01T10:00:00.000Z', createdAt: '2026-11-09T10:00:00.000Z' },
    ];
    expect(sortSavesByRecent(saves).map((save) => save.id)).toEqual(['new', 'old']);
    expect(saves[0].id).toBe('old');
  });
});
