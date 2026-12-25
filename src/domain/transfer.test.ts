import { describe, expect, it } from 'vitest';

import {
  gameEntryBlock,
  LETS_GO_GROUP,
  isOneWayTransfer,
  moveBlock,
  moveBlockFromHint,
  type PlacementFacts,
  placementBlock,
  type StorageRef,
} from './transfer';

const home: StorageRef = { id: 'home', kind: 'home', connection: null, receives: true };
const bank: StorageRef = { id: 'bank', kind: 'bank', connection: null, receives: true };
const scarlet: StorageRef = { id: 'scarlet', kind: 'save', connection: 'home', receives: true };
const violet: StorageRef = { id: 'violet', kind: 'save', connection: 'home', receives: true };
const fireRedSwitch: StorageRef = { id: 'frlg', kind: 'save', connection: 'home', receives: false };
const x: StorageRef = { id: 'x', kind: 'save', connection: 'bank', receives: true };
const emerald: StorageRef = { id: 'emerald', kind: 'save', connection: 'bank', receives: false };

const bankBulbasaur: PlacementFacts = {
  formBankCompatible: true,
  originBankCompatible: true,
  reachedHome: false,
  current: bank,
};

const homePikachu: PlacementFacts = {
  formBankCompatible: true,
  originBankCompatible: null,
  reachedHome: true,
  current: home,
};

const at = (facts: PlacementFacts, current: StorageRef | null): PlacementFacts => ({ ...facts, current });

describe('placementBlock', () => {
  it('always accepts HOME from HOME and Bank', () => {
    expect(placementBlock({ ...bankBulbasaur, formBankCompatible: false }, home)).toBeNull();
  });

  it('keeps Pokémon that reached HOME out of Pokémon Bank', () => {
    expect(placementBlock(homePikachu, bank)).toBe('home_to_bank');
  });

  it('keeps newer forms and Switch-era Pokémon out of Pokémon Bank', () => {
    const loose = at(bankBulbasaur, null);
    expect(placementBlock({ ...loose, formBankCompatible: false }, bank)).toBe('form_not_in_bank');
    expect(placementBlock({ ...loose, originBankCompatible: false }, bank)).toBe('origin_not_in_bank');
  });

  it('accepts Bank-era Pokémon in Pokémon Bank', () => {
    expect(placementBlock(bankBulbasaur, bank)).toBeNull();
    expect(placementBlock({ ...bankBulbasaur, originBankCompatible: null, current: null }, bank)).toBeNull();
  });

  it('connects Switch saves to HOME and the others to Bank', () => {
    expect(placementBlock(homePikachu, scarlet)).toBeNull();
    expect(placementBlock(at(homePikachu, scarlet), home)).toBeNull();
    expect(placementBlock(bankBulbasaur, scarlet)).toBe('wrong_connection');
    expect(placementBlock(bankBulbasaur, x)).toBeNull();
    expect(placementBlock(at(bankBulbasaur, x), bank)).toBeNull();
    expect(placementBlock(homePikachu, x)).toBe('wrong_connection');
    expect(placementBlock(at(bankBulbasaur, emerald), home)).toBe('wrong_connection');
    expect(placementBlock(at(homePikachu, scarlet), bank)).toBe('wrong_connection');
  });

  it('refuses games that do not receive and moves between saves', () => {
    expect(placementBlock(homePikachu, fireRedSwitch)).toBe('game_not_receiving');
    expect(placementBlock(bankBulbasaur, emerald)).toBe('game_not_receiving');
    expect(placementBlock(at(homePikachu, scarlet), violet)).toBe('save_to_save');
    expect(placementBlock(at(homePikachu, scarlet), scarlet)).toBeNull();
  });
});

describe('moveBlock', () => {
  it('rejects a swap that would send the occupant to Pokémon Bank', () => {
    expect(moveBlock(bankBulbasaur, home, homePikachu)).toBe('home_to_bank');
  });

  it('rejects a swap that would send the occupant to a game that does not receive', () => {
    expect(moveBlock(at(homePikachu, fireRedSwitch), home, homePikachu)).toBe('game_not_receiving');
  });

  it('accepts swaps inside the same storage', () => {
    expect(moveBlock(homePikachu, home, { ...homePikachu })).toBeNull();
    expect(moveBlock(bankBulbasaur, bank, { ...bankBulbasaur })).toBeNull();
  });

  it('rejects an unboxed Pokémon onto an occupied slot', () => {
    expect(moveBlock({ ...homePikachu, current: null }, home, homePikachu)).toBe('slot_occupied');
  });
});

describe('isOneWayTransfer', () => {
  it('flags Bank to HOME and leaving a game that does not receive', () => {
    expect(isOneWayTransfer(bank, home)).toBe(true);
    expect(isOneWayTransfer(fireRedSwitch, home)).toBe(true);
    expect(isOneWayTransfer(emerald, bank)).toBe(true);
    expect(isOneWayTransfer(x, bank)).toBe(false);
    expect(isOneWayTransfer(scarlet, home)).toBe(false);
    expect(isOneWayTransfer(home, home)).toBe(false);
    expect(isOneWayTransfer(null, home)).toBe(false);
  });
});

describe('gameEntryBlock', () => {
  const entry = { formInGame: true, originGroup: 'sword-shield', fromStorage: true };

  it('blocks forms that do not exist in the game', () => {
    expect(gameEntryBlock('scarlet-violet', { ...entry, formInGame: false })).toBe('form_not_in_game');
  });

  it("lets Let's Go receive only Pokémon from Let's Go or GO", () => {
    expect(gameEntryBlock(LETS_GO_GROUP, entry)).toBe('origin_not_in_game');
    expect(gameEntryBlock(LETS_GO_GROUP, { ...entry, originGroup: 'pokemon-go' })).toBeNull();
    expect(gameEntryBlock(LETS_GO_GROUP, { ...entry, originGroup: null })).toBeNull();
    expect(gameEntryBlock(LETS_GO_GROUP, { ...entry, fromStorage: false })).toBeNull();
  });

  it('allows other games regardless of origin', () => {
    expect(gameEntryBlock('scarlet-violet', entry)).toBeNull();
  });
});

describe('moveBlockFromHint', () => {
  it('maps database hints to blocks', () => {
    expect(moveBlockFromHint('form_not_in_game')).toBe('form_not_in_game');
    expect(moveBlockFromHint('something')).toBeNull();
  });
});
