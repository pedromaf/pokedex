import { trainerIdFits, trainerNameMaxLength } from '../../domain/game-limits';
import { LETS_GO_GROUP } from '../../domain/transfer';
import { type LocalContext } from './context';
import { rule } from './errors';
import { gameInfo } from './games';
import { registerHome } from './home-registry';
import { bool, placeholders, type Sql, type SqlValue } from './sql';
import { everyDexOn, readMarks, spreadMarks } from './save-dex';
import { checkTrainerIdOwner } from './trainers';

export type PokemonRow = {
  id: string;
  form_id: number;
  gender: 'male' | 'female' | null;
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
  created_at: string;
  updated_at: string;
};

export type PokemonColumn = keyof PokemonRow;

export type WriteOptions = { bypassLocks?: boolean };

type StoredRow = Omit<
  PokemonRow,
  | 'is_shiny'
  | 'is_alpha'
  | 'has_gigantamax'
  | 'origin_dex_national'
  | 'counts_for_living_dex'
  | 'reached_home'
> &
  Record<
    | 'is_shiny'
    | 'is_alpha'
    | 'has_gigantamax'
    | 'origin_dex_national'
    | 'counts_for_living_dex'
    | 'reached_home',
    number
  >;

type StorageRow = {
  id: string;
  kind: 'home' | 'bank' | 'save';
  slots_per_box: number;
  save_id: string | null;
};

type FormRow = {
  slug: string;
  species_id: number;
  gender: 'male' | 'female' | null;
  is_storable: number;
  introduced_in_version_group_id: number;
};

const COLUMNS: readonly PokemonColumn[] = [
  'id',
  'form_id',
  'gender',
  'is_shiny',
  'level',
  'is_alpha',
  'has_gigantamax',
  'ball_id',
  'origin_game_id',
  'origin_pokedex_id',
  'origin_dex_national',
  'ot_name',
  'ot_id',
  'nickname',
  'notes',
  'counts_for_living_dex',
  'reached_home',
  'box_id',
  'slot_index',
  'created_at',
  'updated_at',
];

const HOME_PLATFORMS = new Set(['switch', 'mobile']);
const TRAINER_ID_PATTERN = /^[0-9]{1,6}$/;
const LEGACY_ORIGIN_GROUPS = [LETS_GO_GROUP, 'pokemon-go'];

export function fromStored(row: StoredRow): PokemonRow {
  return {
    ...row,
    is_shiny: row.is_shiny === 1,
    is_alpha: row.is_alpha === 1,
    has_gigantamax: row.has_gigantamax === 1,
    origin_dex_national: row.origin_dex_national === 1,
    counts_for_living_dex: row.counts_for_living_dex === 1,
    reached_home: row.reached_home === 1,
  };
}

function toStored(row: PokemonRow): SqlValue[] {
  return COLUMNS.map((column) => {
    const value = row[column];
    return typeof value === 'boolean' ? bool(value) : value;
  });
}

export async function readPokemonRows(sql: Sql, ids?: string[]): Promise<PokemonRow[]> {
  const rows = ids
    ? await sql.all<StoredRow>(
        `SELECT ${COLUMNS.join(', ')} FROM owned_pokemon WHERE id IN (${placeholders(ids.length)})`,
        ids,
      )
    : await sql.all<StoredRow>(`SELECT ${COLUMNS.join(', ')} FROM owned_pokemon ORDER BY id`);
  return rows.map(fromStored);
}

export async function storageOfBox(sql: Sql, boxId: string): Promise<StorageRow> {
  const storage = await sql.first<StorageRow>(
    `SELECT s.id, s.kind, s.slots_per_box, s.save_id FROM boxes b JOIN storages s ON s.id = b.storage_id
     WHERE b.id = ?`,
    [boxId],
  );
  if (!storage) rule(`Box ${boxId} not found`, null, '23503');
  return storage;
}

