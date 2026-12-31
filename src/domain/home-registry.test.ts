import { describe, expect, it } from 'vitest';

import { formRegistrationIds, parseDexRecord, type Registration, registeredForms } from './home-registry';

const rows: Registration[] = [
  { id: 'a', formId: 25, isShiny: false, originGameId: 1 },
  { id: 'b', formId: 25, isShiny: false, originGameId: null },
  { id: 'c', formId: 25, isShiny: true, originGameId: 1 },
  { id: 'd', formId: 4, isShiny: true, originGameId: null },
];

describe('HOME registry', () => {
  it('reads the record from the route with a fallback', () => {
    expect(parseDexRecord('registered', 'stored')).toBe('registered');
    expect(parseDexRecord('stored', 'registered')).toBe('stored');
    expect(parseDexRecord(undefined, 'stored')).toBe('stored');
    expect(parseDexRecord('other', 'registered')).toBe('registered');
  });

  it('collects the registered forms of one mode plus what is stored', () => {
    expect([...registeredForms(rows, false)]).toEqual([25]);
    expect([...registeredForms(rows, true, [1])].sort((x, y) => x - y)).toEqual([1, 4, 25]);
  });

  it('finds every registration of a form in one mode', () => {
    expect(formRegistrationIds(rows, 25, false)).toEqual(['a', 'b']);
    expect(formRegistrationIds(rows, 25, true)).toEqual(['c']);
    expect(formRegistrationIds(rows, 7, false)).toEqual([]);
  });
});
