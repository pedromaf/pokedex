import { useMutation, useQueryClient } from '@tanstack/react-query';

import { backend } from './backend';
import { type BackupSummary } from './backend/api';
import { type Json } from './database.types';
import { clearHistory } from './undo-history';

export type { BackupSummary } from './backend/api';

export async function exportBackup(): Promise<Json> {
  return (await backend.backup.exportBackup()) as Json;
}

export function readBackup(text: string): { backup: Json; summary: BackupSummary } | null {
  try {
    const backup = JSON.parse(text) as unknown;
    if (typeof backup !== 'object' || backup === null || Array.isArray(backup)) return null;
    const value = backup as Record<string, unknown>;
    if (value.format !== 'pokedex-backup' || value.version !== 1) return null;
    const count = (list: unknown) => (Array.isArray(list) ? list.length : 0);
    return { backup: backup as Json, summary: { saves: count(value.saves), pokemon: count(value.pokemon) } };
  } catch {
    return null;
  }
}

export function useImportBackup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (backup: Json): Promise<BackupSummary> => backend.backup.importBackup(backup),
    onSuccess: () => {
      clearHistory();
      return queryClient.invalidateQueries();
    },
  });
}
