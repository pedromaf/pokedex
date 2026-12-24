import { describe, expect, it } from 'vitest';

import { contains, slotAtPoint } from './grid';

const frame = { x: 100, y: 50, width: 300, height: 250 };

describe('slotAtPoint', () => {
  it('maps a point to its slot in row-major order', () => {
    expect(slotAtPoint(frame, 6, 5, 101, 51)).toBe(0);
    expect(slotAtPoint(frame, 6, 5, 399, 51)).toBe(5);
    expect(slotAtPoint(frame, 6, 5, 160, 110)).toBe(7);
    expect(slotAtPoint(frame, 6, 5, 399, 299)).toBe(29);
  });

  it('returns null outside the grid', () => {
    expect(slotAtPoint(frame, 6, 5, 99, 60)).toBeNull();
    expect(slotAtPoint(frame, 6, 5, 200, 300)).toBeNull();
  });
});

describe('contains', () => {
  it('includes the top-left edge and excludes the bottom-right edge', () => {
    expect(contains(frame, 100, 50)).toBe(true);
    expect(contains(frame, 400, 300)).toBe(false);
  });
});
