import { describe, expect, it } from 'vitest';

import { storageUsage } from './storage-usage';

describe('storageUsage', () => {
  it('counts Pokémon and used boxes of one storage only', () => {
    const storage = { id: 'home', slotsPerBox: 30, boxes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };
    const pokemon = [{ boxId: 'a' }, { boxId: 'a' }, { boxId: 'c' }, { boxId: 'bank-box' }, { boxId: null }];
    expect(storageUsage(storage, pokemon)).toEqual({ occupied: 3, capacity: 90, boxesUsed: 2, boxes: 3 });
  });
});