export async function lockCheck(sql: Sql, boxIds: (string | null)[], options: WriteOptions): Promise<void> {
  if (options.bypassLocks) return;
  const ids = boxIds.filter((id): id is string => id !== null);
  if (ids.length === 0) return;
  const locked = await sql.first(
    `SELECT 1 FROM boxes b JOIN storages s ON s.id = b.storage_id
     JOIN transfer_sessions t ON t.storage_id = s.id OR t.save_id = s.save_id
     WHERE b.id IN (${placeholders(ids.length)}) LIMIT 1`,
    ids,
  );
  if (locked) rule('These boxes are connected to a save', 'session_locked');
}

export async function bumpLayoutVersion(sql: Sql, boxIds: (string | null)[]): Promise<void> {
  const ids = boxIds.filter((id): id is string => id !== null);
  if (ids.length === 0) return;
  await sql.run(
    `UPDATE storages SET layout_version = layout_version + 1
     WHERE id IN (SELECT storage_id FROM boxes WHERE id IN (${placeholders(ids.length)}))`,
    ids,
  );
}

async function generationOf(sql: Sql, gameId: number | null): Promise<number | null> {
  if (gameId === null) return null;
  const row = await sql.first<{ generation_id: number }>(
    `SELECT vg.generation_id FROM ref.games g JOIN ref.version_groups vg ON vg.id = g.version_group_id
     WHERE g.id = ?`,
    [gameId],
  );
  return row?.generation_id ?? null;
}

async function formInGame(sql: Sql, formId: number, versionGroupId: number): Promise<boolean> {
  const row = await sql.first<{ listed: number; total: number }>(
    `SELECT sum(form_id = ?) AS listed, count(*) AS total FROM ref.game_forms WHERE version_group_id = ?`,
    [formId, versionGroupId],
  );
  return !row || row.total === 0 || (row.listed ?? 0) > 0;
}

async function checkGigantamax(sql: Sql, row: PokemonRow) {
  if (!row.has_gigantamax) return;
  const gmax = await sql.first(
    `SELECT 1 FROM ref.forms f JOIN ref.forms g ON g.species_id = f.species_id AND g.kind = 'gigantamax'
     WHERE f.id = ?`,
    [row.form_id],
  );
  if (!gmax) rule('This species has no Gigantamax form', 'gigantamax_unavailable');
}

async function applyHomeOriginDex(sql: Sql, row: PokemonRow) {
  if (row.box_id === null || row.origin_pokedex_id !== null) return;
  const storage = await storageOfBox(sql, row.box_id);
  if (storage.kind !== 'save') row.origin_dex_national = true;
}

async function checkOriginDex(sql: Sql, row: PokemonRow) {
  if (row.origin_pokedex_id === null) return;
  const listed = await sql.first(
    `SELECT 1 FROM ref.forms f JOIN ref.pokedex_entries e ON e.species_id = f.species_id
     WHERE f.id = ? AND e.pokedex_id = ?`,
    [row.form_id, row.origin_pokedex_id],
  );
  if (!listed) rule('The origin dex must list the species', 'origin_dex_mismatch');
}

async function checkOtId(sql: Sql, row: PokemonRow) {
  if (row.ot_id === null) return;
  const generation = await generationOf(sql, row.origin_game_id);
  if (!TRAINER_ID_PATTERN.test(row.ot_id) || !trainerIdFits(row.ot_id, generation)) {
    rule('The OT ID does not fit the origin game', 'trainer_id_out_of_range', '23514');
  }
}

async function checkOtName(sql: Sql, row: PokemonRow) {
  if (row.ot_name === null) return;
  const generation = await generationOf(sql, row.origin_game_id);
  if (row.ot_name.trim().length > trainerNameMaxLength(generation)) {
    rule('The OT name is too long for the origin game', 'trainer_name_too_long', '23514');
  }
}

async function saveGame(sql: Sql, saveId: string | null) {
  const save = await sql.first<{ game_id: number }>('SELECT game_id FROM saves WHERE id = ?', [saveId]);
  if (!save) rule('Save not found', null, '23503');
  return gameInfo(sql, save.game_id);
}

