import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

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
};

export type SaveInput = {
  gameId: number;
  trainerName: string;
  trainerId: string;
};

const savesKey = ['saves'] as const;
export const saveProgressPrefix = ['save-progress'] as const;
const progressKey = (saveId: string) => [...saveProgressPrefix, saveId] as const;

function refreshSaves(queryClient: QueryClient, removedPokemon = false) {
  void queryClient.invalidateQueries({ queryKey: storagesKey });
  if (removedPokemon) void queryClient.invalidateQueries({ queryKey: pokemonKey });
  return queryClient.invalidateQueries({ queryKey: savesKey });
}

async function fetchSaves(): Promise<Save[]> {
  const { data, error } = await supabase
    .from('saves')
    .select('id, game_id, name, trainer_name, trainer_id, created_at')
    .order('created_at');
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    gameId: row.game_id,
    name: row.name ?? saveName(row.trainer_name, row.trainer_id),
    trainerName: row.trainer_name,
    trainerId: row.trainer_id,
    createdAt: row.created_at,
  }));
}

export function useSaves() {
  return useQuery({ queryKey: savesKey, queryFn: fetchSaves });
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
      queryClient.removeQueries({ queryKey: progressKey(id) });
      if (!context?.storageId) return;
      const scope = saveScope(context.storageId);
      forgetBoxWorkspace(scope);
      setActiveDraftId(scope, null);
      clearHistory(scope);
    },
    onSettled: () => refreshSaves(queryClient, true),
  });
}

async function fetchProgress(saveId: string): Promise<ProgressMap> {
  const rows = await fetchAll((from, to) =>
    supabase
      .from('save_form_progress')
      .select('form_id, status, shiny_status')
      .eq('save_id', saveId)
      .order('form_id')
      .range(from, to),
  );
  return new Map(rows.map((row) => [row.form_id, { status: row.status, shinyStatus: row.shiny_status }]));
}

export function useSaveProgress(saveId: string) {
  return useQuery({
    queryKey: progressKey(saveId),
    queryFn: () => fetchProgress(saveId),
    structuralSharing: false,
  });
}

const DELETE_CHUNK = 200;

type ProgressChange = {
  formId: number;
  progress: FormProgress | null;
};

export function useSetFormProgress(saveId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `save-progress-${saveId}` },
    mutationFn: async ({ formId, progress }: ProgressChange) => {
      const { error } = progress
        ? await supabase.from('save_form_progress').upsert({
            save_id: saveId,
            form_id: formId,
            status: progress.status,
            shiny_status: progress.shinyStatus,
          })
        : await supabase.from('save_form_progress').delete().eq('save_id', saveId).eq('form_id', formId);
      if (error) throw error;
    },
    onMutate: async ({ formId, progress }: ProgressChange) => {
      await queryClient.cancelQueries({ queryKey: progressKey(saveId) });
      const previous = queryClient.getQueryData<ProgressMap>(progressKey(saveId));
      const next = new Map(previous);
      if (progress) next.set(formId, progress);
      else next.delete(formId);
      queryClient.setQueryData(progressKey(saveId), next);
      return { previous };
    },
    onError: (_error, _change, context) => {
      if (context?.previous) queryClient.setQueryData(progressKey(saveId), context.previous);
      void queryClient.invalidateQueries({ queryKey: progressKey(saveId) });
    },
  });
}

export function useSetFormsProgress(saveId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `save-progress-${saveId}` },
    mutationFn: async (changes: ProgressChange[]) => {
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
        const { error } = await supabase.from('save_form_progress').upsert(upserts);
        if (error) throw error;
      }
      for (let start = 0; start < removed.length; start += DELETE_CHUNK) {
        const { error } = await supabase
          .from('save_form_progress')
          .delete()
          .eq('save_id', saveId)
          .in('form_id', removed.slice(start, start + DELETE_CHUNK));
        if (error) throw error;
      }
    },
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: progressKey(saveId) });
      const previous = queryClient.getQueryData<ProgressMap>(progressKey(saveId));
      const next = new Map(previous);
      for (const { formId, progress } of changes) {
        if (progress) next.set(formId, progress);
        else next.delete(formId);
      }
      queryClient.setQueryData(progressKey(saveId), next);
      return { previous };
    },
    onError: (_error, _changes, context) => {
      if (context?.previous) queryClient.setQueryData(progressKey(saveId), context.previous);
      void queryClient.invalidateQueries({ queryKey: progressKey(saveId) });
    },
  });
}
