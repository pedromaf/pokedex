import { describe, expect, it } from 'vitest';

import { contrastRatio, typeColors, typeGlow, typeTint } from './type-colors';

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

describe('typeTint', () => {
  it('tints the badge with the type color', () => {
    const tint = typeTint('fire');
    expect(tint.background).toBe('rgba(230, 40, 41, 0.2)');
    expect(tint.border).toBe('rgba(230, 40, 41, 0.55)');
  });

  it('lightens the label until it reads well on the dark surface', () => {
    for (const slug of Object.keys(typeColors))
      expect(contrastRatio(typeTint(slug).text, '#161820')).toBeGreaterThanOrEqual(7);
  });
});
