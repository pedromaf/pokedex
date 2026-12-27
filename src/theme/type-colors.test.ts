import { describe, expect, it } from 'vitest';

import { contrastRatio, typeColor, typeColors, typeGlow, typeTextColor } from './type-colors';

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

describe('typeTextColor', () => {
  it('uses dark text on light type colors', () => {
    expect(typeTextColor('electric')).toBe('#111318');
    expect(typeTextColor('normal')).toBe('#111318');
  });

  it('keeps white text on dark type colors', () => {
    expect(typeTextColor('ghost')).toBe('#FFFFFF');
    expect(typeTextColor('dragon')).toBe('#FFFFFF');
  });

  it('always picks a readable pair', () => {
    for (const slug of Object.keys(typeColors))
      expect(contrastRatio(typeColor(slug), typeTextColor(slug))).toBeGreaterThanOrEqual(4.3);
  });
});
