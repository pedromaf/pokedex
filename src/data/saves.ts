import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { saveScope } from '@/domain/box-workspace';
import { type FormProgress, type ProgressMap } from '@/domain/dex';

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
  trainerName: string | null;
  trainerId: string | null;
  notes: string | null;
  createdAt: string;
};

export type SaveInput = {
  gameId: number;
  name: string;
  trainerName?: string | null;
  trainerId?: string | null;
  notes?: string | null;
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
    .select('id, game_id, name, trainer_name, trainer_id, notes, created_at')
    .order('created_at');
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    gameId: row.game_id,
    name: row.name,
    trainerName: row.trainer_name,
    trainerId: row.trainer_id,
    notes: row.notes,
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
          name: input.name.trim(),
          trainer_name: input.trainerName ?? null,
          trainer_id: input.trainerId ?? null,
          notes: input.notes ?? null,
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
          name: input.name.trim(),
          trainer_name: input.trainerName ?? null,
          trainer_id: input.trainerId ?? null,
          notes: input.notes ?? null,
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
      .select('form_id, status, shiny_caught')
      .eq('save_id', saveId)
      .order('form_id')
      .range(from, to),
  );
  return new Map(rows.map((row) => [row.form_id, { status: row.status, shinyCaught: row.shiny_caught }]));
}

export function useSaveProgress(saveId: string) {
  return useQuery({
    queryKey: progressKey(saveId),
    queryFn: () => fetchProgress(saveId),
    structuralSharing: false,
  });
}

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
            shiny_caught: progress.shinyCaught,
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
    mutationFn: async (changes: { formId: number; progress: FormProgress }[]) => {
      const { error } = await supabase.from('save_form_progress').upsert(
        changes.map(({ formId, progress }) => ({
          save_id: saveId,
          form_id: formId,
          status: progress.status,
          shiny_caught: progress.shinyCaught,
        })),
      );
      if (error) throw error;
    },
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: progressKey(saveId) });
      const previous = queryClient.getQueryData<ProgressMap>(progressKey(saveId));
      const next = new Map(previous);
      for (const { formId, progress } of changes) next.set(formId, progress);
      queryClient.setQueryData(progressKey(saveId), next);
      return { previous };
    },
    onError: (_error, _changes, context) => {
      if (context?.previous) queryClient.setQueryData(progressKey(saveId), context.previous);
      void queryClient.invalidateQueries({ queryKey: progressKey(saveId) });
    },
  });
}
