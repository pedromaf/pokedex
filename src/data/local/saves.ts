import type { ProgressMap } from '../../domain/dex';
import { MAX_SAVES_PER_GAME, trainerIdFits, trainerNameMaxLength } from '../../domain/game-limits';
import type { ProgressChange, ProgressList, Save, SaveInput } from '../backend/api';
import { insertBoxes } from './bootstrap';
import { type LocalContext } from './context';
import { rule } from './errors';
import { gameInfo } from './games';
import { type Sql } from './sql';
import { everyDexOn, readMarks, spreadMarks } from './save-dex';
import { checkTrainerIdOwner } from './trainers';

type SaveRow = {
  id: string;
  game_id: number;
  name: string;
  trainer_name: string;
  trainer_id: string;
  created_at: string;
  last_opened_at: string;
};

const PROGRESS_TABLES = { dex: 'save_form_progress', mega: 'save_mega_progress' } as const;
const MEGA_DEX_GROUP = 'legends-za';

async function checkTrainer(sql: Sql, gameId: number, trainerName: string, trainerId: string) {
  const game = await gameInfo(sql, gameId);
  const name = trainerName.trim();
  if (name.length < 1 || name.length > 12)
    rule('The trainer name must have 1 to 12 characters', null, '23514');
  if (!/^[0-9]{1,6}$/.test(trainerId)) rule('The trainer ID must have 1 to 6 digits', null, '23514');
  if (name.length > trainerNameMaxLength(game.generationId)) {
    rule('The trainer name is too long for this game', 'trainer_name_too_long', '23514');
  }
  if (!trainerIdFits(trainerId, game.generationId)) {
    rule('The trainer ID does not fit this game', 'trainer_id_out_of_range', '23514');
  }
  return game;
}

export async function listSaves(context: LocalContext): Promise<Save[]> {
  const rows = await context.db.all<SaveRow>(
    'SELECT id, game_id, name, trainer_name, trainer_id, created_at, last_opened_at FROM saves ORDER BY created_at',
  );
  return rows.map((row) => ({
    id: row.id,
    gameId: row.game_id,
    name: row.name,
    trainerName: row.trainer_name,
    trainerId: row.trainer_id,
    createdAt: row.created_at,
    lastOpenedAt: row.last_opened_at,
  }));
}

export async function touchSave(context: LocalContext, id: string, openedAt: string): Promise<void> {
  await context.db.run('UPDATE saves SET last_opened_at = ? WHERE id = ?', [openedAt, id]);
}

