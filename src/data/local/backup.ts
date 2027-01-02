import type { BackupSummary, ProgressChange } from '../backend/api';
import { type LocalContext } from './context';
import { addRegistrations } from './home-registry';
import { RuleError, rule } from './errors';
import { type PokemonRow, readPokemonRows, writePokemon } from './pokemon-rules';
import { insertSave, writeProgress } from './saves';
import { type Sql } from './sql';

type Entry = Record<string, unknown>;

type ExportedBox = { number: number; name: string | null };

const BACKUP_FORMAT = 'pokedex-backup';
const BACKUP_VERSION = 1;
const STATUSES = new Set(['seen', 'caught']);
const KIND_ORDER: Record<string, number> = { home: 0, bank: 1, save: 2 };

function isEntry(value: unknown): value is Entry {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function entries(value: unknown): Entry[] {
  return Array.isArray(value) ? value.filter(isEntry) : [];
}

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function integer(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isInteger(parsed) ? parsed : null;
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function status(value: unknown): 'seen' | 'caught' | null {
  return typeof value === 'string' && STATUSES.has(value) ? (value as 'seen' | 'caught') : null;
}

async function boxesOf(sql: Sql, storageId: string): Promise<ExportedBox[]> {
  return sql.all<ExportedBox>(
    'SELECT default_number AS number, name FROM boxes WHERE storage_id = ? ORDER BY position',
    [storageId],
  );
}

async function dexProgressOf(sql: Sql, saveId: string) {
  const rows = await sql.all<{
    dex: string;
    form_id: number;
    status: string | null;
    shiny_status: string | null;
  }>(
    `SELECT d.slug AS dex, p.form_id, p.status, p.shiny_status
     FROM save_form_progress p JOIN ref.pokedexes d ON d.id = p.pokedex_id
     WHERE p.save_id = ? ORDER BY d.slug, p.form_id`,
    [saveId],
  );
  return rows.map((row) => ({
    dex: row.dex,
    form: row.form_id,
    status: row.status,
    shinyStatus: row.shiny_status,
  }));
}

async function progressOf(sql: Sql, table: string, saveId: string) {
  const rows = await sql.all<{ form_id: number; status: string | null; shiny_status: string | null }>(
    `SELECT form_id, status, shiny_status FROM ${table} WHERE save_id = ? ORDER BY form_id`,
    [saveId],
  );
  return rows.map((row) => ({ form: row.form_id, status: row.status, shinyStatus: row.shiny_status }));
}

export async function exportBackup(context: LocalContext): Promise<unknown> {
  const sql = context.db;
  const settings = await sql.first<{ normal_kinds: string; shiny_kinds: string }>(
    'SELECT normal_kinds, shiny_kinds FROM living_dex_settings WHERE id = 1',
  );
  const saveRows = await sql.all<{
    id: string;
    slug: string;
    trainer_name: string;
    trainer_id: string;
    created_at: string;
    storage_id: string;
  }>(
    `SELECT s.id, g.slug, s.trainer_name, s.trainer_id, s.created_at, st.id AS storage_id
     FROM saves s JOIN ref.games g ON g.id = s.game_id JOIN storages st ON st.save_id = s.id
     ORDER BY s.created_at, s.id`,
  );
  const saveKeys = new Map(saveRows.map((row, index) => [row.id, index + 1]));
  const saves = [];
  for (const row of saveRows) {
    saves.push({
      key: saveKeys.get(row.id),
      game: row.slug,
      trainerName: row.trainer_name,
      trainerId: row.trainer_id,
      createdAt: row.created_at,
      boxes: await boxesOf(sql, row.storage_id),
      progress: await dexProgressOf(sql, row.id),
      megaProgress: await progressOf(sql, 'save_mega_progress', row.id),
    });
  }
  const accountStorages = await sql.all<{ id: string; kind: string }>(
    'SELECT id, kind FROM storages WHERE save_id IS NULL',
  );
  const storages = [];
  for (const storage of accountStorages.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind])) {
    storages.push({ kind: storage.kind, boxes: await boxesOf(sql, storage.id) });
  }
  const pokemonRows = await sql.all<{
    id: string;
    kind: string | null;
    save_id: string | null;
    position: number | null;
    box: number | null;
    ball: string | null;
    origin: string | null;
    origin_dex: string | null;
  }>(
    `SELECT o.id, st.kind, st.save_id, b.position, b.default_number AS box, ball.slug AS ball,
            origin.slug AS origin, dex.slug AS origin_dex
     FROM owned_pokemon o
     LEFT JOIN ref.balls ball ON ball.id = o.ball_id
     LEFT JOIN ref.games origin ON origin.id = o.origin_game_id
     LEFT JOIN ref.pokedexes dex ON dex.id = o.origin_pokedex_id
     LEFT JOIN boxes b ON b.id = o.box_id
     LEFT JOIN storages st ON st.id = b.storage_id`,
  );
  const details = new Map((await readPokemonRows(sql)).map((row) => [row.id, row]));
  const sorted = pokemonRows
    .map((row) => ({ row, pokemon: details.get(row.id) }))
    .filter((entry): entry is { row: (typeof pokemonRows)[number]; pokemon: PokemonRow } => !!entry.pokemon)
    .sort((a, b) => {
      const rank = (value: { row: (typeof pokemonRows)[number]; pokemon: PokemonRow }) => [
        value.row.kind === null ? 9 : KIND_ORDER[value.row.kind],
        value.row.save_id ? (saveKeys.get(value.row.save_id) ?? 0) : 0,
        value.row.position ?? Number.MAX_SAFE_INTEGER,
        value.pokemon.slot_index ?? Number.MAX_SAFE_INTEGER,
      ];
      const left = rank(a);
      const right = rank(b);
      for (let index = 0; index < left.length; index += 1) {
        if (left[index] !== right[index]) return left[index] - right[index];
      }
      return (
        a.pokemon.created_at.localeCompare(b.pokemon.created_at) || a.pokemon.id.localeCompare(b.pokemon.id)
      );
    });
  const registry = await sql.all<{
    form_id: number;
    is_shiny: number;
    origin: string | null;
    origin_dex: string | null;
    origin_dex_national: number;
  }>(
    `SELECT r.form_id, r.is_shiny, g.slug AS origin, dex.slug AS origin_dex, r.origin_dex_national
     FROM home_registrations r
     LEFT JOIN ref.games g ON g.id = r.origin_game_id
     LEFT JOIN ref.pokedexes dex ON dex.id = r.origin_pokedex_id
     ORDER BY r.form_id, r.is_shiny, g.slug IS NOT NULL, g.slug, dex.slug IS NOT NULL, dex.slug,
       r.origin_dex_national`,
  );
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: context.now(),
    livingDex: settings
      ? { normalKinds: JSON.parse(settings.normal_kinds), shinyKinds: JSON.parse(settings.shiny_kinds) }
      : null,
    saves,
    storages,
    homeRegistry: registry.map((row) => ({
      form: row.form_id,
      isShiny: row.is_shiny === 1,
      origin: row.origin,
      originDex: row.origin_dex,
      originDexNational: row.origin_dex_national === 1,
    })),
    pokemon: sorted.map(({ row, pokemon }) => ({
      form: pokemon.form_id,
      gender: pokemon.gender,
      isShiny: pokemon.is_shiny,
      level: pokemon.level,
      isAlpha: pokemon.is_alpha,
      hasGigantamax: pokemon.has_gigantamax,
      ball: row.ball,
      origin: row.origin,
      originDex: row.origin_dex,
      originDexNational: pokemon.origin_dex_national,
      otName: pokemon.ot_name,
      otId: pokemon.ot_id,
      nickname: pokemon.nickname,
      notes: pokemon.notes,
      countsForLivingDex: pokemon.counts_for_living_dex,
      reachedHome: pokemon.reached_home,
      storage: row.kind,
      save: row.save_id ? (saveKeys.get(row.save_id) ?? null) : null,
      box: row.box,
      slot: pokemon.slot_index,
      createdAt: pokemon.created_at,
    })),
  };
}

