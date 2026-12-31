import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { backend } from './backend';
import { type ApplyResult, type DraftChange, type LayoutDraft } from './backend/api';
import { saveProgressPrefix } from './saves';
import { pokemonKey, storagesKey } from './storage';

export type { ApplyResult, LayoutDraft } from './backend/api';

const draftsKey = ['layout-drafts'] as const;
export function useLayoutDrafts() {
  return useQuery({ queryKey: draftsKey, queryFn: () => backend.drafts.list() });
}

export function useCreateDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'drafts' },
    mutationFn: ({ storageId, name }: { storageId: string; name: string }) =>
      backend.drafts.create(storageId, name),
    onSuccess: (created) =>
      queryClient.setQueryData<LayoutDraft[]>(draftsKey, (current) => [...(current ?? []), created]),
  });
}

export function useUpdateDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'drafts' },
    mutationFn: (change: DraftChange) => backend.drafts.update(change),
    onMutate: async ({ id, ...change }: DraftChange) => {
      await queryClient.cancelQueries({ queryKey: draftsKey });
      const previous = queryClient.getQueryData<LayoutDraft[]>(draftsKey);
      const defined = Object.fromEntries(Object.entries(change).filter(([, value]) => value !== undefined));
      queryClient.setQueryData<LayoutDraft[]>(draftsKey, (current) =>
        current?.map((draft) => (draft.id === id ? { ...draft, ...defined } : draft)),
      );
      return { previous };
    },
    onError: (_error, _change, context) => queryClient.setQueryData(draftsKey, context?.previous),
  });
}

export function useDeleteDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'drafts' },
    mutationFn: (id: string) => backend.drafts.remove(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: draftsKey });
      const previous = queryClient.getQueryData<LayoutDraft[]>(draftsKey);
      queryClient.setQueryData<LayoutDraft[]>(draftsKey, (current) =>
        current?.filter((draft) => draft.id !== id),
      );
      return { previous };
    },
    onError: (_error, _id, context) => queryClient.setQueryData(draftsKey, context?.previous),
  });
}

export function useApplyDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'drafts' },
    mutationFn: ({ id, force }: { id: string; force: boolean }): Promise<ApplyResult> =>
      backend.drafts.apply(id, force),
    onSuccess: async (result) => {
      if (result !== 'applied') return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: draftsKey }),
        queryClient.invalidateQueries({ queryKey: pokemonKey }),
        queryClient.invalidateQueries({ queryKey: storagesKey }),
        queryClient.invalidateQueries({ queryKey: saveProgressPrefix }),
      ]);
    },
  });
}