async function checkGender(sql: Sql, row: PokemonRow, form: FormRow) {
  if (form.gender !== null) {
    if (row.gender === null) row.gender = form.gender;
    else if (row.gender !== form.gender) rule(`Form ${form.slug} is always ${form.gender}`, null, '23514');
    return;
  }
  const species = await sql.first<{ gender_rate: number }>(
    'SELECT gender_rate FROM ref.species WHERE id = ?',
    [form.species_id],
  );
  const rate = species?.gender_rate;
  if (rate === -1 && row.gender !== null) rule(`Form ${form.slug} is genderless`, null, '23514');
  if (rate === 0 && row.gender === 'female') rule(`Form ${form.slug} is always male`, null, '23514');
  if (rate === 8 && row.gender === 'male') rule(`Form ${form.slug} is always female`, null, '23514');
}

async function enterSave(
  sql: Sql,
  row: PokemonRow,
  form: FormRow,
  target: StorageRow,
  previous: StorageRow | null,
) {
  const game = await saveGame(sql, target.save_id);
  if (previous?.kind === 'save') rule('Pokémon cannot move between two saves', 'save_to_save');
  if (previous) {
    if ((previous.kind === 'home') !== HOME_PLATFORMS.has(game.platform)) {
      rule('This game does not connect to that storage', 'wrong_connection');
    }
    if (!game.receivesTransfers) rule('This game cannot receive Pokémon', 'game_not_receiving');
  }
  if (!(await formInGame(sql, row.form_id, game.versionGroupId))) {
    rule(`Form ${form.slug} does not exist in this game`, 'form_not_in_game');
  }
  if (!previous) return;
  if (game.versionGroupSlug === LETS_GO_GROUP && row.origin_game_id !== null) {
    const allowed = await sql.first(
      `SELECT 1 FROM ref.games g JOIN ref.version_groups vg ON vg.id = g.version_group_id
       WHERE g.id = ? AND vg.slug IN (${placeholders(LEGACY_ORIGIN_GROUPS.length)})`,
      [row.origin_game_id, ...LEGACY_ORIGIN_GROUPS],
    );
    if (!allowed) rule("Only Pokémon from Let's Go or GO can enter this game", 'origin_not_in_game');
  }
  const ownDex =
    row.origin_pokedex_id !== null &&
    (await sql.first('SELECT 1 FROM ref.pokedexes WHERE id = ? AND version_group_id = ?', [
      row.origin_pokedex_id,
      game.versionGroupId,
    ]));
  if (row.origin_dex_national || !ownDex) {
    const dex = await sql.first<{ id: number }>(
      `SELECT d.id FROM ref.pokedexes d
       JOIN ref.pokedex_entries e ON e.pokedex_id = d.id
       JOIN ref.forms f ON f.species_id = e.species_id
       WHERE f.id = ? AND d.version_group_id = ?
       ORDER BY d.dlc_version_group_id IS NOT NULL, d.sort_order, d.id LIMIT 1`,
      [row.form_id, game.versionGroupId],
    );
    row.origin_pokedex_id = dex?.id ?? null;
    row.origin_dex_national = false;
  }
}

async function enterBank(sql: Sql, row: PokemonRow, form: FormRow, previous: StorageRow | null) {
  if (row.reached_home || previous?.kind === 'home') {
    rule('Pokémon that reached HOME cannot return to Pokémon Bank', 'home_to_bank');
  }
  const introduced = await sql.first<{ bank_compatible: number }>(
    'SELECT bank_compatible FROM ref.version_groups WHERE id = ?',
    [form.introduced_in_version_group_id],
  );
  if (introduced?.bank_compatible !== 1) {
    rule(`Form ${form.slug} cannot be stored in Pokémon Bank`, 'form_not_in_bank');
  }
  if (row.origin_game_id === null) return;
  const origin = await sql.first<{ bank_compatible: number; platform: string }>(
    `SELECT vg.bank_compatible, g.platform FROM ref.games g
     JOIN ref.version_groups vg ON vg.id = g.version_group_id WHERE g.id = ?`,
    [row.origin_game_id],
  );
  if (origin && (origin.bank_compatible !== 1 || HOME_PLATFORMS.has(origin.platform))) {
    rule('Pokémon from this game cannot be stored in Pokémon Bank', 'origin_not_in_bank');
  }
}

