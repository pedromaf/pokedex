import { describe, expect, it } from 'vitest';

import { digitsOnly, levelInput, parseLevel } from './game-limits';

describe('digitsOnly', () => {
  it('keeps only the digits of a trainer id', () => {
    expect(digitsOnly('12ab-34 56')).toBe('123456');
    expect(digitsOnly('')).toBe('');
  });
});

describe('levelInput', () => {
  it('keeps a level between 1 and 100 while typing', () => {
    expect(levelInput('5a0')).toBe('50');
    expect(levelInput('007')).toBe('7');
    expect(levelInput('0')).toBe('');
    expect(levelInput('250')).toBe('100');
  });
});

describe('parseLevel', () => {
  it('turns the typed level into a number or null', () => {
    expect(parseLevel('42')).toBe(42);
    expect(parseLevel('')).toBeNull();
    expect(parseLevel('999')).toBe(100);
  });
});
