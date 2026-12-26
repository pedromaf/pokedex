import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type BoxScope, historyScopeFor } from '@/domain/box-workspace';
import { applyGroupPlacements, type GroupPlacement } from '@/domain/group-move';
import { saveName } from '@/domain/game-limits';
import { applyMove, type SlotRef } from '@/domain/layout';
import { type Connection, connectionOfPlatform, type StorageKind, type StorageRef } from '@/domain/transfer';
import { orderChanges, positionChanges } from '@/domain/undo';

import { type TablesUpdate } from './database.types';
import { fetchAll } from './fetch-all';
import { type FormGender } from './reference';
import { supabase } from './supabase';
import { saveProgressPrefix } from './saves';
import { getFocusedScope, recordHistory } from './undo-history';

export const BOX_NAME_MAX_LENGTH = 16;

export type Box = {
  id: string;
  position: number;
  defaultNumber: number;
  name: string | null;
};

export type StorageSave = {
  id: string;
  name: string;
  gameId: number;
  gameSlug: string;
  gameName: string;
  trainerName: string;
  trainerId: string;
};

export type Storage = StorageRef & {
  slotsPerBox: number;
  layoutVersion: number;
  boxes: Box[];
  save: StorageSave | null;
};

export type OwnedPokemon = {
  id: string;
  formId: number;
  gender: FormGender | null;
  isShiny: boolean;
  level: number | null;
  isAlpha: boolean;
  hasGigantamax: boolean;
  ballId: number | null;
  originGameId: number | null;
  originPokedexId: number | null;
  originDexNational: boolean;
  otName: string | null;
  otId: string | null;
  nickname: string | null;
  notes: string | null;
  countsForLivingDex: boolean;
  reachedHome: boolean;
  boxId: string | null;
  slot: number | null;
};

export type PokemonDetails = Omit<OwnedPokemon, 'id' | 'reachedHome' | 'boxId' | 'slot'>;

export const storagesKey = ['storages'] as const;
export const pokemonKey = ['owned-pokemon'] as const;

const KIND_ORDER: Record<StorageKind, number> = { home: 0, bank: 1, save: 2 };

async function fetchStorages(): Promise<Storage[]> {
  const [storages, saves, boxes] = await Promise.all([
    supabase.from('storages').select('id, kind, slots_per_box, layout_version, save_id'),
    supabase
      .from('saves')
      .select('id, name, trainer_name, trainer_id, game_id, games(slug, name, platform, receives_transfers)'),
    fetchAll((from, to) =>
      supabase
        .from('boxes')
        .select('id, storage_id, position, default_number, name')
        .order('position')
        .range(from, to),
    ),
  ]);
  if (storages.error) throw storages.error;
  if (saves.error) throw saves.error;
  const savesById = new Map(saves.data.map((save) => [save.id, save]));
  return storages.data
    .flatMap((row): Storage[] => {
      const save = row.save_id ? savesById.get(row.save_id) : undefined;
      if (row.kind === 'save' && !save?.games) return [];
      return [
        {
          id: row.id,
          kind: row.kind,
          connection: save?.games ? connectionOfPlatform(save.games.platform) : null,
          receives: save?.games ? save.games.receives_transfers : true,
          slotsPerBox: row.slots_per_box,
          layoutVersion: row.layout_version,
          save:
            save && save.games
              ? {
                  id: save.id,
                  name: save.name ?? saveName(save.trainer_name, save.trainer_id),
                  gameId: save.game_id,
                  gameSlug: save.games.slug,
                  gameName: save.games.name,
                  trainerName: save.trainer_name,
                  trainerId: save.trainer_id,
                }
              : null,
          boxes: boxes
            .filter((box) => box.storage_id === row.id)
            .map((box) => ({
              id: box.id,
              position: box.position,
              defaultNumber: box.default_number,
              name: box.name,
            })),
        },
      ];
    })
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
}

