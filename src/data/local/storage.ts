import { saveName } from '../../domain/game-limits';
import { type GroupPlacement } from '../../domain/group-move';
import { type SlotRef } from '../../domain/layout';
import { type Connection, connectionOfPlatform, type StorageKind } from '../../domain/transfer';
import type {
  CreatePokemonInput,
  OwnedPokemon,
  PokemonDetails,
  PositionChange,
  Storage,
} from '../backend/api';
import { type LocalContext } from './context';
import { rule } from './errors';
import {
  deletePokemon,
  lockCheck,
  parkPokemon,
  type PokemonColumn,
  type PokemonRow,
  readPokemonRows,
  type WriteOptions,
  writePokemon,
} from './pokemon-rules';
import { type Sql } from './sql';

const KIND_ORDER: Record<StorageKind, number> = { home: 0, bank: 1, save: 2 };

const DETAIL_COLUMNS: Record<keyof PokemonDetails, PokemonColumn> = {
  formId: 'form_id',
  gender: 'gender',
  isShiny: 'is_shiny',
  level: 'level',
  isAlpha: 'is_alpha',
  hasGigantamax: 'has_gigantamax',
  ballId: 'ball_id',
  originGameId: 'origin_game_id',
  originPokedexId: 'origin_pokedex_id',
  originDexNational: 'origin_dex_national',
  otName: 'ot_name',
  otId: 'ot_id',
  nickname: 'nickname',
  notes: 'notes',
  countsForLivingDex: 'counts_for_living_dex',
};

type StorageListRow = {
  id: string;
  kind: StorageKind;
  slots_per_box: number;
  layout_version: number;
  save_id: string | null;
  save_name: string | null;
  trainer_name: string | null;
  trainer_id: string | null;
  game_id: number | null;
  game_slug: string | null;
  game_name: string | null;
  platform: string | null;
  receives_transfers: number | null;
};

type BoxRow = {
  id: string;
  storage_id: string;
  position: number;
  default_number: number;
  name: string | null;
};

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

function withDetails(row: PokemonRow, details: Partial<PokemonDetails>): [PokemonRow, Set<PokemonColumn>] {
  const next: Record<string, unknown> = { ...row };
  const touched = new Set<PokemonColumn>();
  for (const [key, column] of Object.entries(DETAIL_COLUMNS) as [keyof PokemonDetails, PokemonColumn][]) {
    if (details[key] === undefined) continue;
    next[column] = details[key];
    touched.add(column);
  }
  return [next as PokemonRow, touched];
}

function newRow(
  context: LocalContext,
  id: string,
  details: Partial<PokemonDetails> & { formId: number },
  target: SlotRef | null,
): PokemonRow {
  const now = context.now();
  const blank: PokemonRow = {
    id,
    form_id: details.formId,
    gender: null,
    is_shiny: false,
    level: null,
    is_alpha: false,
    has_gigantamax: false,
    ball_id: null,
    origin_game_id: null,
    origin_pokedex_id: null,
    origin_dex_national: false,
    ot_name: null,
    ot_id: null,
    nickname: null,
    notes: null,
    counts_for_living_dex: true,
    reached_home: false,
    box_id: target?.boxId ?? null,
    slot_index: target?.slot ?? null,
    created_at: now,
    updated_at: now,
  };
  return withDetails(blank, details)[0];
}

const POSITION_COLUMNS = new Set<PokemonColumn>(['box_id', 'slot_index']);

