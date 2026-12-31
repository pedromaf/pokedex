import { describe, expect, it } from 'vitest';

import { typeGlow } from './type-colors';

describe('typeGlow', () => {
  it('lightens the type color a little', () => {
    expect(typeGlow('fire', 0.5)).toBe('rgba(234, 72, 73, 0.5)');
  });

  it('lightens dark type colors more so the glow stands out', () => {
    expect(typeGlow('dark', 0.5)).toBe('rgba(169, 157, 158, 0.5)');
  });

  it('falls back to the neutral color', () => {
    expect(typeGlow(undefined, 0.5)).toBe('rgba(164, 169, 176, 0.5)');
  });
});