async function importBoxLayout(sql: Sql, storageId: string, listed: Entry[]): Promise<void> {
  const boxes = await sql.all<{ id: string; default_number: number; name: string | null }>(
    'SELECT id, default_number, name FROM boxes WHERE storage_id = ? ORDER BY position',
    [storageId],
  );
  const byNumber = new Map<number, { position: number; name: string | null }>();
  listed.forEach((entry, position) => {
    const number = integer(entry.number);
    if (number !== null && !byNumber.has(number)) byNumber.set(number, { position, name: text(entry.name) });
  });
  await sql.run('UPDATE boxes SET position = position + 10000 WHERE storage_id = ?', [storageId]);
  let unlisted = 0;
  for (const box of boxes) {
    const match = byNumber.get(box.default_number);
    const position = match ? match.position : listed.length + unlisted++;
    const name = match ? match.name?.trim() || null : box.name;
    await sql.run('UPDATE boxes SET position = ?, name = ? WHERE id = ?', [position, name, box.id]);
  }
  await sql.run('UPDATE storages SET layout_version = layout_version + 1 WHERE id = ?', [storageId]);
}

function progressChanges(value: unknown, legacyShiny: boolean): ProgressChange[] {
  return entries(value).flatMap((entry) => {
    const formId = integer(entry.form);
    if (formId === null) return [];
    const normal = status(entry.status);
    const shiny = status(entry.shinyStatus) ?? (legacyShiny && entry.shinyCaught === true ? 'caught' : null);
    if (normal === null && shiny === null) return [];
    return [{ formId, progress: { status: normal, shinyStatus: shiny } }];
  });
}

