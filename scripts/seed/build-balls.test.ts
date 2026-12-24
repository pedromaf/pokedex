import { describe, expect, it } from 'vitest';

import { buildBalls } from './build-balls.ts';

const items = [
  { id: '1', identifier: 'master-ball', category_id: '34' },
  { id: '4', identifier: 'poke-ball', category_id: '34' },
  { id: '6', identifier: 'net-ball', category_id: '33' },
  { id: '449', identifier: 'lure-ball', category_id: '39' },
  { id: '2220', identifier: 'lapoke-ball', category_id: '34' },
  { id: '50', identifier: 'rare-candy', category_id: '29' },
];

const names = [
  { item_id: '1', local_language_id: '9', name: 'Master Ball' },
  { item_id: '4', local_language_id: '9', name: 'Poké Ball' },
  { item_id: '4', local_language_id: '1', name: 'モンスターボール' },
  { item_id: '6', local_language_id: '9', name: 'Net Ball' },
  { item_id: '449', local_language_id: '9', name: 'Lure Ball' },
  { item_id: '2220', local_language_id: '9', name: 'Poké Ball' },
  { item_id: '50', local_language_id: '9', name: 'Rare Candy' },
];

describe('buildBalls', () => {
  it('keeps only ball categories in a stable display order', () => {
    expect(buildBalls(items, names).map((ball) => ball.slug)).toEqual([
      'poke-ball',
      'master-ball',
      'net-ball',
      'lure-ball',
      'lapoke-ball',
    ]);
  });

  it('flags the Hisuian balls and uses English names', () => {
    const hisuian = buildBalls(items, names).find((ball) => ball.slug === 'lapoke-ball');
    expect(hisuian).toMatchObject({ id: 2220, name: 'Poké Ball', is_hisuian: true });
  });

  it('fails when a ball has no English name', () => {
    expect(() => buildBalls(items, names.filter((row) => row.item_id !== '6'))).toThrow('net-ball');
  });
});