async function validate(sql: Sql, old: PokemonRow | null, row: PokemonRow) {
  const form = await sql.first<FormRow>(
    `SELECT slug, species_id, gender, is_storable, introduced_in_version_group_id FROM ref.forms WHERE id = ?`,
    [row.form_id],
  );
  if (!form) rule(`Form ${row.form_id} not found`, null, '23503');
  if (form.is_storable !== 1) rule(`Form ${form.slug} cannot be stored in a box`, null, '23514');
  await checkGender(sql, row, form);
  if (row.box_id === null) return;

  const target = await storageOfBox(sql, row.box_id);
  if (row.slot_index === null || row.slot_index >= target.slots_per_box) {
    rule(`Slot ${row.slot_index} is outside the box`, null, '23514');
  }
  const previous = old?.box_id ? await storageOfBox(sql, old.box_id) : null;
  if (previous?.id === target.id) {
    if (target.kind === 'home') row.reached_home = true;
    return;
  }
  if (target.kind === 'save') {
    await enterSave(sql, row, form, target, previous);
    return;
  }
  if (previous?.kind === 'save') {
    const game = await saveGame(sql, previous.save_id);
    if ((target.kind === 'home') !== HOME_PLATFORMS.has(game.platform)) {
      rule('This game does not connect to that storage', 'wrong_connection');
    }
  }
  if (target.kind === 'home') {
    row.reached_home = true;
    return;
  }
  await enterBank(sql, row, form, previous);
}

async function beforeWrite(
  sql: Sql,
  old: PokemonRow | null,
  row: PokemonRow,
  touched: ReadonlySet<PokemonColumn>,
  options: WriteOptions,
) {
  const fires = (columns: PokemonColumn[]) => old === null || columns.some((column) => touched.has(column));
  if (fires(['has_gigantamax', 'form_id'])) await checkGigantamax(sql, row);
  if (fires(['box_id', 'origin_pokedex_id', 'origin_dex_national'])) await applyHomeOriginDex(sql, row);
  if (fires(['origin_game_id', 'origin_pokedex_id', 'form_id'])) await checkOriginDex(sql, row);
  if (fires(['ot_id', 'origin_game_id'])) await checkOtId(sql, row);
  if (fires(['ot_name', 'origin_game_id'])) await checkOtName(sql, row);
  if (fires(['ot_name', 'ot_id'])) await checkTrainerIdOwner(sql, row.ot_id, row.ot_name, 'ot', row.id);
  await lockCheck(sql, [old?.box_id ?? null, row.box_id], options);
  await validate(sql, old, row);
}

async function countsOtherGames(sql: Sql): Promise<boolean> {
  const row = await sql.first<{ save_dex_other_games: number }>(
    'SELECT save_dex_other_games FROM living_dex_settings WHERE id = 1',
  );
  return (row?.save_dex_other_games ?? 1) === 1;
}