async function dexProgressChanges(
  sql: Sql,
  gameId: number,
  value: unknown,
): Promise<Map<number, ProgressChange[]>> {
  const dexes = await sql.all<{ id: number; slug: string }>(
    `SELECT d.id, d.slug FROM ref.pokedexes d JOIN ref.games g ON g.version_group_id = d.version_group_id
     WHERE g.id = ?`,
    [gameId],
  );
  const listed = await sql.all<{ pokedex_id: number; form_id: number }>(
    `SELECT ef.pokedex_id, ef.form_id FROM ref.pokedex_entry_forms ef
     JOIN ref.pokedexes d ON d.id = ef.pokedex_id JOIN ref.games g ON g.version_group_id = d.version_group_id
     WHERE g.id = ?`,
    [gameId],
  );
  const lists = new Set(listed.map((row) => `${row.pokedex_id}:${row.form_id}`));
  const byDex = new Map<number, ProgressChange[]>();
  for (const entry of entries(value)) {
    const [change] = progressChanges([entry], true);
    if (!change) continue;
    const slug = text(entry.dex);
    const targets = dexes.filter(
      (dex) => (slug === null || dex.slug === slug) && lists.has(`${dex.id}:${change.formId}`),
    );
    for (const dex of targets) byDex.set(dex.id, [...(byDex.get(dex.id) ?? []), change]);
  }
  return byDex;
}

async function lookupId(sql: Sql, table: string, slug: unknown): Promise<number | null> {
  if (typeof slug !== 'string') return null;
  const row = await sql.first<{ id: number }>(`SELECT id FROM ref.${table} WHERE slug = ?`, [slug]);
  return row?.id ?? null;
}

