import { describe, expect, it } from 'vitest';

import { fetchAll } from './fetch-all';

describe('fetchAll', () => {
  it('requests pages until one comes back short', async () => {
    const source = Array.from({ length: 2500 }, (_, index) => index);
    const ranges: [number, number][] = [];
    const rows = await fetchAll(async (from, to) => {
      ranges.push([from, to]);
      return { data: source.slice(from, to + 1), error: null };
    });
    expect(rows).toHaveLength(2500);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('throws the page error', async () => {
    const failure = new Error('boom');
    await expect(fetchAll(async () => ({ data: null, error: failure }))).rejects.toBe(failure);
  });
});
