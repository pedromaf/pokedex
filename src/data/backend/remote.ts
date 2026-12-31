import { saveName } from '@/domain/game-limits';
import { connectionOfPlatform, type StorageKind } from '@/domain/transfer';
import { type BoxRenames, type SessionMove } from '@/domain/transfer-session';
import { type DraftPlacement } from '@/domain/sandbox';

import { type Json, type Tables, type TablesUpdate } from '../database.types';
import { fetchAll } from '../fetch-all';
import { supabase } from '../supabase';
import {
  type Backend,
  type BackupSummary,
  type LayoutDraft,
  type OwnedPokemon,
  type PokemonDetails,
  type Storage,
  type TransferSession,
} from './api';

const KIND_ORDER: Record<StorageKind, number> = { home: 0, bank: 1, save: 2 };

export const pokemonColumns =
  'id, form_id, gender, is_shiny, level, is_alpha, has_gigantamax, ball_id, origin_game_id, origin_pokedex_id, origin_dex_national, ot_name, ot_id, nickname, notes, counts_for_living_dex, reached_home, box_id, slot_index';

type PokemonRow = Pick<
  Tables<'owned_pokemon'>,
  | 'id'
  | 'form_id'
  | 'gender'
  | 'is_shiny'
  | 'level'
  | 'is_alpha'
  | 'has_gigantamax'
  | 'ball_id'
  | 'origin_game_id'
  | 'origin_pokedex_id'
  | 'origin_dex_national'
  | 'ot_name'
  | 'ot_id'
  | 'nickname'
  | 'notes'
  | 'counts_for_living_dex'
  | 'reached_home'
  | 'box_id'
  | 'slot_index'
>;

export function toPokemon(row: PokemonRow): OwnedPokemon {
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

function toInsertRow(pokemon: OwnedPokemon) {
  return {
    ...toDetailColumns(pokemon),
    id: pokemon.id,
    form_id: pokemon.formId,
    box_id: pokemon.boxId,
    slot_index: pokemon.slot,
  };
}

function check(result: { error: unknown }) {
  if (result.error) throw result.error;
}

function isSlot(value: Json | undefined): value is { box: string; slot: number } {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof value.box === 'string' &&
    typeof value.slot === 'number'
  );
}