async function importPokemon(
  tx: Sql,
  context: LocalContext,
  entry: Entry,
  saveIds: Map<string, string>,
): Promise<void> {
  const kind = text(entry.storage);
  const saveKey = entry.save === null || entry.save === undefined ? null : String(entry.save);
  const storage =
    kind === 'save'
      ? await tx.first<{ id: string }>('SELECT id FROM storages WHERE save_id = ?', [
          (saveKey && saveIds.get(saveKey)) ?? '',
        ])
      : kind
        ? await tx.first<{ id: string }>('SELECT id FROM storages WHERE kind = ? AND save_id IS NULL', [kind])
        : null;
  const box =
    storage && integer(entry.box) !== null
      ? await tx.first<{ id: string }>('SELECT id FROM boxes WHERE storage_id = ? AND default_number = ?', [
          storage.id,
          integer(entry.box),
        ])
      : null;
  const formId = integer(entry.form);
  if (formId === null) rule('Pokémon without a form', null, '23502');
  const originGameId = await lookupId(tx, 'games', entry.origin);
  const originDex =
    typeof entry.originDex === 'string' && typeof entry.origin === 'string'
      ? await tx.first<{ id: number }>(
          `SELECT d.id FROM ref.pokedexes d JOIN ref.games g ON g.version_group_id = d.version_group_id
           WHERE d.slug = ? AND g.slug = ?`,
          [entry.originDex, entry.origin],
        )
      : null;
  const createdAt = text(entry.createdAt) ?? context.now();
  const gender = entry.gender === 'male' || entry.gender === 'female' ? entry.gender : null;
  const row: PokemonRow = {
    id: context.newId(),
    form_id: formId,
    gender,
    is_shiny: flag(entry.isShiny, false),
    level: integer(entry.level),
    is_alpha: flag(entry.isAlpha, false),
    has_gigantamax: flag(entry.hasGigantamax, false),
    ball_id: await lookupId(tx, 'balls', entry.ball),
    origin_game_id: originGameId,
    origin_pokedex_id: originDex?.id ?? null,
    origin_dex_national: flag(entry.originDexNational, false),
    ot_name: text(entry.otName),
    ot_id: text(entry.otId),
    nickname: text(entry.nickname),
    notes: text(entry.notes),
    counts_for_living_dex: flag(entry.countsForLivingDex, true),
    reached_home: flag(entry.reachedHome, false),
    box_id: box?.id ?? null,
    slot_index: box ? integer(entry.slot) : null,
    created_at: createdAt,
    updated_at: context.now(),
  };
  await writePokemon(tx, context, null, row, new Set());
}

async function importRegistry(tx: Sql, context: LocalContext, listed: unknown): Promise<void> {
  if (!Array.isArray(listed)) {
    const reached = await tx.all<{
      form_id: number;
      is_shiny: number;
      origin_game_id: number | null;
      origin_pokedex_id: number | null;
      origin_dex_national: number;
    }>(
      `SELECT DISTINCT form_id, is_shiny, origin_game_id, origin_pokedex_id, origin_dex_national
       FROM owned_pokemon WHERE reached_home = 1`,
    );
    await addRegistrations(
      tx,
      context,
      reached.map((row) => ({
        formId: row.form_id,
        isShiny: row.is_shiny === 1,
        originGameId: row.origin_game_id,
        originPokedexId: row.origin_pokedex_id,
        originDexNational: row.origin_dex_national === 1,
      })),
    );
    return;
  }
  const games = new Map(
    (await tx.all<{ id: number; slug: string }>('SELECT id, slug FROM ref.games')).map((game) => [
      game.slug,
      game.id,
    ]),
  );
  const dexes = new Map(
    (
      await tx.all<{ id: number; slug: string; game: string }>(
        'SELECT d.id, d.slug, g.slug AS game FROM ref.pokedexes d JOIN ref.games g ON g.version_group_id = d.version_group_id',
      )
    ).map((dex) => [`${dex.game}/${dex.slug}`, dex.id]),
  );
  await addRegistrations(
    tx,
    context,
    entries(listed).flatMap((entry) => {
      const formId = integer(entry.form);
      if (formId === null) return [];
      const origin = text(entry.origin);
      const originDex = text(entry.originDex);
      return [
        {
          formId,
          isShiny: flag(entry.isShiny, false),
          originGameId: origin ? (games.get(origin) ?? null) : null,
          originPokedexId: origin && originDex ? (dexes.get(`${origin}/${originDex}`) ?? null) : null,
          originDexNational: flag(entry.originDexNational, false),
        },
      ];
    }),
  );
}