export function useStorages() {
  return useQuery({ queryKey: storagesKey, queryFn: fetchStorages, staleTime: 60_000 });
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

const pokemonColumns =
  'id, form_id, gender, is_shiny, level, is_alpha, has_gigantamax, ball_id, origin_game_id, origin_pokedex_id, origin_dex_national, ot_name, ot_id, nickname, notes, counts_for_living_dex, reached_home, box_id, slot_index';

type PokemonRow = {
  id: string;
  form_id: number;
  gender: FormGender | null;
  is_shiny: boolean;
  level: number | null;
  is_alpha: boolean;
  has_gigantamax: boolean;
  ball_id: number | null;
  origin_game_id: number | null;
  origin_pokedex_id: number | null;
  origin_dex_national: boolean;
  ot_name: string | null;
  ot_id: string | null;
  nickname: string | null;
  notes: string | null;
  counts_for_living_dex: boolean;
  reached_home: boolean;
  box_id: string | null;
  slot_index: number | null;
};

function toPokemon(row: PokemonRow): OwnedPokemon {
  return {
    id: row.id,
    formId: row.form_id,
    gender: row.gender,
    isShiny: row.is_shiny,
    level: row.level,
    isAlpha: row.is_alpha,
    hasGigantamax: row.has_gigantamax,
    ballId: row.ball_id,
    originGameId: row.origin_game_id,
    originPokedexId: row.origin_pokedex_id,
    originDexNational: row.origin_dex_national,
    otName: row.ot_name,
    otId: row.ot_id,
    nickname: row.nickname,
    notes: row.notes,
    countsForLivingDex: row.counts_for_living_dex,
    reachedHome: row.reached_home,
    boxId: row.box_id,
    slot: row.slot_index,
  };
}

export function toDetailColumns(details: Partial<PokemonDetails>): TablesUpdate<'owned_pokemon'> {
  const columns: TablesUpdate<'owned_pokemon'> = {};
  if (details.formId !== undefined) columns.form_id = details.formId;
  if (details.gender !== undefined) columns.gender = details.gender;
  if (details.isShiny !== undefined) columns.is_shiny = details.isShiny;
  if (details.level !== undefined) columns.level = details.level;
  if (details.isAlpha !== undefined) columns.is_alpha = details.isAlpha;
  if (details.hasGigantamax !== undefined) columns.has_gigantamax = details.hasGigantamax;
  if (details.ballId !== undefined) columns.ball_id = details.ballId;
  if (details.originGameId !== undefined) columns.origin_game_id = details.originGameId;
  if (details.originPokedexId !== undefined) columns.origin_pokedex_id = details.originPokedexId;
  if (details.originDexNational !== undefined) columns.origin_dex_national = details.originDexNational;
  if (details.otName !== undefined) columns.ot_name = details.otName;
  if (details.otId !== undefined) columns.ot_id = details.otId;
  if (details.nickname !== undefined) columns.nickname = details.nickname;
  if (details.notes !== undefined) columns.notes = details.notes;
  if (details.countsForLivingDex !== undefined) columns.counts_for_living_dex = details.countsForLivingDex;
  return columns;
}

async function fetchPokemon(): Promise<OwnedPokemon[]> {
  const rows = await fetchAll((from, to) =>
    supabase.from('owned_pokemon').select(pokemonColumns).order('id').range(from, to),
  );
  return rows.map(toPokemon);
}

export function useOwnedPokemon() {
  return useQuery({ queryKey: pokemonKey, queryFn: fetchPokemon });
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
    mutationFn: async ({ pokemonId, target }: MoveInput) => {
      const { error } = target
        ? await supabase.rpc('move_pokemon', {
            pokemon_id: pokemonId,
            target_box_id: target.boxId,
            target_slot: target.slot,
          })
        : await supabase.from('owned_pokemon').update({ box_id: null, slot_index: null }).eq('id', pokemonId);
      if (error) throw error;
    },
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
    mutationFn: async ({ boxId, placements }: GroupMoveInput) => {
      const { error } = await supabase.rpc('move_pokemon_group', { target_box_id: boxId, placements });
      if (error) throw error;
    },
    onMutate: ({ boxId, placements }: GroupMoveInput) =>
      optimistic.snapshot((current) => applyGroupPlacements(current, boxId, placements)),
    onSuccess: (_data, _input, context) => recordPositions(optimistic.queryClient, context),
    onError: (_error, _input, context) => optimistic.rollback(context),
    onSettled: () => optimistic.settle(),
  });
}

type CreateInput = Partial<PokemonDetails> & {
  formId: number;
  target: SlotRef | null;
};

export function useCreatePokemon() {
  const optimistic = useOptimisticPokemon();
  return useMutation({
    scope: { id: 'boxes' },
    mutationFn: async ({ target, ...details }: CreateInput) => {
      const { data, error } = await supabase
        .from('owned_pokemon')
        .insert({
          ...toDetailColumns(details),
          form_id: details.formId,
          box_id: target?.boxId ?? null,
          slot_index: target?.slot ?? null,
        })
        .select(pokemonColumns)
        .single();
      if (error) throw error;
      return toPokemon(data);
    },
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
    mutationFn: async ({ id, ...details }: Partial<PokemonDetails> & { id: string }) => {
      const { error } = await supabase.from('owned_pokemon').update(toDetailColumns(details)).eq('id', id);
      if (error) throw error;
    },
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
    mutationFn: async (ids: string | string[]) => {
      const { error } = await supabase.from('owned_pokemon').delete().in('id', [ids].flat());
      if (error) throw error;
    },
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
    mutationFn: async ({ boxId, name }: { boxId: string; name: string | null }) => {
      const { error } = await supabase.from('boxes').update({ name }).eq('id', boxId);
      if (error) throw error;
    },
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
    mutationFn: async ({ storageId, boxIds }: { storageId: string; boxIds: string[] }) => {
      const { error } = await supabase.rpc('set_box_order', {
        target_storage_id: storageId,
        box_ids: boxIds,
      });
      if (error) throw error;
    },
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

export async function findFirstFreeSlot(kind: Connection): Promise<SlotRef | null> {
  const { data, error } = await supabase.rpc('first_free_slot', { storage: kind });
  if (error) throw error;
  const row = data[0];
  return row ? { boxId: row.box_id, slot: row.slot_index } : null;
}

export function errorHint(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'hint' in error && typeof error.hint === 'string') {
    return error.hint;
  }
  return null;
}

export function toInsertRow(pokemon: OwnedPokemon) {
  return {
    ...toDetailColumns(pokemon),
    id: pokemon.id,
    form_id: pokemon.formId,
    box_id: pokemon.boxId,
    slot_index: pokemon.slot,
  };
}
