import { useCallback, useSyncExternalStore } from 'react';

import { type BoxFilter, EMPTY_FILTER } from '@/domain/box-search';
import { type BoxScope } from '@/domain/box-workspace';

export type BoxFilterState = {
  filter: BoxFilter;
  showResults: boolean;
};

const EMPTY_STATE: BoxFilterState = { filter: EMPTY_FILTER, showResults: false };

const states = new Map<BoxScope, BoxFilterState>();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getBoxFilter(scope: BoxScope): BoxFilterState {
  return states.get(scope) ?? EMPTY_STATE;
}

export function setBoxFilter(scope: BoxScope, filter: BoxFilter, options: { showResults?: boolean } = {}) {
  const current = getBoxFilter(scope);
  states.set(scope, { filter, showResults: options.showResults ?? current.showResults });
  emit();
}

export function setShowResults(scope: BoxScope, showResults: boolean) {
  const current = getBoxFilter(scope);
  if (current.showResults === showResults) return;
  states.set(scope, { ...current, showResults });
  emit();
}

export function useBoxFilter(scope: BoxScope): BoxFilterState {
  const read = useCallback(() => getBoxFilter(scope), [scope]);
  return useSyncExternalStore(subscribe, read, () => EMPTY_STATE);
}
