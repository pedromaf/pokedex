import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type BoxScope, historyScopeFor } from '@/domain/box-workspace';
import { applyGroupPlacements, type GroupPlacement } from '@/domain/group-move';
import { applyMove, type SlotRef } from '@/domain/layout';
import { type Connection } from '@/domain/transfer';
import { orderChanges, positionChanges } from '@/domain/undo';

import { backend } from './backend';
import { type CreatePokemonInput, type OwnedPokemon, type PokemonDetails, type Storage } from './backend/api';
import { saveProgressPrefix } from './saves';
import { getFocusedScope, recordHistory } from './undo-history';

export const BOX_NAME_MAX_LENGTH = 16;

export type {
  Box,
  CreatePokemonInput,
  OwnedPokemon,
  PokemonDetails,
  Storage,
  StorageSave,
} from './backend/api';

export const storagesKey = ['storages'] as const;
export const pokemonKey = ['owned-pokemon'] as const;
export const homeRegistryKey = [...pokemonKey, 'home-registry'] as const;

export function useStorages() {
  return useQuery({ queryKey: storagesKey, queryFn: () => backend.storage.list(), staleTime: 60_000 });
}

export type AccountStorage = Storage & { kind: Connection };

export function isAccountStorage(storage: Storage): storage is AccountStorage {
  return storage.kind !== 'save';
}

export function pokemonInStorage(storage: Storage, pokemon: readonly OwnedPokemon[]): OwnedPokemon[] {
  const boxIds = new Set(storage.boxes.map((box) => box.id));
  return pokemon.filter((entry) => entry.boxId !== null && boxIds.has(entry.boxId));
}

export function homeBoxIds(storages: readonly Storage[]): Set<string> {
  return new Set(
    storages
      .filter((storage) => storage.kind === 'home')
      .flatMap((storage) => storage.boxes.map((box) => box.id)),
  );
}

export function useOwnedPokemon() {
  return useQuery({ queryKey: pokemonKey, queryFn: () => backend.storage.pokemon() });
}

export function historyScopeOf(
  queryClient: QueryClient,
  boxIds: readonly (string | null)[],
): BoxScope | null {
  const touched = (queryClient.getQueryData<Storage[]>(storagesKey) ?? []).filter((storage) =>
    storage.boxes.some((box) => boxIds.includes(box.id)),
  );
  return historyScopeFor(touched, getFocusedScope());
}

function recordPositions(
  queryClient: QueryClient,
  context: { previous?: OwnedPokemon[]; next?: OwnedPokemon[] } | undefined,
) {
  if (!context?.previous || !context.next) return;
  const changes = positionChanges(context.previous, context.next);
  if (changes.length === 0) return;
  const boxes = changes.flatMap((change) => [change.from?.boxId ?? null, change.to?.boxId ?? null]);
  recordHistory(
    historyScopeOf(
      queryClient,
      boxes.filter((box) => box !== null),
    ),
    {
      type: 'positions',
      changes,
    },
  );
}

function useOptimisticPokemon() {
  const queryClient = useQueryClient();
  return {
    queryClient,
    async snapshot(update: (current: OwnedPokemon[]) => OwnedPokemon[]) {
      await queryClient.cancelQueries({ queryKey: pokemonKey });
      const previous = queryClient.getQueryData<OwnedPokemon[]>(pokemonKey);
      const next = previous ? update(previous) : undefined;
      if (next) queryClient.setQueryData(pokemonKey, next);
      return { previous, next };
    },
    settle() {
      void queryClient.invalidateQueries({ queryKey: homeRegistryKey });
      void queryClient.invalidateQueries({ queryKey: storagesKey });
      void queryClient.invalidateQueries({ queryKey: saveProgressPrefix });
    },
    rollback(context: { previous?: OwnedPokemon[] } | undefined) {
      if (context?.previous) queryClient.setQueryData(pokemonKey, context.previous);
    },
    refresh() {
      void queryClient.invalidateQueries({ queryKey: pokemonKey });
      void queryClient.invalidateQueries({ queryKey: storagesKey });
      void queryClient.invalidateQueries({ queryKey: saveProgressPrefix });
    },
  };
}

type MoveInput = {
  pokemonId: string;
  target: SlotRef | null;
};

export function useMovePokemon() {
  const optimistic = useOptimisticPokemon();
  return useMutation({
    scope: { id: 'boxes' },
    mutationFn: ({ pokemonId, target }: MoveInput) => backend.storage.move(pokemonId, target),
    onMutate: ({ pokemonId, target }: MoveInput) =>
      optimistic.snapshot((current) => applyMove(current, pokemonId, target)),
    onSuccess: (_data, _input, context) => recordPositions(optimistic.queryClient, context),
    onError: (_error, _input, context) => optimistic.rollback(context),
    onSettled: () => optimistic.settle(),
  });
}

type GroupMoveInput = {
  boxId: string;
  placements: GroupPlacement[];
};

export function useMovePokemonGroup() {
  const optimistic = useOptimisticPokemon();
  return useMutation({
    scope: { id: 'boxes' },
    mutationFn: ({ boxId, placements }: GroupMoveInput) => backend.storage.moveGroup(boxId, placements),
    onMutate: ({ boxId, placements }: GroupMoveInput) =>
      optimistic.snapshot((current) => applyGroupPlacements(current, boxId, placements)),
    onSuccess: (_data, _input, context) => recordPositions(optimistic.queryClient, context),
    onError: (_error, _input, context) => optimistic.rollback(context),
    onSettled: () => optimistic.settle(),
  });
}

