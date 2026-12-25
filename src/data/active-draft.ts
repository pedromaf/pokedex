import './local-storage';

import { useCallback, useSyncExternalStore } from 'react';

import { type BoxScope } from '@/domain/box-workspace';

const STORAGE_KEY = 'pokedex.activeDraft';

const listeners = new Set<() => void>();

function keyFor(scope: BoxScope): string {
  return `${STORAGE_KEY}.${scope}`;
}

export function getActiveDraftId(scope: BoxScope): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem(keyFor(scope));
}

export function setActiveDraftId(scope: BoxScope, id: string | null): void {
  if (typeof localStorage === 'undefined') return;
  if (id === null) localStorage.removeItem(keyFor(scope));
  else localStorage.setItem(keyFor(scope), id);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useActiveDraftId(scope: BoxScope): string | null {
  const read = useCallback(() => getActiveDraftId(scope), [scope]);
  return useSyncExternalStore(subscribe, read, () => null);
}
