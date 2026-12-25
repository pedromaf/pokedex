import './local-storage';

import { useSyncExternalStore } from 'react';

export type CryStyle = 'latest' | 'legacy';

export type LanguagePreference = 'system' | 'pt-BR' | 'en';

export type Preferences = {
  cryStyle: CryStyle;
  playCryOnOpen: boolean;
  language: LanguagePreference;
  showOriginBadges: boolean;
};

const STORAGE_KEY = 'pokedex.preferences';

const defaults: Preferences = {
  cryStyle: 'latest',
  playCryOnOpen: false,
  language: 'system',
  showOriginBadges: true,
};

const listeners = new Set<() => void>();
let cached: Preferences | null = null;

function storage(): Storage | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

export function getPreferences(): Preferences {
  if (cached) return cached;
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    cached = raw ? { ...defaults, ...(JSON.parse(raw) as Partial<Preferences>) } : defaults;
  } catch {
    cached = defaults;
  }
  return cached;
}

export function setPreferences(update: Partial<Preferences>): void {
  cached = { ...getPreferences(), ...update };
  storage()?.setItem(STORAGE_KEY, JSON.stringify(cached));
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, getPreferences, () => defaults);
}