export async function listStorages(context: LocalContext): Promise<Storage[]> {
  const [storages, boxes] = await Promise.all([
    context.db.all<StorageListRow>(
      `SELECT s.id, s.kind, s.slots_per_box, s.layout_version, s.save_id, sv.name AS save_name,
              sv.trainer_name, sv.trainer_id, sv.game_id, g.slug AS game_slug, g.name AS game_name, g.platform,
              g.receives_transfers
       FROM storages s
       LEFT JOIN saves sv ON sv.id = s.save_id
       LEFT JOIN ref.games g ON g.id = sv.game_id
       ORDER BY sv.created_at`,
    ),
    context.db.all<BoxRow>(
      'SELECT id, storage_id, position, default_number, name FROM boxes ORDER BY position',
    ),
  ]);
  const boxesByStorage = new Map<string, BoxRow[]>();
  for (const box of boxes) {
    const list = boxesByStorage.get(box.storage_id) ?? [];
    list.push(box);
    boxesByStorage.set(box.storage_id, list);
  }
  return storages
    .flatMap((row): Storage[] => {
      if (row.kind === 'save' && row.game_slug === null) return [];
      const game =
        row.save_id && row.game_id !== null && row.game_slug !== null && row.game_name !== null
          ? { id: row.game_id, slug: row.game_slug, name: row.game_name, platform: row.platform ?? '' }
          : null;
      return [
        {
          id: row.id,
          kind: row.kind,
          connection: game ? connectionOfPlatform(game.platform) : null,
          receives: game ? row.receives_transfers === 1 : true,
          slotsPerBox: row.slots_per_box,
          layoutVersion: row.layout_version,
          save:
            game && row.save_id
              ? {
                  id: row.save_id,
                  name: row.save_name ?? saveName(row.trainer_name ?? '', row.trainer_id ?? ''),
                  gameId: game.id,
                  gameSlug: game.slug,
                  gameName: game.name,
                  trainerName: row.trainer_name ?? '',
                  trainerId: row.trainer_id ?? '',
                }
              : null,
          boxes: (boxesByStorage.get(row.id) ?? []).map((box) => ({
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

export async function listPokemon(context: LocalContext): Promise<OwnedPokemon[]> {
  return (await readPokemonRows(context.db)).map(toPokemon);
}

async function rowAt(sql: Sql, boxId: string, slot: number): Promise<PokemonRow | null> {
  const occupant = await sql.first<{ id: string }>(
    'SELECT id FROM owned_pokemon WHERE box_id = ? AND slot_index = ?',
    [boxId, slot],
  );
  if (!occupant) return null;
  return (await readPokemonRows(sql, [occupant.id]))[0] ?? null;
}

export async function movePokemon(
  context: LocalContext,
  pokemonId: string,
  target: SlotRef | null,
): Promise<void> {
  await context.db.transaction(async (tx) => {
    const [moving] = await readPokemonRows(tx, [pokemonId]);
    if (!moving) rule(`Pokémon ${pokemonId} not found`, null, 'P0002');
    if (!target) {
      await writePokemon(
        tx,
        context,
        moving,
        { ...moving, box_id: null, slot_index: null },
        POSITION_COLUMNS,
      );
      return;
    }
    if (moving.box_id === target.boxId && moving.slot_index === target.slot) return;
    const occupant = await rowAt(tx, target.boxId, target.slot);
    if (occupant && moving.box_id === null) rule(`Slot ${target.slot} is occupied`, 'slot_occupied');
    await parkPokemon(tx, occupant ? [moving.id, occupant.id] : [moving.id]);
    await writePokemon(
      tx,
      context,
      moving,
      { ...moving, box_id: target.boxId, slot_index: target.slot },
      POSITION_COLUMNS,
    );
    if (occupant) {
      await writePokemon(
        tx,
        context,
        occupant,
        { ...occupant, box_id: moving.box_id, slot_index: moving.slot_index },
        POSITION_COLUMNS,
      );
    }
  });
}

export async function placePokemon(
  tx: Sql,
  context: LocalContext,
  positions: PositionChange[],
  options: WriteOptions = {},
): Promise<void> {
  if (positions.length === 0) rule('Positions must be a non-empty array', null, '22023');
  const rows = await readPokemonRows(
    tx,
    positions.map((position) => position.id),
  );
  if (rows.length !== positions.length) rule('Some Pokémon were not found', null, 'P0002');
  const byId = new Map(rows.map((row) => [row.id, row]));
  await parkPokemon(
    tx,
    rows.map((row) => row.id),
  );
  for (const position of positions) {
    const old = byId.get(position.id);
    if (!old) continue;
    const boxId = position.box;
    await writePokemon(
      tx,
      context,
      old,
      { ...old, box_id: boxId, slot_index: boxId === null ? null : position.slot },
      POSITION_COLUMNS,
      options,
    );
  }
}

export function setPositions(context: LocalContext, positions: PositionChange[]): Promise<void> {
  return context.db.transaction((tx) => placePokemon(tx, context, positions));
}

export function moveGroup(context: LocalContext, boxId: string, placements: GroupPlacement[]): Promise<void> {
  return setPositions(
    context,
    placements.map((placement) => ({ id: placement.id, box: boxId, slot: placement.slot })),
  );
}

export function createPokemon(
  context: LocalContext,
  { target, ...details }: CreatePokemonInput,
): Promise<OwnedPokemon> {
  return context.db.transaction(async (tx) => {
    const row = newRow(context, context.newId(), details, target);
    return toPokemon(await writePokemon(tx, context, null, row, new Set()));
  });
}

export async function insertPokemon(
  tx: Sql,
  context: LocalContext,
  records: OwnedPokemon[],
  options: WriteOptions = {},
): Promise<void> {
  for (const record of records) {
    const target =
      record.boxId !== null && record.slot !== null ? { boxId: record.boxId, slot: record.slot } : null;
    await writePokemon(tx, context, null, newRow(context, record.id, record, target), new Set(), options);
  }
}

export function insertPokemonRecords(context: LocalContext, records: OwnedPokemon[]): Promise<void> {
  return context.db.transaction((tx) => insertPokemon(tx, context, records));
}

export async function updatePokemon(
  context: LocalContext,
  id: string,
  details: Partial<PokemonDetails>,
): Promise<void> {
  await context.db.transaction(async (tx) => {
    const [old] = await readPokemonRows(tx, [id]);
    if (!old) return;
    const [next, touched] = withDetails(old, details);
    await writePokemon(tx, context, old, next, touched);
  });
}

export async function removePokemon(context: LocalContext, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await context.db.transaction(async (tx) => {
    for (const row of await readPokemonRows(tx, ids)) await deletePokemon(tx, row);
  });
}

export async function renameBox(context: LocalContext, boxId: string, name: string | null): Promise<void> {
  await context.db.transaction(async (tx) => {
    await lockCheck(tx, [boxId], {});
    await tx.run('UPDATE boxes SET name = ? WHERE id = ?', [name, boxId]);
  });
}

export async function orderBoxes(
  tx: Sql,
  storageId: string,
  boxIds: string[],
  options: WriteOptions = {},
): Promise<void> {
  const storage = await tx.first('SELECT id FROM storages WHERE id = ?', [storageId]);
  if (!storage) rule(`Storage ${storageId} not found`, null, 'P0002');
  const owned = await tx.all<{ id: string }>('SELECT id FROM boxes WHERE storage_id = ?', [storageId]);
  const ownedIds = new Set(owned.map((box) => box.id));
  if (
    boxIds.length !== owned.length ||
    new Set(boxIds).size !== owned.length ||
    boxIds.some((id) => !ownedIds.has(id))
  ) {
    rule('Box order must list every box of the storage once', 'invalid_box_order', '22023');
  }
  if (boxIds.length === 0) return;
  await lockCheck(tx, [boxIds[0]], options);
  await tx.run('UPDATE boxes SET position = position + 10000 WHERE storage_id = ?', [storageId]);
  for (const [position, id] of boxIds.entries()) {
    await tx.run('UPDATE boxes SET position = ? WHERE id = ?', [position, id]);
  }
  await tx.run('UPDATE storages SET layout_version = layout_version + 1 WHERE id = ?', [storageId]);
}

export function setBoxOrder(context: LocalContext, storageId: string, boxIds: string[]): Promise<void> {
  return context.db.transaction((tx) => orderBoxes(tx, storageId, boxIds));
}

export async function freeSlots(sql: Sql, storageId: string): Promise<SlotRef[]> {
  const storage = await sql.first<{ slots_per_box: number }>(
    'SELECT slots_per_box FROM storages WHERE id = ?',
    [storageId],
  );
  if (!storage) return [];
  const boxes = await sql.all<{ id: string }>('SELECT id FROM boxes WHERE storage_id = ? ORDER BY position', [
    storageId,
  ]);
  const taken = await sql.all<{ box_id: string; slot_index: number }>(
    `SELECT p.box_id, p.slot_index FROM owned_pokemon p JOIN boxes b ON b.id = p.box_id WHERE b.storage_id = ?`,
    [storageId],
  );
  const occupied = new Set(taken.map((row) => `${row.box_id}:${row.slot_index}`));
  return boxes.flatMap((box) =>
    Array.from({ length: storage.slots_per_box }, (_, slot) => ({ boxId: box.id, slot })).filter(
      (ref) => !occupied.has(`${ref.boxId}:${ref.slot}`),
    ),
  );
}

export async function firstFreeSlot(context: LocalContext, kind: Connection): Promise<SlotRef | null> {
  const storage = await context.db.first<{ id: string }>(
    'SELECT id FROM storages WHERE kind = ? AND save_id IS NULL',
    [kind],
  );
  if (!storage) return null;
  return (await freeSlots(context.db, storage.id))[0] ?? null;
}
