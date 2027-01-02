import type { HomeRegistration } from '../backend/api';
import { type LocalContext } from './context';
import { placeholders, type Sql } from './sql';

type Registered = {
  form_id: number;
  is_shiny: boolean;
  origin_game_id: number | null;
  origin_pokedex_id: number | null;
  origin_dex_national: boolean;
  box_id: string | null;
};

export async function registerHome(
  sql: Sql,
  context: LocalContext,
  old: Registered | null,
  row: Registered,
): Promise<void> {
  if (row.box_id === null) return;
  if (
    old &&
    old.box_id === row.box_id &&
    old.form_id === row.form_id &&
    old.is_shiny === row.is_shiny &&
    old.origin_game_id === row.origin_game_id &&
    old.origin_pokedex_id === row.origin_pokedex_id &&
    old.origin_dex_national === row.origin_dex_national
  )
    return;
  await sql.run(
    `INSERT OR IGNORE INTO home_registrations
       (id, form_id, is_shiny, origin_game_id, origin_pokedex_id, origin_dex_national, created_at)
     SELECT ?, ?, ?, ?, ?, ?, ? FROM boxes b JOIN storages s ON s.id = b.storage_id
     WHERE b.id = ? AND s.kind = 'home' AND s.save_id IS NULL`,
    [
      context.newId(),
      row.form_id,
      row.is_shiny ? 1 : 0,
      row.origin_game_id,
      row.origin_pokedex_id,
      row.origin_dex_national ? 1 : 0,
      context.now(),
      row.box_id,
    ],
  );
}

export async function addRegistrations(
  sql: Sql,
  context: LocalContext,
  rows: readonly Omit<HomeRegistration, 'id'>[],
): Promise<void> {
  for (const row of rows) {
    await sql.run(
      `INSERT OR IGNORE INTO home_registrations
         (id, form_id, is_shiny, origin_game_id, origin_pokedex_id, origin_dex_national, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        context.newId(),
        row.formId,
        row.isShiny ? 1 : 0,
        row.originGameId,
        row.originPokedexId,
        row.originDexNational ? 1 : 0,
        context.now(),
      ],
    );
  }
}

export async function listHomeRegistrations(context: LocalContext): Promise<HomeRegistration[]> {
  const rows = await context.db.all<{
    id: string;
    form_id: number;
    is_shiny: number;
    origin_game_id: number | null;
    origin_pokedex_id: number | null;
    origin_dex_national: number;
  }>(
    `SELECT id, form_id, is_shiny, origin_game_id, origin_pokedex_id, origin_dex_national
     FROM home_registrations ORDER BY form_id, is_shiny`,
  );
  return rows.map((row) => ({
    id: row.id,
    formId: row.form_id,
    isShiny: row.is_shiny === 1,
    originGameId: row.origin_game_id,
    originPokedexId: row.origin_pokedex_id,
    originDexNational: row.origin_dex_national === 1,
  }));
}

export async function removeHomeRegistrations(context: LocalContext, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await context.db.run(`DELETE FROM home_registrations WHERE id IN (${placeholders(ids.length)})`, ids);
}
