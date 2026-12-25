import './local-storage';

import { useCallback, useSyncExternalStore } from 'react';

import { type BoxScope, initialWorkspace, parseWorkspace, type Workspace } from '@/domain/box-workspace';

const STORAGE_KEY = 'pokedex.boxWorkspace';

const listeners = new Set<() => void>();
const fallback = initialWorkspace();
const cached = new Map<BoxScope, Workspace>();

function storage(): Storage | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

function keyFor(scope: BoxScope): string {
  return `${STORAGE_KEY}.${scope}`;
}

export function getBoxWorkspace(scope: BoxScope): Workspace {
  const current = cached.get(scope);
  if (current) return current;
  let loaded = fallback;
  try {
    const raw = storage()?.getItem(keyFor(scope));
    loaded = (raw ? parseWorkspace(JSON.parse(raw)) : null) ?? fallback;
  } catch {
    loaded = fallback;
  }
  cached.set(scope, loaded);
  return loaded;
}

export function setBoxWorkspace(scope: BoxScope, update: (current: Workspace) => Workspace): void {
  const previous = getBoxWorkspace(scope);
  const next = update(previous);
  if (next === previous) return;
  cached.set(scope, next);
  storage()?.setItem(keyFor(scope), JSON.stringify(next));
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useBoxWorkspace(scope: BoxScope): Workspace {
  const read = useCallback(() => getBoxWorkspace(scope), [scope]);
  return useSyncExternalStore(subscribe, read, () => fallback);
}

export function forgetBoxWorkspace(scope: BoxScope): void {
  cached.delete(scope);
  storage()?.removeItem(keyFor(scope));
  for (const listener of listeners) listener();
}
