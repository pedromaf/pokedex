import { describe, expect, it } from 'vitest';

import { moveBoxes } from './box-order';

const order = ['A', 'B', 'C', 'D', 'E', 'F'];

describe('moveBoxes in swap mode', () => {
  it('swaps one box with the target', () => {
    expect(moveBoxes(order, ['A'], 'A', 3, 'swap')).toEqual(['D', 'B', 'C', 'A', 'E', 'F']);
  });

  it('keeps the spacing of a non-adjacent selection', () => {
    expect(moveBoxes(order, ['A', 'C'], 'A', 3, 'swap')).toEqual(['D', 'B', 'F', 'A', 'E', 'C']);
  });

  it('handles targets that overlap the selection', () => {
    expect(moveBoxes(order, ['A', 'B'], 'A', 1, 'swap')).toEqual(['C', 'A', 'B', 'D', 'E', 'F']);
  });

  it('refuses a move that would push boxes past the end', () => {
    expect(moveBoxes(order, ['A', 'C'], 'A', 5, 'swap')).toBeNull();
  });

  it('anchors on the dragged box, not the first one', () => {
    expect(moveBoxes(order, ['B', 'D'], 'D', 4, 'swap')).toEqual(['A', 'C', 'B', 'E', 'D', 'F']);
  });
});

describe('moveBoxes in reorder mode', () => {
  it('inserts one box and shifts the rest', () => {
    expect(moveBoxes(order, ['A'], 'A', 3, 'reorder')).toEqual(['B', 'C', 'D', 'A', 'E', 'F']);
    expect(moveBoxes(order, ['E'], 'E', 1, 'reorder')).toEqual(['A', 'E', 'B', 'C', 'D', 'F']);
  });

  it('lands a non-adjacent selection in sequence', () => {
    expect(moveBoxes(order, ['B', 'E'], 'B', 0, 'reorder')).toEqual(['B', 'E', 'A', 'C', 'D', 'F']);
  });

  it('clamps the block to the end', () => {
    expect(moveBoxes(order, ['A', 'B'], 'A', 5, 'reorder')).toEqual(['C', 'D', 'E', 'F', 'A', 'B']);
  });
});

describe('moveBoxes guards', () => {
  it('returns null when nothing changes or the input is invalid', () => {
    expect(moveBoxes(order, ['C'], 'C', 2, 'swap')).toBeNull();
    expect(moveBoxes(order, ['C'], 'C', 2, 'reorder')).toBeNull();
    expect(moveBoxes(order, ['A'], 'B', 2, 'swap')).toBeNull();
    expect(moveBoxes(order, ['Z'], 'Z', 2, 'swap')).toBeNull();
    expect(moveBoxes(order, ['A'], 'A', 9, 'swap')).toBeNull();
  });
});