async function markSaveDex(
  sql: Sql,
  context: LocalContext,
  old: PokemonRow | null,
  row: PokemonRow,
  touched: ReadonlySet<PokemonColumn>,
) {
  if (
    old &&
    !['box_id', 'form_id', 'is_shiny', 'origin_pokedex_id'].some((column) =>
      touched.has(column as PokemonColumn),
    )
  )
    return;
  if (row.box_id === null || row.origin_pokedex_id === null) return;
  if (
    old &&
    old.box_id === row.box_id &&
    old.form_id === row.form_id &&
    old.is_shiny === row.is_shiny &&
    old.origin_pokedex_id === row.origin_pokedex_id
  )
    return;
  const storage = await storageOfBox(sql, row.box_id);
  if (storage.save_id === null) return;
  const listed = await sql.first(
    `SELECT 1 FROM saves s
     JOIN ref.games g ON g.id = s.game_id
     JOIN ref.pokedexes d ON d.version_group_id = g.version_group_id
     JOIN ref.pokedex_entry_forms ef ON ef.pokedex_id = d.id
     WHERE s.id = ? AND d.id = ? AND ef.form_id = ? LIMIT 1`,
    [storage.save_id, row.origin_pokedex_id, row.form_id],
  );
  if (!listed) return;
  if (row.origin_game_id !== null && !(await countsOtherGames(sql))) {
    const ownGame = await sql.first(
      `SELECT 1 FROM saves s
       JOIN ref.games g ON g.id = s.game_id
       JOIN ref.games origin ON origin.version_group_id = g.version_group_id
       WHERE s.id = ? AND origin.id = ?`,
      [storage.save_id, row.origin_game_id],
    );
    if (!ownGame) return;
  }
  const column = row.is_shiny ? 'shiny_status' : 'status';
  const before = await readMarks(sql, storage.save_id, row.origin_pokedex_id, row.form_id);
  await sql.run(
    `INSERT INTO save_form_progress (save_id, pokedex_id, form_id, ${column}, updated_at)
     VALUES (?, ?, ?, 'caught', ?)
     ON CONFLICT (save_id, pokedex_id, form_id) DO UPDATE SET ${column} = 'caught',
       updated_at = excluded.updated_at`,
    [storage.save_id, row.origin_pokedex_id, row.form_id, context.now()],
  );
  if (!(await everyDexOn(sql))) return;
  const after = await readMarks(sql, storage.save_id, row.origin_pokedex_id, row.form_id);
  await spreadMarks(sql, context.now(), storage.save_id, row.origin_pokedex_id, row.form_id, before, after);
}

function isSlotConflict(error: unknown): boolean {
  return error instanceof Error && /UNIQUE constraint failed: owned_pokemon\.box_id/.test(error.message);
}

export async function writePokemon(
  sql: Sql,
  context: LocalContext,
  old: PokemonRow | null,
  next: PokemonRow,
  touched: ReadonlySet<PokemonColumn>,
  options: WriteOptions = {},
): Promise<PokemonRow> {
  const row = { ...next };
  await beforeWrite(sql, old, row, touched, options);
  try {
    if (old) {
      row.updated_at = context.now();
      await sql.run(
        `UPDATE owned_pokemon SET ${COLUMNS.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`,
        [...toStored(row), row.id],
      );
    } else {
      await sql.run(
        `INSERT INTO owned_pokemon (${COLUMNS.join(', ')}) VALUES (${placeholders(COLUMNS.length)})`,
        toStored(row),
      );
    }
  } catch (error) {
    if (isSlotConflict(error)) rule('A target slot is occupied', 'slot_occupied');
    throw error;
  }
  if (!old) await bumpLayoutVersion(sql, [row.box_id]);
  else if (old.box_id !== row.box_id || old.slot_index !== row.slot_index) {
    await bumpLayoutVersion(sql, [old.box_id, row.box_id]);
  }
  await markSaveDex(sql, context, old, row, touched);
  await registerHome(sql, context, old, row);
  return row;
}

export async function deletePokemon(sql: Sql, old: PokemonRow, options: WriteOptions = {}): Promise<void> {
  await lockCheck(sql, [old.box_id], options);
  await sql.run('DELETE FROM owned_pokemon WHERE id = ?', [old.id]);
  await bumpLayoutVersion(sql, [old.box_id]);
}

export async function parkPokemon(sql: Sql, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await sql.run(
    `UPDATE owned_pokemon SET box_id = NULL, slot_index = NULL WHERE id IN (${placeholders(ids.length)})`,
    ids,
  );
}
