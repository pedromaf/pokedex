import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type BoxRenames, type SessionMove } from '@/domain/transfer-session';
import { type Connection } from '@/domain/transfer';

import { type Json, type Tables } from './database.types';
import { saveProgressPrefix } from './saves';
import { pokemonKey, storagesKey, useStorages } from './storage';
import { supabase } from './supabase';

export type TransferSession = {
  saveId: string;
  storageId: string;
  moves: SessionMove[];
  renames: BoxRenames;
  revision: number;
};

export const transferSessionKey = ['transfer-session'] as const;

const sessionColumns = 'save_id, storage_id, moves, renames, revision';

function isSlot(value: Json | undefined): value is { box: string; slot: number } {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof value.box === 'string' &&
    typeof value.slot === 'number'
  );
}

function toMoves(value: Json): SessionMove[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) return [];
    if (typeof entry.id !== 'string' || !isSlot(entry.from) || !isSlot(entry.to)) return [];
    return [
      {
        id: entry.id,
        from: { box: entry.from.box, slot: entry.from.slot },
        to: { box: entry.to.box, slot: entry.to.slot },
      },
    ];
  });
}

function toRenames(value: Json): BoxRenames {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([boxId, name]) =>
      typeof name === 'string' || name === null ? [[boxId, name]] : [],
    ),
  );
}

function toSession(
  row: Pick<Tables<'transfer_sessions'>, 'save_id' | 'storage_id' | 'moves' | 'renames' | 'revision'>,
): TransferSession {
  return {
    saveId: row.save_id,
    storageId: row.storage_id,
    moves: toMoves(row.moves),
    renames: toRenames(row.renames),
    revision: row.revision,
  };
}

async function fetchSession(): Promise<TransferSession | null> {
  const { data, error } = await supabase.from('transfer_sessions').select(sessionColumns).maybeSingle();
  if (error) throw error;
  return data ? toSession(data) : null;
}

const WATCH_MS = 4000;

const sessionMutations = {
  predicate: (mutation: { options: { scope?: { id: string } } }) =>
    mutation.options.scope?.id === 'transfer-session',
};

async function watchSession(queryClient: QueryClient): Promise<TransferSession | null> {
  const previous = queryClient.getQueryData<TransferSession | null>(transferSessionKey);
  if (previous !== undefined && queryClient.isMutating(sessionMutations) > 0) return previous;
  const next = await fetchSession();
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
    mutationFn: async ({ saveId, kind }: { saveId: string; kind: Connection }) => {
      const { data, error } = await supabase
        .rpc('start_transfer_session', { target_save_id: saveId, target_kind: kind })
        .single();
      if (error) throw error;
      return toSession(data);
    },
    onSuccess: (session) => queryClient.setQueryData(transferSessionKey, session),
    onError: () => void queryClient.invalidateQueries({ queryKey: transferSessionKey }),
  });
}

type SessionChange = { moves: SessionMove[]; renames: BoxRenames };

export function useUpdateTransferSession() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'transfer-session' },
    mutationFn: async ({ moves, renames, revision }: SessionChange & { revision: number }) => {
      const { error } = await supabase.rpc('update_transfer_session', {
        new_moves: moves,
        new_renames: renames,
        expected_revision: revision,
      });
      if (error) throw error;
    },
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
    mutationFn: async (revision: number) => {
      const { error } = await supabase.rpc('commit_transfer_session', { expected_revision: revision });
      if (error) throw error;
    },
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
    mutationFn: async () => {
      const { error } = await supabase.rpc('cancel_transfer_session');
      if (error) throw error;
    },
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
