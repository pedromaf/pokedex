import './local-storage';

import { useCallback, useSyncExternalStore } from 'react';

import { initialWorkspace, parseWorkspace, type Workspace } from '@/domain/box-workspace';
import { type Connection as StorageKind } from '@/domain/transfer';

const STORAGE_KEY = 'pokedex.boxWorkspace';

const listeners = new Set<() => void>();
const fallback = initialWorkspace();
const cached = new Map<StorageKind, Workspace>();

function storage(): Storage | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

function keyFor(kind: StorageKind): string {
  return `${STORAGE_KEY}.${kind}`;
}

export function getBoxWorkspace(kind: StorageKind): Workspace {
  const current = cached.get(kind);
  if (current) return current;
  let loaded = fallback;
  try {
    const raw = storage()?.getItem(keyFor(kind));
    loaded = (raw ? parseWorkspace(JSON.parse(raw)) : null) ?? fallback;
  } catch {
    loaded = fallback;
  }
  cached.set(kind, loaded);
  return loaded;
}

export function setBoxWorkspace(kind: StorageKind, update: (current: Workspace) => Workspace): void {
  const previous = getBoxWorkspace(kind);
  const next = update(previous);
  if (next === previous) return;
  cached.set(kind, next);
  storage()?.setItem(keyFor(kind), JSON.stringify(next));
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useBoxWorkspace(kind: StorageKind): Workspace {
  const read = useCallback(() => getBoxWorkspace(kind), [kind]);
  return useSyncExternalStore(subscribe, read, () => fallback);
}
