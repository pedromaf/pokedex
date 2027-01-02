import { type Sql } from './sql';

export type Marks = { status: string | null; shiny_status: string | null };

const NO_MARKS: Marks = { status: null, shiny_status: null };

export async function everyDexOn(sql: Sql): Promise<boolean> {
  const row = await sql.first<{ save_dex_every_dex: number }>(
    'SELECT save_dex_every_dex FROM living_dex_settings WHERE id = 1',
  );
  return row?.save_dex_every_dex === 1;
}

export async function readMarks(sql: Sql, saveId: string, pokedexId: number, formId: number): Promise<Marks> {
  return (
    (await sql.first<Marks>(
      'SELECT status, shiny_status FROM save_form_progress WHERE save_id = ? AND pokedex_id = ? AND form_id = ?',
      [saveId, pokedexId, formId],
    )) ?? NO_MARKS
  );
}

async function writeMarks(
  sql: Sql,
  saveId: string,
  pokedexId: number,
  formId: number,
  marks: Marks,
  now: string,
) {
  if (marks.status === null && marks.shiny_status === null) {
    await sql.run('DELETE FROM save_form_progress WHERE save_id = ? AND pokedex_id = ? AND form_id = ?', [
      saveId,
      pokedexId,
      formId,
    ]);
    return;
  }
  await sql.run(
    `INSERT INTO save_form_progress (save_id, pokedex_id, form_id, status, shiny_status, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (save_id, pokedex_id, form_id) DO UPDATE SET status = excluded.status,
       shiny_status = excluded.shiny_status, updated_at = excluded.updated_at`,
    [saveId, pokedexId, formId, marks.status, marks.shiny_status, now],
  );
}

export async function spreadMarks(
  sql: Sql,
  now: string,
  saveId: string,
  pokedexId: number,
  formId: number,
  before: Marks,
  after: Marks,
): Promise<void> {
  const statusChanged = before.status !== after.status;
  const shinyChanged = before.shiny_status !== after.shiny_status;
  if (!statusChanged && !shinyChanged) return;
  const siblings = await sql.all<{ id: number }>(
    `SELECT d.id FROM saves s
     JOIN ref.games g ON g.id = s.game_id
     JOIN ref.pokedexes d ON d.version_group_id = g.version_group_id
     JOIN ref.pokedex_entry_forms ef ON ef.pokedex_id = d.id AND ef.form_id = ?
     WHERE s.id = ? AND d.id <> ?`,
    [formId, saveId, pokedexId],
  );
  for (const { id } of siblings) {
    const current = await readMarks(sql, saveId, id, formId);
    await writeMarks(
      sql,
      saveId,
      id,
      formId,
      {
        status: statusChanged ? after.status : current.status,
        shiny_status: shinyChanged ? after.shiny_status : current.shiny_status,
      },
      now,
    );
  }
}

export async function mergeSaveDexes(sql: Sql, now: string): Promise<void> {
  await sql.run(
    `WITH best AS (
       SELECT save_id, form_id,
         max(CASE status WHEN 'caught' THEN 2 WHEN 'seen' THEN 1 ELSE 0 END) AS status_rank,
         max(CASE shiny_status WHEN 'caught' THEN 2 WHEN 'seen' THEN 1 ELSE 0 END) AS shiny_rank
       FROM save_form_progress GROUP BY save_id, form_id
     )
     INSERT INTO save_form_progress (save_id, pokedex_id, form_id, status, shiny_status, updated_at)
     SELECT b.save_id, d.id, b.form_id,
       CASE b.status_rank WHEN 2 THEN 'caught' WHEN 1 THEN 'seen' END,
       CASE b.shiny_rank WHEN 2 THEN 'caught' WHEN 1 THEN 'seen' END, ?
     FROM best b
     JOIN saves sv ON sv.id = b.save_id
     JOIN ref.games g ON g.id = sv.game_id
     JOIN ref.pokedexes d ON d.version_group_id = g.version_group_id
     JOIN ref.pokedex_entry_forms ef ON ef.pokedex_id = d.id AND ef.form_id = b.form_id
     WHERE true
     ON CONFLICT (save_id, pokedex_id, form_id) DO UPDATE SET status = excluded.status,
       shiny_status = excluded.shiny_status, updated_at = excluded.updated_at`,
    [now],
  );
}