export function toMoves(value: Json): SessionMove[] {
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

export function toRenames(value: Json): BoxRenames {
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

function isPlacement(value: Json): value is DraftPlacement {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return typeof value.id === 'string' && typeof value.box === 'string' && typeof value.slot === 'number';
}

function toDraft(
  row: Pick<
    Tables<'layout_drafts'>,
    'id' | 'storage_id' | 'name' | 'base_layout_version' | 'box_order' | 'placements' | 'updated_at'
  >,
): LayoutDraft {
  return {
    id: row.id,
    storageId: row.storage_id,
    name: row.name,
    baseLayoutVersion: row.base_layout_version,
    boxOrder: row.box_order,
    placements: Array.isArray(row.placements) ? row.placements.filter(isPlacement) : [],
    updatedAt: row.updated_at,
  };
}

const sessionColumns = 'save_id, storage_id, moves, renames, revision';
const draftColumns = 'id, storage_id, name, base_layout_version, box_order, placements, updated_at';
const progressTables = { dex: 'save_form_progress', mega: 'save_mega_progress' } as const;
const DELETE_CHUNK = 200;

export const remoteBackend: Backend = {
  storage: {
    async list() {
      const [storages, saves, boxes] = await Promise.all([
        supabase.from('storages').select('id, kind, slots_per_box, layout_version, save_id'),
        supabase
          .from('saves')
          .select(
            'id, name, trainer_name, trainer_id, game_id, games(slug, name, platform, receives_transfers)',
          ),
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
    },
    async pokemon() {
      const rows = await fetchAll((from, to) =>
        supabase.from('owned_pokemon').select(pokemonColumns).order('id').range(from, to),
      );
      return rows.map(toPokemon);
    },
    async move(pokemonId, target) {
      check(
        target
          ? await supabase.rpc('move_pokemon', {
              pokemon_id: pokemonId,
              target_box_id: target.boxId,
              target_slot: target.slot,
            })
          : await supabase
              .from('owned_pokemon')
              .update({ box_id: null, slot_index: null })
              .eq('id', pokemonId),
      );
    },
    async moveGroup(boxId, placements) {
      check(await supabase.rpc('move_pokemon_group', { target_box_id: boxId, placements }));
    },
    async setPositions(positions) {
      check(await supabase.rpc('set_pokemon_positions', { positions }));
    },
    async create({ target, ...details }) {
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
    async insert(records) {
      check(await supabase.from('owned_pokemon').insert(records.map(toInsertRow)));
    },
    async update(id, details) {
      check(await supabase.from('owned_pokemon').update(toDetailColumns(details)).eq('id', id));
    },
    async remove(ids) {
      check(await supabase.from('owned_pokemon').delete().in('id', ids));
    },
    async renameBox(boxId, name) {
      check(await supabase.from('boxes').update({ name }).eq('id', boxId));
    },
    async setBoxOrder(storageId, boxIds) {
      check(await supabase.rpc('set_box_order', { target_storage_id: storageId, box_ids: boxIds }));
    },
    async firstFreeSlot(kind) {
      const { data, error } = await supabase.rpc('first_free_slot', { storage: kind });
      if (error) throw error;
      const row = data[0];
      return row ? { boxId: row.box_id, slot: row.slot_index } : null;
    },
  },
  saves: {
    async list() {
      const { data, error } = await supabase
        .from('saves')
        .select('id, game_id, name, trainer_name, trainer_id, created_at, last_opened_at')
        .order('created_at');
      if (error) throw error;
      return data.map((row) => ({
        id: row.id,
        gameId: row.game_id,
        name: row.name ?? saveName(row.trainer_name, row.trainer_id),
        trainerName: row.trainer_name,
        trainerId: row.trainer_id,
        createdAt: row.created_at,
        lastOpenedAt: row.last_opened_at,
      }));
    },
    async touch(id, openedAt) {
      check(await supabase.from('saves').update({ last_opened_at: openedAt }).eq('id', id));
    },
    async create(input) {
      const { data, error } = await supabase
        .from('saves')
        .insert({
          game_id: input.gameId,
          trainer_name: input.trainerName.trim(),
          trainer_id: input.trainerId,
        })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
    async update(id, input) {
      check(
        await supabase
          .from('saves')
          .update({ trainer_name: input.trainerName.trim(), trainer_id: input.trainerId })
          .eq('id', id),
      );
    },
    async remove(id) {
      check(await supabase.from('saves').delete().eq('id', id));
    },
    async progress(saveId, list) {
      const rows = await fetchAll((from, to) =>
        supabase
          .from(progressTables[list])
          .select('form_id, status, shiny_status')
          .eq('save_id', saveId)
          .order('form_id')
          .range(from, to),
      );
      return new Map(rows.map((row) => [row.form_id, { status: row.status, shinyStatus: row.shiny_status }]));
    },
    async setProgress(saveId, list, changes) {
      const table = progressTables[list];
      const upserts = changes.flatMap(({ formId, progress }) =>
        progress
          ? [
              {
                save_id: saveId,
                form_id: formId,
                status: progress.status,
                shiny_status: progress.shinyStatus,
              },
            ]
          : [],
      );
      const removed = changes.filter(({ progress }) => !progress).map(({ formId }) => formId);
      if (upserts.length > 0) check(await supabase.from(table).upsert(upserts));
      for (let start = 0; start < removed.length; start += DELETE_CHUNK) {
        check(
          await supabase
            .from(table)
            .delete()
            .eq('save_id', saveId)
            .in('form_id', removed.slice(start, start + DELETE_CHUNK)),
        );
      }
    },
  },
  livingDex: {
    async settings() {
      const { data, error } = await supabase
        .from('living_dex_settings')
        .select('normal_kinds, shiny_kinds')
        .maybeSingle();
      if (error) throw error;
      return data ? { normal: data.normal_kinds, shiny: data.shiny_kinds } : null;
    },
    async update(mode, kinds) {
      const update = mode === 'normal' ? { normal_kinds: kinds } : { shiny_kinds: kinds };
      const { data: auth } = await supabase.auth.getUser();
      check(
        await supabase
          .from('living_dex_settings')
          .update(update)
          .eq('user_id', auth.user?.id ?? ''),
      );
    },
  },
  drafts: {
    async list() {
      const { data, error } = await supabase.from('layout_drafts').select(draftColumns).order('created_at');
      if (error) throw error;
      return data.map(toDraft);
    },
    async create(storageId, name) {
      const { data, error } = await supabase
        .rpc('create_layout_draft', { target_storage_id: storageId, draft_name: name })
        .single();
      if (error) throw error;
      return toDraft(data);
    },
    async update({ id, name, boxOrder, placements }) {
      check(
        await supabase.from('layout_drafts').update({ name, box_order: boxOrder, placements }).eq('id', id),
      );
    },
    async remove(id) {
      check(await supabase.from('layout_drafts').delete().eq('id', id));
    },
    async apply(id, force) {
      const { data, error } = await supabase.rpc('apply_layout_draft', { draft_id: id, force });
      if (error) throw error;
      return data === 'applied' ? 'applied' : 'conflict';
    },
  },
  transfer: {
    async current() {
      const { data, error } = await supabase.from('transfer_sessions').select(sessionColumns).maybeSingle();
      if (error) throw error;
      return data ? toSession(data) : null;
    },
    async start(saveId, kind) {
      const { data, error } = await supabase
        .rpc('start_transfer_session', { target_save_id: saveId, target_kind: kind })
        .single();
      if (error) throw error;
      return toSession(data);
    },
    async update(moves, renames, revision) {
      check(
        await supabase.rpc('update_transfer_session', {
          new_moves: moves,
          new_renames: renames,
          expected_revision: revision,
        }),
      );
    },
    async commit(revision) {
      check(await supabase.rpc('commit_transfer_session', { expected_revision: revision }));
    },
    async cancel() {
      check(await supabase.rpc('cancel_transfer_session'));
    },
  },
  backup: {
    async exportBackup() {
      const { data, error } = await supabase.rpc('export_backup');
      if (error) throw error;
      return data;
    },
    async importBackup(backup) {
      const { data, error } = await supabase.rpc('import_backup', { backup: backup as Json });
      if (error) throw error;
      return data as BackupSummary;
    },
  },
};
