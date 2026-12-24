import { describe, expect, it } from 'vitest';

import { matchesSearch } from './search';

describe('matchesSearch', () => {
  it('matches everything for an empty query', () => {
    expect(matchesSearch('  ', 'Pikachu', [25])).toBe(true);
  });

  it('matches names ignoring case and accents', () => {
    expect(matchesSearch('flabe', 'Flabébé', [669])).toBe(true);
    expect(matchesSearch('PIKA', 'Pikachu', [25])).toBe(true);
    expect(matchesSearch('raichu', 'Pikachu', [25])).toBe(false);
  });

  it('matches any of the numbers, with or without # and leading zeros', () => {
    expect(matchesSearch('#025', 'Pikachu', [25])).toBe(true);
    expect(matchesSearch('74', 'Pikachu', [74, 25])).toBe(true);
    expect(matchesSearch('2', 'Pikachu', [25])).toBe(false);
  });
});
