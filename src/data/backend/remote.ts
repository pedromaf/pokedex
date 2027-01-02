import { saveName } from '@/domain/game-limits';
import { connectionOfPlatform, type StorageKind } from '@/domain/transfer';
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
import { toMoves, toPlacements, toRenames } from './parse';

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
    placements: toPlacements(row.placements),
    updatedAt: row.updated_at,
  };
}

const sessionColumns = 'save_id, storage_id, moves, renames, revision';
const draftColumns = 'id, storage_id, name, base_layout_version, box_order, placements, updated_at';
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
    async progress(saveId, list, pokedexId) {
      const rows = await fetchAll((from, to) =>
        list === 'dex'
          ? supabase
              .from('save_form_progress')
              .select('form_id, status, shiny_status')
              .eq('save_id', saveId)
              .eq('pokedex_id', pokedexId ?? -1)
              .order('form_id')
              .range(from, to)
          : supabase
              .from('save_mega_progress')
              .select('form_id, status, shiny_status')
              .eq('save_id', saveId)
              .order('form_id')
              .range(from, to),
      );
      return new Map(rows.map((row) => [row.form_id, { status: row.status, shinyStatus: row.shiny_status }]));
    },
    async setProgress(saveId, list, pokedexId, changes) {
      const rows = changes.flatMap(({ formId, progress }) =>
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
      const dex = pokedexId ?? -1;
      if (rows.length > 0) {
        check(
          list === 'dex'
            ? await supabase
                .from('save_form_progress')
                .upsert(rows.map((row) => ({ ...row, pokedex_id: dex })))
            : await supabase.from('save_mega_progress').upsert(rows),
        );
      }
      for (let start = 0; start < removed.length; start += DELETE_CHUNK) {
        const chunk = removed.slice(start, start + DELETE_CHUNK);
        check(
          list === 'dex'
            ? await supabase
                .from('save_form_progress')
                .delete()
                .eq('save_id', saveId)
                .eq('pokedex_id', dex)
                .in('form_id', chunk)
            : await supabase.from('save_mega_progress').delete().eq('save_id', saveId).in('form_id', chunk),
        );
      }
    },
  },
  homeRegistry: {
    async list() {
      const rows = await fetchAll((from, to) =>
        supabase
          .from('home_registrations')
          .select('id, form_id, is_shiny, origin_game_id, origin_pokedex_id, origin_dex_national')
          .order('id')
          .range(from, to),
      );
      return rows.map((row) => ({
        id: row.id,
        formId: row.form_id,
        isShiny: row.is_shiny,
        originGameId: row.origin_game_id,
        originPokedexId: row.origin_pokedex_id,
        originDexNational: row.origin_dex_national,
      }));
    },
    async remove(ids) {
      if (ids.length === 0) return;
      check(await supabase.from('home_registrations').delete().in('id', ids));
    },
  },
  saveDex: {
    async settings() {
      const { data, error } = await supabase
        .from('living_dex_settings')
        .select('save_dex_other_games, save_dex_every_dex')
        .maybeSingle();
      if (error) throw error;
      return data ? { otherGames: data.save_dex_other_games, everyDex: data.save_dex_every_dex } : null;
    },
    async update(patch) {
      const { data: auth } = await supabase.auth.getUser();
      check(
        await supabase
          .from('living_dex_settings')
          .update({
            ...(patch.otherGames === undefined ? {} : { save_dex_other_games: patch.otherGames }),
            ...(patch.everyDex === undefined ? {} : { save_dex_every_dex: patch.everyDex }),
          })
          .eq('user_id', auth.user?.id ?? ''),
      );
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
