import { describe, expect, it } from 'vitest';

import {
  orderChanges,
  positionChanges,
  positionsAt,
  pushBounded,
  replayOrder,
  revertOrder,
  slotsFree,
} from './undo';

const at = (id: string, boxId: string | null, slot: number | null) => ({ id, boxId, slot });

describe('pushBounded', () => {
  it('keeps only the newest entries', () => {
    expect(pushBounded([1, 2, 3], 4, 3)).toEqual([2, 3, 4]);
  });
});

describe('positionChanges', () => {
  it('records only the Pokémon whose place changed', () => {
    const before = [at('a', 'b1', 0), at('b', 'b1', 1), at('c', 'b2', 0)];
    const after = [at('a', 'b1', 1), at('b', 'b1', 0), at('c', 'b2', 0)];
    expect(positionChanges(before, after)).toEqual([
      { id: 'a', from: { boxId: 'b1', slot: 0 }, to: { boxId: 'b1', slot: 1 } },
      { id: 'b', from: { boxId: 'b1', slot: 1 }, to: { boxId: 'b1', slot: 0 } },
    ]);
  });

  it('records a Pokémon taken out of its box', () => {
    expect(positionChanges([at('a', 'b1', 4)], [at('a', null, null)])).toEqual([
      { id: 'a', from: { boxId: 'b1', slot: 4 }, to: null },
    ]);
  });
});

describe('positionsAt and slotsFree', () => {
  const current = [at('a', 'b1', 0), at('b', 'b1', 1)];

  it('checks that the Pokémon are where the history expects', () => {
    expect(positionsAt(current, [{ id: 'a', at: { boxId: 'b1', slot: 0 } }])).toBe(true);
    expect(positionsAt(current, [{ id: 'a', at: { boxId: 'b1', slot: 1 } }])).toBe(false);
    expect(positionsAt(current, [{ id: 'z', at: null }])).toBe(false);
  });

  it('checks that slots are free, ignoring the Pokémon being moved', () => {
    expect(slotsFree(current, [{ boxId: 'b1', slot: 2 }], new Set())).toBe(true);
    expect(slotsFree(current, [{ boxId: 'b1', slot: 1 }], new Set())).toBe(false);
    expect(slotsFree(current, [{ boxId: 'b1', slot: 1 }], new Set(['b']))).toBe(true);
  });
});

describe('box order', () => {
  const before = ['x', 'y', 'z', 'w'];
  const after = ['y', 'z', 'x', 'w'];
  const changes = orderChanges(before, after);

  it('stores only the boxes that moved', () => {
    expect(changes.map((change) => change.id)).toEqual(['y', 'z', 'x']);
  });

  it('reverts and replays the order from the changes alone', () => {
    expect(revertOrder(after, changes)).toEqual(before);
    expect(replayOrder(before, changes)).toEqual(after);
  });

  it('refuses when the boxes moved again since', () => {
    expect(revertOrder(['w', 'x', 'y', 'z'], changes)).toBeNull();
  });
});
