import { useSyncExternalStore } from 'react';

import { type BoxScope } from '@/domain/box-workspace';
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

let stacks: Partial<Record<BoxScope, HistoryStacks>> = {};
let focusedScope: BoxScope | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function stacksOf(scope: BoxScope): HistoryStacks {
  return stacks[scope] ?? EMPTY;
}

export function setFocusedScope(scope: BoxScope | null) {
  focusedScope = scope;
}

export function getFocusedScope(): BoxScope | null {
  return focusedScope;
}

export function recordHistory(scope: BoxScope | null, entry: HistoryEntry) {
  if (scope === null) return;
  stacks = { ...stacks, [scope]: { undo: pushBounded(stacksOf(scope).undo, entry), redo: [] } };
  emit();
}

export function takeHistory(scope: BoxScope, direction: 'undo' | 'redo'): HistoryEntry | null {
  const current = stacksOf(scope);
  const entry = current[direction].at(-1) ?? null;
  if (entry) {
    stacks = { ...stacks, [scope]: { ...current, [direction]: current[direction].slice(0, -1) } };
    emit();
  }
  return entry;
}

export function returnHistory(scope: BoxScope, direction: 'undo' | 'redo', entry: HistoryEntry) {
  const current = stacksOf(scope);
  stacks = { ...stacks, [scope]: { ...current, [direction]: pushBounded(current[direction], entry) } };
  emit();
}

export function clearHistory(scope?: BoxScope) {
  stacks = scope ? { ...stacks, [scope]: EMPTY } : {};
  emit();
}

export function useHistoryStacks(scope: BoxScope): HistoryStacks {
  return useSyncExternalStore(
    subscribe,
    () => stacksOf(scope),
    () => stacksOf(scope),
  );
}