async function importAll(tx: Sql, context: LocalContext, backup: Entry): Promise<BackupSummary> {
  await tx.run('DELETE FROM transfer_sessions');
  await tx.run('DELETE FROM layout_drafts');
  await tx.run('DELETE FROM owned_pokemon');
  await tx.run('DELETE FROM home_registrations');
  await tx.run('DELETE FROM saves');

  for (const storage of entries(backup.storages)) {
    const row = await tx.first<{ id: string }>('SELECT id FROM storages WHERE kind = ? AND save_id IS NULL', [
      text(storage.kind),
    ]);
    if (!row) rule(`Unknown storage ${String(storage.kind)}`, 'backup_invalid', '22023');
    await importBoxLayout(tx, row.id, entries(storage.boxes));
  }

  const saveIds = new Map<string, string>();
  let saves = 0;
  for (const save of entries(backup.saves)) {
    const game = await tx.first<{ id: number }>('SELECT id FROM ref.games WHERE slug = ?', [text(save.game)]);
    if (!game) rule(`Unknown game ${String(save.game)}`, 'backup_invalid', '22023');
    const trainerName = (text(save.trainerName) ?? '').trim().slice(0, 12) || 'Trainer';
    const trainerId = (text(save.trainerId) ?? '').replace(/[^0-9]/g, '').slice(0, 6) || '0';
    const id = await insertSave(tx, context, {
      gameId: game.id,
      trainerName,
      trainerId,
      createdAt: text(save.createdAt) ?? undefined,
    });
    if (save.key !== null && save.key !== undefined) saveIds.set(String(save.key), id);
    if (Array.isArray(save.boxes)) {
      const storage = await tx.first<{ id: string }>('SELECT id FROM storages WHERE save_id = ?', [id]);
      if (storage) await importBoxLayout(tx, storage.id, entries(save.boxes));
    }
    for (const [pokedexId, changes] of await dexProgressChanges(tx, game.id, save.progress)) {
      await writeProgress(tx, context, id, 'dex', pokedexId, changes);
    }
    await writeProgress(tx, context, id, 'mega', null, progressChanges(save.megaProgress, false));
    saves += 1;
  }

  let pokemon = 0;
  for (const entry of entries(backup.pokemon)) {
    await importPokemon(tx, context, entry, saveIds);
    pokemon += 1;
  }

  await importRegistry(tx, context, backup.homeRegistry);

  if (isEntry(backup.livingDex)) {
    const { normalKinds, shinyKinds } = backup.livingDex;
    const kinds = (value: unknown) =>
      Array.isArray(value) && value.every((kind) => typeof kind === 'string') ? JSON.stringify(value) : null;
    await tx.run(
      `UPDATE living_dex_settings SET normal_kinds = coalesce(?, normal_kinds),
         shiny_kinds = coalesce(?, shiny_kinds), updated_at = ? WHERE id = 1`,
      [kinds(normalKinds), kinds(shinyKinds), context.now()],
    );
  }
  return { saves, pokemon };
}

export function importBackup(context: LocalContext, backup: unknown): Promise<BackupSummary> {
  if (!isEntry(backup) || backup.format !== BACKUP_FORMAT || integer(backup.version) !== BACKUP_VERSION) {
    return Promise.reject(new RuleError('Not a Pokédex backup', 'backup_invalid', '22023'));
  }
  return context.db
    .transaction((tx) => importAll(tx, context, backup))
    .catch((error: unknown) => {
      if (error instanceof RuleError && error.hint === 'backup_invalid') throw error;
      const message = error instanceof Error ? error.message : String(error);
      throw new RuleError(`Invalid backup: ${message}`, 'backup_invalid', '22023');
    });
}
