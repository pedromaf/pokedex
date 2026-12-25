import { describe, expect, it } from 'vitest';

import { digitsOnly } from './game-limits';

describe('digitsOnly', () => {
  it('keeps only the digits of a trainer id', () => {
    expect(digitsOnly('12ab-34 56')).toBe('123456');
    expect(digitsOnly('')).toBe('');
  });
});
