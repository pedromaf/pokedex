import { useSyncExternalStore } from 'react';

import { type Connection as StorageKind } from '@/domain/transfer';
import { type OrderChange, type PositionChange, pushBounded } from '@/domain/undo';

import { type OwnedPokemon, type PokemonDetails } from './storage';

export type HistoryEntry =
  | { type: 'positions'; changes: PositionChange[] }
  | { type: 'create'; pokemon: OwnedPokemon }
  | { type: 'delete'; pokemon: OwnedPokemon[] }
  | { type: 'details'; id: string; before: Partial<PokemonDetails>; after: Partial<PokemonDetails> }
  | { type: 'rename'; boxId: string; before: string | null; after: string | null }
  | { type: 'order'; storageId: string; changes: OrderChange[] };

export type HistoryStacks = { undo: readonly HistoryEntry[]; redo: readonly HistoryEntry[] };

const EMPTY: HistoryStacks = { undo: [], redo: [] };

let stacks: Record<StorageKind, HistoryStacks> = { home: EMPTY, bank: EMPTY };
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function recordHistory(kind: StorageKind | null, entry: HistoryEntry) {
  if (kind === null) return;
  stacks = { ...stacks, [kind]: { undo: pushBounded(stacks[kind].undo, entry), redo: [] } };
  emit();
}

export function takeHistory(kind: StorageKind, direction: 'undo' | 'redo'): HistoryEntry | null {
  const stack = stacks[kind][direction];
  const entry = stack.at(-1) ?? null;
  if (entry) {
    stacks = { ...stacks, [kind]: { ...stacks[kind], [direction]: stack.slice(0, -1) } };
    emit();
  }
  return entry;
}

export function returnHistory(kind: StorageKind, direction: 'undo' | 'redo', entry: HistoryEntry) {
  stacks = {
    ...stacks,
    [kind]: { ...stacks[kind], [direction]: pushBounded(stacks[kind][direction], entry) },
  };
  emit();
}

export function clearHistory(kind?: StorageKind) {
  stacks = kind ? { ...stacks, [kind]: EMPTY } : { home: EMPTY, bank: EMPTY };
  emit();
}

export function useHistoryStacks(kind: StorageKind): HistoryStacks {
  return useSyncExternalStore(
    subscribe,
    () => stacks[kind],
    () => stacks[kind],
  );
}