export async function insertSave(
  tx: Sql,
  context: LocalContext,
  input: SaveInput & { id?: string; createdAt?: string },
): Promise<string> {
  const game = await checkTrainer(tx, input.gameId, input.trainerName, input.trainerId);
  const count = await tx.first<{ total: number }>('SELECT count(*) AS total FROM saves WHERE game_id = ?', [
    input.gameId,
  ]);
  if ((count?.total ?? 0) >= MAX_SAVES_PER_GAME) rule('A game holds at most 5 saves', 'save_limit');
  await checkTrainerIdOwner(tx, input.trainerId, input.trainerName, 'trainer');
  const id = input.id ?? context.newId();
  const now = context.now();
  const createdAt = input.createdAt ?? now;
  await tx.run(
    `INSERT INTO saves (id, game_id, trainer_name, trainer_id, created_at, updated_at, last_opened_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, input.gameId, input.trainerName.trim(), input.trainerId, createdAt, now, createdAt],
  );
  const storageId = context.newId();
  await tx.run(
    "INSERT INTO storages (id, kind, box_count, slots_per_box, save_id) VALUES (?, 'save', ?, ?, ?)",
    [storageId, game.boxCount, game.slotsPerBox, id],
  );
  await insertBoxes(tx, context, storageId, game.boxCount);
  return id;
}

export function createSave(context: LocalContext, input: SaveInput): Promise<string> {
  return context.db.transaction((tx) => insertSave(tx, context, input));
}

export async function updateSave(
  context: LocalContext,
  id: string,
  input: Omit<SaveInput, 'gameId'>,
): Promise<void> {
  await context.db.transaction(async (tx) => {
    const save = await tx.first<{ game_id: number; trainer_name: string; trainer_id: string }>(
      'SELECT game_id, trainer_name, trainer_id FROM saves WHERE id = ?',
      [id],
    );
    if (!save) return;
    await checkTrainer(tx, save.game_id, input.trainerName, input.trainerId);
    const now = context.now();
    const trainerName = input.trainerName.trim();
    await tx.run('UPDATE saves SET trainer_name = ?, trainer_id = ?, updated_at = ? WHERE id = ?', [
      trainerName,
      input.trainerId,
      now,
      id,
    ]);
    if (trainerName === save.trainer_name && input.trainerId === save.trainer_id) return;
    await tx.run(
      `UPDATE owned_pokemon SET ot_name = ?, ot_id = ?, updated_at = ?
       WHERE ot_name IS ? AND ot_id IS ? AND box_id IN (
         SELECT b.id FROM boxes b JOIN storages s ON s.id = b.storage_id WHERE s.save_id = ?
       )`,
      [trainerName, input.trainerId, now, save.trainer_name, save.trainer_id, id],
    );
    await checkTrainerIdOwner(tx, input.trainerId, trainerName, 'trainer');
  });
}

export async function deleteSavePokemon(tx: Sql, saveId: string): Promise<void> {
  await tx.run(
    `DELETE FROM owned_pokemon WHERE box_id IN (
       SELECT b.id FROM boxes b JOIN storages s ON s.id = b.storage_id WHERE s.save_id = ?
     )`,
    [saveId],
  );
}

export async function removeSave(context: LocalContext, id: string): Promise<void> {
  await context.db.transaction(async (tx) => {
    if (await tx.first('SELECT 1 FROM transfer_sessions WHERE save_id = ?', [id])) {
      rule('This save is connected', 'session_locked');
    }
    await deleteSavePokemon(tx, id);
    await tx.run('DELETE FROM saves WHERE id = ?', [id]);
  });
}

export async function readProgress(
  context: LocalContext,
  saveId: string,
  list: ProgressList,
  pokedexId: number | null,
): Promise<ProgressMap> {
  const byDex = list === 'dex';
  const rows = await context.db.all<{
    form_id: number;
    status: 'seen' | 'caught' | null;
    shiny_status: 'seen' | 'caught' | null;
  }>(
    `SELECT form_id, status, shiny_status FROM ${PROGRESS_TABLES[list]}
     WHERE save_id = ?${byDex ? ' AND pokedex_id = ?' : ''} ORDER BY form_id`,
    byDex ? [saveId, pokedexId ?? -1] : [saveId],
  );
  return new Map(rows.map((row) => [row.form_id, { status: row.status, shinyStatus: row.shiny_status }]));
}

async function checkProgressForms(
  tx: Sql,
  saveId: string,
  list: ProgressList,
  pokedexId: number | null,
  formIds: number[],
) {
  if (formIds.length === 0) return;
  if (list === 'mega') {
    const za = await tx.first(
      `SELECT 1 FROM saves s JOIN ref.games g ON g.id = s.game_id
       JOIN ref.version_groups vg ON vg.id = g.version_group_id
       WHERE s.id = ? AND vg.slug = ?`,
      [saveId, MEGA_DEX_GROUP],
    );
    if (!za) rule('Only Legends: Z-A saves have a Mega Evolution Pokédex', null, '23514');
    return;
  }
  const allowed = await tx.all<{ form_id: number }>(
    `SELECT DISTINCT ef.form_id FROM saves s
     JOIN ref.games g ON g.id = s.game_id
     JOIN ref.pokedexes p ON p.version_group_id = g.version_group_id
     JOIN ref.pokedex_entry_forms ef ON ef.pokedex_id = p.id
     WHERE s.id = ? AND p.id = ?`,
    [saveId, pokedexId ?? -1],
  );
  const forms = new Set(allowed.map((row) => row.form_id));
  const outside = formIds.find((formId) => !forms.has(formId));
  if (outside !== undefined) rule(`Form ${outside} is not in dex ${pokedexId} of the game`, null, '23514');
}

export async function writeProgress(
  tx: Sql,
  context: LocalContext,
  saveId: string,
  list: ProgressList,
  pokedexId: number | null,
  changes: ProgressChange[],
): Promise<void> {
  const table = PROGRESS_TABLES[list];
  const now = context.now();
  await checkProgressForms(
    tx,
    saveId,
    list,
    pokedexId,
    changes.filter((change) => change.progress).map((change) => change.formId),
  );
  const dexColumn = list === 'dex' ? 'pokedex_id, ' : '';
  const dexKey = list === 'dex' ? [pokedexId ?? -1] : [];
  const spread = list === 'dex' && pokedexId !== null && (await everyDexOn(tx));
  for (const { formId, progress } of changes) {
    if (spread && pokedexId !== null) {
      const before = await readMarks(tx, saveId, pokedexId, formId);
      await spreadMarks(tx, now, saveId, pokedexId, formId, before, {
        status: progress?.status ?? null,
        shiny_status: progress?.shinyStatus ?? null,
      });
    }
    if (!progress || (progress.status === null && progress.shinyStatus === null)) {
      await tx.run(
        `DELETE FROM ${table} WHERE save_id = ?${list === 'dex' ? ' AND pokedex_id = ?' : ''} AND form_id = ?`,
        [saveId, ...dexKey, formId],
      );
      continue;
    }
    await tx.run(
      `INSERT INTO ${table} (save_id, ${dexColumn}form_id, status, shiny_status, updated_at)
       VALUES (?, ${list === 'dex' ? '?, ' : ''}?, ?, ?, ?)
       ON CONFLICT (save_id, ${dexColumn}form_id) DO UPDATE SET status = excluded.status,
         shiny_status = excluded.shiny_status, updated_at = excluded.updated_at`,
      [saveId, ...dexKey, formId, progress.status, progress.shinyStatus, now],
    );
  }
}

export function setProgress(
  context: LocalContext,
  saveId: string,
  list: ProgressList,
  pokedexId: number | null,
  changes: ProgressChange[],
): Promise<void> {
  return context.db.transaction((tx) => writeProgress(tx, context, saveId, list, pokedexId, changes));
}
