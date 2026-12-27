import { describe, expect, it } from 'vitest';

import {
  digitsOnly,
  levelInput,
  parseLevel,
  trainerIdFits,
  trainerIdMaxLength,
  trainerNameMaxLength,
} from './game-limits';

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

describe('trainerNameMaxLength', () => {
  it('allows 7 characters up to Generation V and 12 from Generation VI on', () => {
    expect(trainerNameMaxLength(1)).toBe(7);
    expect(trainerNameMaxLength(5)).toBe(7);
    expect(trainerNameMaxLength(6)).toBe(12);
    expect(trainerNameMaxLength(9)).toBe(12);
  });

  it('allows 12 characters when the game is unknown', () => {
    expect(trainerNameMaxLength(null)).toBe(12);
    expect(trainerNameMaxLength(undefined)).toBe(12);
  });
});

describe('trainer id limits', () => {
  it('allows 5 digits up to 65535 through Generation VI', () => {
    expect(trainerIdMaxLength(6)).toBe(5);
    expect(trainerIdFits('65535', 3)).toBe(true);
    expect(trainerIdFits('00042', 1)).toBe(true);
    expect(trainerIdFits('65536', 6)).toBe(false);
    expect(trainerIdFits('123456', 4)).toBe(false);
  });

  it('allows 6 digits from Generation VII on, or when the game is unknown', () => {
    expect(trainerIdMaxLength(7)).toBe(6);
    expect(trainerIdFits('999999', 9)).toBe(true);
    expect(trainerIdFits('999999', null)).toBe(true);
    expect(trainerIdFits('', 3)).toBe(true);
  });
});
