import { describe, expect, it } from 'vitest';

import { isOneWayTransfer, moveBlock, moveBlockFromHint, type PlacementFacts, placementBlock } from './transfer';

const bankBulbasaur: PlacementFacts = {
  formBankCompatible: true,
  originBankCompatible: true,
  reachedHome: false,
  currentKind: 'bank',
};

const homePikachu: PlacementFacts = {
  formBankCompatible: true,
  originBankCompatible: null,
  reachedHome: true,
  currentKind: 'home',
};

describe('placementBlock', () => {
  it('always accepts HOME', () => {
    expect(placementBlock({ ...bankBulbasaur, formBankCompatible: false }, 'home')).toBeNull();
  });

  it('keeps Pokémon that reached HOME out of Pokémon Bank', () => {
    expect(placementBlock(homePikachu, 'bank')).toBe('home_to_bank');
  });

  it('keeps newer forms and Switch-era Pokémon out of Pokémon Bank', () => {
    expect(placementBlock({ ...bankBulbasaur, formBankCompatible: false }, 'bank')).toBe('form_not_in_bank');
    expect(placementBlock({ ...bankBulbasaur, originBankCompatible: false }, 'bank')).toBe('origin_not_in_bank');
  });

  it('accepts Bank-era Pokémon in Pokémon Bank', () => {
    expect(placementBlock(bankBulbasaur, 'bank')).toBeNull();
    expect(placementBlock({ ...bankBulbasaur, originBankCompatible: null, currentKind: null }, 'bank')).toBeNull();
  });
});

describe('moveBlock', () => {
  it('rejects a swap that would send the occupant to Pokémon Bank', () => {
    expect(moveBlock(bankBulbasaur, 'home', homePikachu)).toBe('home_to_bank');
  });

  it('accepts swaps inside the same storage', () => {
    expect(moveBlock(homePikachu, 'home', { ...homePikachu })).toBeNull();
    expect(moveBlock(bankBulbasaur, 'bank', { ...bankBulbasaur })).toBeNull();
  });

  it('rejects an unboxed Pokémon onto an occupied slot', () => {
    expect(moveBlock({ ...homePikachu, currentKind: null }, 'home', homePikachu)).toBe('slot_occupied');
  });
});

describe('isOneWayTransfer', () => {
  it('flags Bank to HOME only', () => {
    expect(isOneWayTransfer('bank', 'home')).toBe(true);
    expect(isOneWayTransfer('home', 'home')).toBe(false);
    expect(isOneWayTransfer(null, 'home')).toBe(false);
  });
});

describe('moveBlockFromHint', () => {
  it('reads the reason from a database error hint', () => {
    expect(moveBlockFromHint('home_to_bank')).toBe('home_to_bank');
    expect(moveBlockFromHint('something else')).toBeNull();
    expect(moveBlockFromHint(undefined)).toBeNull();
  });
});
