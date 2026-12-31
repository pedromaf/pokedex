import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { backend } from './backend';
import { type HomeRegistration } from './backend/api';
import { pokemonKey } from './storage';

export type { HomeRegistration } from './backend/api';

const registryKey = [...pokemonKey, 'home-registry'] as const;

export function useHomeRegistry() {
  return useQuery({ queryKey: registryKey, queryFn: () => backend.homeRegistry.list() });
}

export function useRemoveRegistrations() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => backend.homeRegistry.remove(ids),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: registryKey });
      const previous = queryClient.getQueryData<HomeRegistration[]>(registryKey);
      const removed = new Set(ids);
      if (previous)
        queryClient.setQueryData<HomeRegistration[]>(
          registryKey,
          previous.filter((row) => !removed.has(row.id)),
        );
      return { previous };
    },
    onError: (_error, _ids, context) => {
      if (context?.previous) queryClient.setQueryData(registryKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: registryKey }),
  });
}
