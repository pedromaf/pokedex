import { describe, expect, it } from 'vitest';

import { fillTrainerName, trainerIdConflict, trainerIdOwner } from './trainer-ids';

const pairs = [
  { name: 'Ash', id: '1' },
  { name: null, id: '5' },
  { name: ' Misty ', id: '7' },
];

describe('trainer IDs', () => {
  it('finds the name an ID belongs to', () => {
    expect(trainerIdOwner(pairs, '1')).toBe('Ash');
    expect(trainerIdOwner(pairs, '7')).toBe('Misty');
    expect(trainerIdOwner(pairs, '01')).toBeNull();
    expect(trainerIdOwner(pairs, '5')).toBeNull();
  });

  it('reports the other name when an ID is taken', () => {
    expect(trainerIdConflict(pairs, 'Gary', '1')).toBe('Ash');
    expect(trainerIdConflict(pairs, 'ash', '1')).toBe('Ash');
    expect(trainerIdConflict(pairs, ' Ash ', '1')).toBeNull();
    expect(trainerIdConflict(pairs, 'Misty', '7')).toBeNull();
    expect(trainerIdConflict(pairs, 'Gary', '2')).toBeNull();
    expect(trainerIdConflict(pairs, '', '1')).toBeNull();
  });

  it('fills the name of a known ID and gives back the typed one when the ID changes again', () => {
    const typed = fillTrainerName(pairs, '', 'Gary', null);
    expect(typed).toEqual({ name: 'Gary', fill: null });
    const known = fillTrainerName(pairs, '1', 'Gary', null);
    expect(known).toEqual({ name: 'Ash', fill: { before: 'Gary' } });
    expect(fillTrainerName(pairs, '12', known.name, known.fill)).toEqual({ name: 'Gary', fill: null });
    expect(fillTrainerName(pairs, '7', known.name, known.fill)).toEqual({
      name: 'Misty',
      fill: { before: 'Gary' },
    });
    expect(fillTrainerName(pairs, '1', 'Ash', null)).toEqual({ name: 'Ash', fill: null });
  });
});
