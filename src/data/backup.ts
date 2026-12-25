import { useMutation, useQueryClient } from '@tanstack/react-query';

import { type Json } from './database.types';
import { supabase } from './supabase';
import { clearHistory } from './undo-history';

export type BackupSummary = {
  saves: number;
  pokemon: number;
};

export async function exportBackup(): Promise<Json> {
  const { data, error } = await supabase.rpc('export_backup');
  if (error) throw error;
  return data;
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
    mutationFn: async (backup: Json): Promise<BackupSummary> => {
      const { data, error } = await supabase.rpc('import_backup', { backup });
      if (error) throw error;
      return data as BackupSummary;
    },
    onSuccess: () => {
      clearHistory();
      return queryClient.invalidateQueries();
    },
  });
}
