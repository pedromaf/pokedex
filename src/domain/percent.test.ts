import { describe, expect, it } from 'vitest';

import { formatPercent, progressPercent } from './percent';

describe('progressPercent', () => {
  it('is zero without progress or without a total', () => {
    expect(progressPercent(0, 400)).toBe(0);
    expect(progressPercent(3, 0)).toBe(0);
  });

  it('keeps one decimal below ten percent so early progress shows', () => {
    expect(progressPercent(6, 1025)).toBe(0.5);
    expect(progressPercent(1, 3000)).toBe(0);
    expect(progressPercent(99, 1025)).toBe(9.6);
  });

  it('rounds down to whole numbers from ten percent and never reports 100 early', () => {
    expect(progressPercent(18, 100)).toBe(18);
    expect(progressPercent(1024, 1025)).toBe(99);
    expect(progressPercent(1025, 1025)).toBe(100);
  });
});

describe('formatPercent', () => {
  it('uses the locale decimal separator', () => {
    expect(formatPercent(6, 1025, 'pt-BR')).toBe('0,5%');
    expect(formatPercent(6, 1025, 'en')).toBe('0.5%');
    expect(formatPercent(50, 100, 'pt-BR')).toBe('50%');
  });

  it('never shows zero once something is done', () => {
    expect(formatPercent(1, 3000, 'pt-BR')).toBe('<0,1%');
    expect(formatPercent(0, 3000, 'pt-BR')).toBe('0%');
  });
});
