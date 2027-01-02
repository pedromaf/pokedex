import './local-storage';

import { type AddTemplate } from '@/domain/add-template';

const STORAGE_KEY = 'pokedex.add-templates';

let cached: Record<string, AddTemplate> | null = null;

function read(): Record<string, AddTemplate> {
  if (cached) return cached;
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY);
    cached = raw ? (JSON.parse(raw) as Record<string, AddTemplate>) : {};
  } catch {
    cached = {};
  }
  return cached;
}

export function getAddTemplate(storageId: string): AddTemplate | null {
  return read()[storageId] ?? null;
}

export function setAddTemplate(storageId: string, template: AddTemplate): void {
  cached = { ...read(), [storageId]: template };
  if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
}
