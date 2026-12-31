import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type BoxRenames, type SessionMove } from '@/domain/transfer-session';
import { type Connection } from '@/domain/transfer';

import { backend } from './backend';
import { type TransferSession } from './backend/api';
import { saveProgressPrefix } from './saves';
import { pokemonKey, storagesKey, useStorages } from './storage';

export type { TransferSession } from './backend/api';

export const transferSessionKey = ['transfer-session'] as const;

const WATCH_MS = 4000;

const sessionMutations = {
  predicate: (mutation: { options: { scope?: { id: string } } }) =>
    mutation.options.scope?.id === 'transfer-session',
};

async function watchSession(queryClient: QueryClient): Promise<TransferSession | null> {
  const previous = queryClient.getQueryData<TransferSession | null>(transferSessionKey);
  if (previous !== undefined && queryClient.isMutating(sessionMutations) > 0) return previous;
  const next = await backend.transfer.current();
  if (previous && (next === null || next.saveId !== previous.saveId)) {
    void queryClient.invalidateQueries({ queryKey: pokemonKey });
    void queryClient.invalidateQueries({ queryKey: storagesKey });
    void queryClient.invalidateQueries({ queryKey: saveProgressPrefix });
  }
  return next;
}

export function useTransferSession({ watch = false }: { watch?: boolean } = {}) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: transferSessionKey,
    queryFn: () => watchSession(queryClient),
    refetchInterval: watch ? WATCH_MS : false,
    refetchOnWindowFocus: watch,
  });
}

export function useStartTransferSession() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'transfer-session' },
    mutationFn: ({ saveId, kind }: { saveId: string; kind: Connection }) =>
      backend.transfer.start(saveId, kind),
    onSuccess: (session) => queryClient.setQueryData(transferSessionKey, session),
    onError: () => void queryClient.invalidateQueries({ queryKey: transferSessionKey }),
  });
}

type SessionChange = { moves: SessionMove[]; renames: BoxRenames };

export function useUpdateTransferSession() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'transfer-session' },
    mutationFn: ({ moves, renames, revision }: SessionChange & { revision: number }) =>
      backend.transfer.update(moves, renames, revision),
    onError: () => void queryClient.invalidateQueries({ queryKey: transferSessionKey }),
  });
}

export function useStageTransferSession() {
  const queryClient = useQueryClient();
  const update = useUpdateTransferSession();
  return {
    isPending: update.isPending,
    stage: (change: SessionChange, onError: (error: unknown) => void) => {
      const current = queryClient.getQueryData<TransferSession | null>(transferSessionKey);
      if (!current) return;
      void queryClient.cancelQueries({ queryKey: transferSessionKey });
      queryClient.setQueryData<TransferSession>(transferSessionKey, {
        ...current,
        ...change,
        revision: current.revision + 1,
      });
      update.mutate({ ...change, revision: current.revision }, { onError });
    },
  };
}

export function useCommitTransferSession() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'transfer-session' },
    mutationFn: (revision: number) => backend.transfer.commit(revision),
    onSuccess: () => queryClient.setQueryData(transferSessionKey, null),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: transferSessionKey }),
        queryClient.invalidateQueries({ queryKey: pokemonKey }),
        queryClient.invalidateQueries({ queryKey: storagesKey }),
        queryClient.invalidateQueries({ queryKey: saveProgressPrefix }),
      ]),
  });
}

export function useCancelTransferSession() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'transfer-session' },
    mutationFn: () => backend.transfer.cancel(),
    onSuccess: () => queryClient.setQueryData(transferSessionKey, null),
    onSettled: () => queryClient.invalidateQueries({ queryKey: transferSessionKey }),
  });
}

export function useStorageSessionActive(kind: Connection): boolean {
  const session = useTransferSession();
  const storages = useStorages();
  const storageId = session.data?.storageId;
  return (
    storageId !== undefined &&
    storages.data?.some((storage) => storage.id === storageId && storage.kind === kind) === true
  );
}
