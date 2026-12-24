import './local-storage';

import { useSyncExternalStore } from 'react';

import { initialWorkspace, parseWorkspace, type Workspace } from '@/domain/box-workspace';

const STORAGE_KEY = 'pokedex.boxWorkspace';

const listeners = new Set<() => void>();
const fallback = initialWorkspace();
let cached: Workspace | null = null;

function storage(): Storage | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

export function getBoxWorkspace(): Workspace {
  if (cached) return cached;
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    cached = (raw ? parseWorkspace(JSON.parse(raw)) : null) ?? fallback;
  } catch {
    cached = fallback;
  }
  return cached;
}

export function setBoxWorkspace(update: (current: Workspace) => Workspace): void {
  const next = update(getBoxWorkspace());
  if (next === cached) return;
  cached = next;
  storage()?.setItem(STORAGE_KEY, JSON.stringify(next));
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useBoxWorkspace(): Workspace {
  return useSyncExternalStore(subscribe, getBoxWorkspace, () => fallback);
}
