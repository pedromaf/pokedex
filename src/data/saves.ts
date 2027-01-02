import { type QueryClient, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { saveScope } from '@/domain/box-workspace';
import { type ProgressMap } from '@/domain/dex';

import { setActiveDraftId } from './active-draft';
import { backend } from './backend';
import { type ProgressChange, type ProgressList, type Save, type SaveInput } from './backend/api';
import { forgetBoxWorkspace } from './box-workspace';
import { pokemonKey, type Storage, storagesKey } from './storage';
import { clearHistory } from './undo-history';

export type { ProgressChange, ProgressList, Save, SaveInput } from './backend/api';

const savesKey = ['saves'] as const;
export const saveProgressPrefix = ['save-progress'] as const;
const progressKey = (saveId: string, list: ProgressList, pokedexId: number | null) =>
  [...saveProgressPrefix, saveId, list, pokedexId] as const;

function refreshSaves(queryClient: QueryClient, removedPokemon = false) {
  void queryClient.invalidateQueries({ queryKey: storagesKey });
  if (removedPokemon) void queryClient.invalidateQueries({ queryKey: pokemonKey });
  return queryClient.invalidateQueries({ queryKey: savesKey });
}

export function useSaves() {
  return useQuery({ queryKey: savesKey, queryFn: () => backend.saves.list() });
}

export function useTouchSave(saveId: string | undefined) {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: async (id: string) => {
      const openedAt = new Date().toISOString();
      queryClient.setQueryData<Save[]>(savesKey, (saves) =>
        saves?.map((save) => (save.id === id ? { ...save, lastOpenedAt: openedAt } : save)),
      );
      await backend.saves.touch(id, openedAt);
    },
  });

  useEffect(() => {
    if (saveId) mutate(saveId);
  }, [saveId, mutate]);
}

export function useCreateSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveInput) => backend.saves.create(input),
    onSettled: () => refreshSaves(queryClient),
  });
}

export function useUpdateSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: Omit<SaveInput, 'gameId'> & { id: string }) =>
      backend.saves.update(id, input),
    onSettled: () => refreshSaves(queryClient, true),
  });
}

export function useDeleteSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => backend.saves.remove(id),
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

export function useSaveProgress(saveId: string, list: ProgressList, pokedexId: number | null) {
  return useQuery({
    queryKey: progressKey(saveId, list, pokedexId),
    queryFn: (): Promise<ProgressMap> => backend.saves.progress(saveId, list, pokedexId),
    structuralSharing: false,
  });
}

export function useDexProgresses(saveId: string, pokedexIds: readonly number[]) {
  return useQueries({
    queries: pokedexIds.map((pokedexId) => ({
      queryKey: progressKey(saveId, 'dex', pokedexId),
      queryFn: (): Promise<ProgressMap> => backend.saves.progress(saveId, 'dex', pokedexId),
      structuralSharing: false,
    })),
    combine: (results) =>
      results.every((result) => result.data !== undefined)
        ? results.map((result) => result.data as ProgressMap)
        : undefined,
  });
}

export function useSetFormsProgress(saveId: string, list: ProgressList, pokedexId: number | null) {
  const queryClient = useQueryClient();
  const key = progressKey(saveId, list, pokedexId);
  return useMutation({
    scope: { id: `save-progress-${saveId}-${list}` },
    mutationFn: (changes: ProgressChange[]) => backend.saves.setProgress(saveId, list, pokedexId, changes),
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
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: [...saveProgressPrefix, saveId, list],
        predicate: (query) => query.queryKey[3] !== pokedexId,
      }),
  });
}
