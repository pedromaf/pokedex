import './local-storage';

import { useCallback, useSyncExternalStore } from 'react';

import { type Connection as StorageKind } from '@/domain/transfer';

const STORAGE_KEY = 'pokedex.activeDraft';

const listeners = new Set<() => void>();

function keyFor(kind: StorageKind): string {
  return `${STORAGE_KEY}.${kind}`;
}

export function getActiveDraftId(kind: StorageKind): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem(keyFor(kind));
}

export function setActiveDraftId(kind: StorageKind, id: string | null): void {
  if (typeof localStorage === 'undefined') return;
  if (id === null) localStorage.removeItem(keyFor(kind));
  else localStorage.setItem(keyFor(kind), id);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useActiveDraftId(kind: StorageKind): string | null {
  const read = useCallback(() => getActiveDraftId(kind), [kind]);
  return useSyncExternalStore(subscribe, read, () => null);
}
