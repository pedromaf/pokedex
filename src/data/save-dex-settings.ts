import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { backend } from './backend';
import { type SaveDexSettings } from './backend/api';
import { saveProgressPrefix } from './saves';

export type { SaveDexSettings };

export const DEFAULT_SAVE_DEX_SETTINGS: SaveDexSettings = { otherGames: true, everyDex: false };

const settingsKey = ['save-dex-settings'] as const;

export function useSaveDexSettings() {
  return useQuery({
    queryKey: settingsKey,
    queryFn: async (): Promise<SaveDexSettings> => ({
      ...DEFAULT_SAVE_DEX_SETTINGS,
      ...(await backend.saveDex.settings()),
    }),
  });
}

export function useUpdateSaveDexSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<SaveDexSettings>) => backend.saveDex.update(patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: settingsKey });
      const previous = queryClient.getQueryData<SaveDexSettings>(settingsKey);
      if (previous) queryClient.setQueryData<SaveDexSettings>(settingsKey, { ...previous, ...patch });
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(settingsKey, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: saveProgressPrefix });
      return queryClient.invalidateQueries({ queryKey: settingsKey });
    },
  });
}
