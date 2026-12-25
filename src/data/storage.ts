import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { applyGroupPlacements, type GroupPlacement } from '@/domain/group-move';
import { applyMove, type SlotRef } from '@/domain/layout';
import { type StorageKind } from '@/domain/transfer';

import { type TablesUpdate } from './database.types';
import { fetchAll } from './fetch-all';
import { type FormGender } from './reference';
import { supabase } from './supabase';

export const BOX_NAME_MAX_LENGTH = 16;

export type Box = {
  id: string;
  position: number;
  defaultNumber: number;
  name: string | null;
};

export type Storage = {
  id: string;
  kind: StorageKind;
  slotsPerBox: number;
  layoutVersion: number;
  boxes: Box[];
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

async function fetchStorages(): Promise<Storage[]> {
  const [storages, boxes] = await Promise.all([
    supabase.from('storages').select('id, kind, slots_per_box, layout_version'),
    fetchAll((from, to) =>
      supabase
        .from('boxes')
        .select('id, storage_id, position, default_number, name')
        .order('position')
        .range(from, to),
    ),
  ]);
  if (storages.error) throw storages.error;
  return storages.data
    .map((row) => ({
      id: row.id,
      kind: row.kind,
      slotsPerBox: row.slots_per_box,
      layoutVersion: row.layout_version,
      boxes: boxes
        .filter((box) => box.storage_id === row.id)
        .map((box) => ({
          id: box.id,
          position: box.position,
          defaultNumber: box.default_number,
          name: box.name,
        })),
    }))
    .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'home' ? -1 : 1));
}

export function useStorages() {
  return useQuery({ queryKey: storagesKey, queryFn: fetchStorages, staleTime: 60_000 });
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

function toDetailColumns(details: Partial<PokemonDetails>): TablesUpdate<'owned_pokemon'> {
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

function useOptimisticPokemon() {
  const queryClient = useQueryClient();
  return {
    queryClient,
    async snapshot(update: (current: OwnedPokemon[]) => OwnedPokemon[]) {
      await queryClient.cancelQueries({ queryKey: pokemonKey });
      const previous = queryClient.getQueryData<OwnedPokemon[]>(pokemonKey);
      if (previous) queryClient.setQueryData(pokemonKey, update(previous));
      return { previous };
    },
    rollback(context: { previous?: OwnedPokemon[] } | undefined) {
      if (context?.previous) queryClient.setQueryData(pokemonKey, context.previous);
    },
    refresh() {
      void queryClient.invalidateQueries({ queryKey: pokemonKey });
      void queryClient.invalidateQueries({ queryKey: storagesKey });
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
    onError: (_error, _input, context) => optimistic.rollback(context),
    onSettled: () => void optimistic.queryClient.invalidateQueries({ queryKey: storagesKey }),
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
    onError: (_error, _input, context) => optimistic.rollback(context),
    onSettled: () => void optimistic.queryClient.invalidateQueries({ queryKey: storagesKey }),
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
      void optimistic.queryClient.invalidateQueries({ queryKey: storagesKey });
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
    onError: (_error, _id, context) => optimistic.rollback(context),
    onSettled: () => void optimistic.queryClient.invalidateQueries({ queryKey: storagesKey }),
  });
}

export function useRenameBox() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ boxId, name }: { boxId: string; name: string | null }) => {
      const { error } = await supabase.from('boxes').update({ name }).eq('id', boxId);
      if (error) throw error;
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
    onError: (_error, _variables, context) => queryClient.setQueryData(storagesKey, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: storagesKey }),
  });
}

export async function findFirstFreeSlot(kind: StorageKind): Promise<SlotRef | null> {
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
