import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { saveScope } from '@/domain/box-workspace';
import { type FormProgress, type ProgressMap } from '@/domain/dex';
import { saveName } from '@/domain/game-limits';

import { setActiveDraftId } from './active-draft';
import { forgetBoxWorkspace } from './box-workspace';
import { fetchAll } from './fetch-all';
import { pokemonKey, type Storage, storagesKey } from './storage';
import { clearHistory } from './undo-history';
import { supabase } from './supabase';

export type Save = {
  id: string;
  gameId: number;
  name: string;
  trainerName: string;
  trainerId: string;
  createdAt: string;
  lastOpenedAt: string;
};

export type SaveInput = {
  gameId: number;
  trainerName: string;
  trainerId: string;
};

const savesKey = ['saves'] as const;
export const saveProgressPrefix = ['save-progress'] as const;
const progressKey = (saveId: string, list: ProgressList = 'dex') =>
  [...saveProgressPrefix, saveId, list] as const;

function refreshSaves(queryClient: QueryClient, removedPokemon = false) {
  void queryClient.invalidateQueries({ queryKey: storagesKey });
  if (removedPokemon) void queryClient.invalidateQueries({ queryKey: pokemonKey });
  return queryClient.invalidateQueries({ queryKey: savesKey });
}

async function fetchSaves(): Promise<Save[]> {
  const { data, error } = await supabase
    .from('saves')
    .select('id, game_id, name, trainer_name, trainer_id, created_at, last_opened_at')
    .order('created_at');
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    gameId: row.game_id,
    name: row.name ?? saveName(row.trainer_name, row.trainer_id),
    trainerName: row.trainer_name,
    trainerId: row.trainer_id,
    createdAt: row.created_at,
    lastOpenedAt: row.last_opened_at,
  }));
}

export function useSaves() {
  return useQuery({ queryKey: savesKey, queryFn: fetchSaves });
}

export function useTouchSave(saveId: string | undefined) {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: async (id: string) => {
      const openedAt = new Date().toISOString();
      queryClient.setQueryData<Save[]>(savesKey, (saves) =>
        saves?.map((save) => (save.id === id ? { ...save, lastOpenedAt: openedAt } : save)),
      );
      const { error } = await supabase.from('saves').update({ last_opened_at: openedAt }).eq('id', id);
      if (error) throw error;
    },
  });

  useEffect(() => {
    if (saveId) mutate(saveId);
  }, [saveId, mutate]);
}

export function useCreateSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SaveInput) => {
      const { data, error } = await supabase
        .from('saves')
        .insert({
          game_id: input.gameId,
          trainer_name: input.trainerName.trim(),
          trainer_id: input.trainerId,
        })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
    onSettled: () => refreshSaves(queryClient),
  });
}

export function useUpdateSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: Omit<SaveInput, 'gameId'> & { id: string }) => {
      const { error } = await supabase
        .from('saves')
        .update({
          trainer_name: input.trainerName.trim(),
          trainer_id: input.trainerId,
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSettled: () => refreshSaves(queryClient),
  });
}

export function useDeleteSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('saves').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: (id) => ({
      storageId: queryClient.getQueryData<Storage[]>(storagesKey)?.find((storage) => storage.save?.id === id)
        ?.id,
    }),
    onSuccess: (_data, id, context) => {
      queryClient.removeQueries({ queryKey: [...saveProgressPrefix, id] });
      if (!context?.storageId) return;
      const scope = saveScope(context.storageId);
      forgetBoxWorkspace(scope);
      setActiveDraftId(scope, null);
      clearHistory(scope);
    },
    onSettled: () => refreshSaves(queryClient, true),
  });
}

export type ProgressList = 'dex' | 'mega';

const progressTables = {
  dex: 'save_form_progress',
  mega: 'save_mega_progress',
} as const;

async function fetchProgress(saveId: string, list: ProgressList): Promise<ProgressMap> {
  const rows = await fetchAll((from, to) =>
    supabase
      .from(progressTables[list])
      .select('form_id, status, shiny_status')
      .eq('save_id', saveId)
      .order('form_id')
      .range(from, to),
  );
  return new Map(rows.map((row) => [row.form_id, { status: row.status, shinyStatus: row.shiny_status }]));
}

export function useSaveProgress(saveId: string, list: ProgressList = 'dex') {
  return useQuery({
    queryKey: progressKey(saveId, list),
    queryFn: () => fetchProgress(saveId, list),
    structuralSharing: false,
  });
}

const DELETE_CHUNK = 200;

export type ProgressChange = {
  formId: number;
  progress: FormProgress | null;
};

export function useSetFormsProgress(saveId: string, list: ProgressList = 'dex') {
  const queryClient = useQueryClient();
  const key = progressKey(saveId, list);
  return useMutation({
    scope: { id: `save-progress-${saveId}-${list}` },
    mutationFn: async (changes: ProgressChange[]) => {
      const table = progressTables[list];
      const upserts = changes.flatMap(({ formId, progress }) =>
        progress
          ? [
              {
                save_id: saveId,
                form_id: formId,
                status: progress.status,
                shiny_status: progress.shinyStatus,
              },
            ]
          : [],
      );
      const removed = changes.filter(({ progress }) => !progress).map(({ formId }) => formId);
      if (upserts.length > 0) {
        const { error } = await supabase.from(table).upsert(upserts);
        if (error) throw error;
      }
      for (let start = 0; start < removed.length; start += DELETE_CHUNK) {
        const { error } = await supabase
          .from(table)
          .delete()
          .eq('save_id', saveId)
          .in('form_id', removed.slice(start, start + DELETE_CHUNK));
        if (error) throw error;
      }
    },
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ProgressMap>(key);
      const next = new Map(previous);
      for (const { formId, progress } of changes) {
        if (progress) next.set(formId, progress);
        else next.delete(formId);
      }
      queryClient.setQueryData(key, next);
      return { previous };
    },
    onError: (_error, _changes, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