export function useCreatePokemon() {
  const optimistic = useOptimisticPokemon();
  return useMutation({
    scope: { id: 'boxes' },
    mutationFn: (input: CreatePokemonInput) => backend.storage.create(input),
    onSuccess: (created) => {
      optimistic.queryClient.setQueryData<OwnedPokemon[]>(pokemonKey, (current) => [
        ...(current ?? []),
        created,
      ]);
      recordHistory(historyScopeOf(optimistic.queryClient, [created.boxId]), {
        type: 'create',
        pokemon: created,
      });
      optimistic.settle();
    },
  });
}

export function useUpdatePokemon() {
  const optimistic = useOptimisticPokemon();
  return useMutation({
    scope: { id: 'boxes' },
    mutationFn: ({ id, ...details }: Partial<PokemonDetails> & { id: string }) =>
      backend.storage.update(id, details),
    onMutate: ({ id, ...details }) =>
      optimistic.snapshot((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, ...details } : entry)),
      ),
    onSuccess: (_data, { id, ...details }, context) => {
      const previous = context?.previous?.find((entry) => entry.id === id);
      if (!previous) return;
      const keys = (Object.keys(details) as (keyof PokemonDetails)[]).filter(
        (key) => details[key] !== undefined && details[key] !== previous[key],
      );
      if (keys.length === 0) return;
      recordHistory(historyScopeOf(optimistic.queryClient, [previous.boxId]), {
        type: 'details',
        id,
        before: Object.fromEntries(keys.map((key) => [key, previous[key]])),
        after: Object.fromEntries(keys.map((key) => [key, details[key]])),
      });
    },
    onError: (_error, _input, context) => {
      optimistic.rollback(context);
      optimistic.refresh();
    },
  });
}

export function useDeletePokemon() {
  const optimistic = useOptimisticPokemon();
  return useMutation({
    scope: { id: 'boxes' },
    mutationFn: (ids: string | string[]) => backend.storage.remove([ids].flat()),
    onMutate: (ids) => {
      const removed = new Set([ids].flat());
      return optimistic.snapshot((current) => current.filter((entry) => !removed.has(entry.id)));
    },
    onSuccess: (_data, ids, context) => {
      const removed = new Set([ids].flat());
      const pokemon = (context?.previous ?? []).filter((entry) => removed.has(entry.id));
      if (pokemon.length === 0) return;
      recordHistory(
        historyScopeOf(
          optimistic.queryClient,
          pokemon.map((entry) => entry.boxId),
        ),
        { type: 'delete', pokemon },
      );
    },
    onError: (_error, _id, context) => optimistic.rollback(context),
    onSettled: () => optimistic.settle(),
  });
}

export function useRenameBox() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ boxId, name }: { boxId: string; name: string | null }) =>
      backend.storage.renameBox(boxId, name),
    onMutate: ({ boxId }) => {
      const box = queryClient
        .getQueryData<Storage[]>(storagesKey)
        ?.flatMap((storage) => storage.boxes)
        .find((candidate) => candidate.id === boxId);
      return { before: box?.name ?? null };
    },
    onSuccess: (_data, { boxId, name }, context) => {
      if ((context?.before ?? null) === name) return;
      recordHistory(historyScopeOf(queryClient, [boxId]), {
        type: 'rename',
        boxId,
        before: context?.before ?? null,
        after: name,
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: storagesKey }),
  });
}

export function useSetBoxOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'boxes' },
    mutationFn: ({ storageId, boxIds }: { storageId: string; boxIds: string[] }) =>
      backend.storage.setBoxOrder(storageId, boxIds),
    onMutate: async ({ storageId, boxIds }) => {
      await queryClient.cancelQueries({ queryKey: storagesKey });
      const previous = queryClient.getQueryData<Storage[]>(storagesKey);
      queryClient.setQueryData<Storage[]>(storagesKey, (current) =>
        current?.map((storage) => {
          if (storage.id !== storageId) return storage;
          const byId = new Map(storage.boxes.map((box) => [box.id, box]));
          const boxes = boxIds.flatMap((id, position) => {
            const box = byId.get(id);
            return box ? [{ ...box, position }] : [];
          });
          return { ...storage, boxes };
        }),
      );
      return { previous };
    },
    onSuccess: (_data, { storageId, boxIds }, context) => {
      const storage = context?.previous?.find((candidate) => candidate.id === storageId);
      if (!storage) return;
      const changes = orderChanges(
        storage.boxes.map((box) => box.id),
        boxIds,
      );
      if (changes.length > 0)
        recordHistory(historyScopeFor([storage], getFocusedScope()), { type: 'order', storageId, changes });
    },
    onError: (_error, _variables, context) => queryClient.setQueryData(storagesKey, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: storagesKey }),
  });
}

export function findFirstFreeSlot(kind: Connection): Promise<SlotRef | null> {
  return backend.storage.firstFreeSlot(kind);
}

export function errorHint(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'hint' in error && typeof error.hint === 'string') {
    return error.hint;
  }
  return null;
}
