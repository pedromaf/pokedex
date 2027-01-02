import { describe, expect, it } from 'vitest';

import { type LocalContext } from './context';
import { RuleError } from './errors';
import {
  readLivingDexSettings,
  readSaveDexSettings,
  updateLivingDexSettings,
  updateSaveDexSettings,
} from './living-dex';
import { createSave, listSaves, readProgress, removeSave, setProgress, touchSave, updateSave } from './saves';
import { migrate } from './schema';
import { createTestContext } from './test-context';

async function gameId(context: LocalContext, slug: string): Promise<number> {
  const row = await context.db.first<{ id: number }>('SELECT id FROM ref.games WHERE slug = ?', [slug]);
  if (!row) throw new Error(`no game ${slug}`);
  return row.id;
}

async function hintOf(work: Promise<unknown>): Promise<string | null> {
  try {
    await work;
  } catch (error) {
    if (error instanceof RuleError) return error.hint ?? error.code;
    throw error;
  }
  return 'ok';
}

describe('local saves', () => {
  it('creates a save with its own storage and boxes', async () => {
    const context = await createTestContext();
    const id = await createSave(context, {
      gameId: await gameId(context, 'scarlet'),
      trainerName: ' Red ',
      trainerId: '123456',
    });
    const [save] = await listSaves(context);
    expect(save).toMatchObject({ id, name: 'Red (123456)', trainerName: 'Red' });
    const storage = await context.db.first<{ boxes: number; box_count: number }>(
      `SELECT s.box_count, count(b.id) AS boxes FROM storages s JOIN boxes b ON b.storage_id = s.id
       WHERE s.save_id = ? GROUP BY s.id`,
      [id],
    );
    expect(storage?.boxes).toBe(storage?.box_count);
    context.close();
  });

  it('holds at most five saves per game', async () => {
    const context = await createTestContext();
    const game = await gameId(context, 'emerald');
    for (let index = 0; index < 5; index += 1) {
      await createSave(context, { gameId: game, trainerName: 'May', trainerId: String(index + 1) });
    }
    expect(await hintOf(createSave(context, { gameId: game, trainerName: 'May', trainerId: '9' }))).toBe(
      'save_limit',
    );
    context.close();
  });

  it('applies the per-generation trainer limits', async () => {
    const context = await createTestContext();
    const emerald = await gameId(context, 'emerald');
    const scarlet = await gameId(context, 'scarlet');
    expect(
      await hintOf(createSave(context, { gameId: emerald, trainerName: 'Brendans', trainerId: '1' })),
    ).toBe('trainer_name_too_long');
    expect(
      await hintOf(createSave(context, { gameId: emerald, trainerName: 'Brendan', trainerId: '65536' })),
    ).toBe('trainer_id_out_of_range');
    expect(
      await hintOf(createSave(context, { gameId: scarlet, trainerName: 'Florian', trainerId: '999999' })),
    ).toBe('ok');
    const [save] = await listSaves(context);
    expect(await hintOf(updateSave(context, save.id, { trainerName: 'A'.repeat(13), trainerId: '1' }))).toBe(
      '23514',
    );
    context.close();
  });

  it('spreads old save progress over the dexes that list the form when upgrading', async () => {
    const context = await createTestContext();
    const save = await createSave(context, {
      gameId: await gameId(context, 'scarlet'),
      trainerName: 'A',
      trainerId: '1',
    });
    await context.db.exec('DROP TABLE save_form_progress');
    await context.db.exec(
      `CREATE TABLE save_form_progress (save_id TEXT NOT NULL, form_id INTEGER NOT NULL, status TEXT,
         shiny_status TEXT, updated_at TEXT NOT NULL, PRIMARY KEY (save_id, form_id))`,
    );
    await context.db.run("INSERT INTO save_form_progress VALUES (?, 25, 'caught', NULL, '2026-12-31')", [
      save,
    ]);
    await context.db.exec('DROP TABLE home_registrations');
    await context.db.exec(
      `CREATE TABLE home_registrations (id TEXT PRIMARY KEY NOT NULL, form_id INTEGER NOT NULL,
         is_shiny INTEGER NOT NULL DEFAULT 0, origin_game_id INTEGER, created_at TEXT NOT NULL);
       CREATE UNIQUE INDEX home_registrations_unique ON home_registrations
         (form_id, is_shiny, ifnull(origin_game_id, 0));`,
    );
    await context.db.exec(
      'ALTER TABLE living_dex_settings DROP COLUMN save_dex_other_games; ALTER TABLE living_dex_settings DROP COLUMN save_dex_every_dex;',
    );
    await context.db.exec('PRAGMA user_version = 2');
    await migrate(context.db);
    const dexId = async (slug: string) =>
      (await context.db.first<{ id: number }>('SELECT id FROM ref.pokedexes WHERE slug = ?', [slug]))?.id ??
      0;
    expect((await readProgress(context, save, 'dex', await dexId('paldea'))).get(25)?.status).toBe('caught');
    expect((await readProgress(context, save, 'dex', await dexId('kitakami'))).get(25)?.status).toBe(
      'caught',
    );
    context.close();
  });

  it('records when a save was last opened', async () => {
    const context = await createTestContext();
    const id = await createSave(context, {
      gameId: await gameId(context, 'scarlet'),
      trainerName: 'A',
      trainerId: '1',
    });
    await touchSave(context, id, '2030-01-01T00:00:00.000Z');
    const [save] = await listSaves(context);
    expect(save.lastOpenedAt).toBe('2030-01-01T00:00:00.000Z');
    context.close();
  });

  it('stores dex progress only for forms of the game, and mega progress only in Z-A', async () => {
    const context = await createTestContext();
    const scarlet = await createSave(context, {
      gameId: await gameId(context, 'scarlet'),
      trainerName: 'A',
      trainerId: '1',
    });
    const sprigatito = await context.db.first<{ id: number }>(
      "SELECT id FROM ref.forms WHERE slug = 'sprigatito'",
    );
    const pidgey = 16;
    const paldea = await context.db.first<{ id: number }>(
      "SELECT id FROM ref.pokedexes WHERE slug = 'paldea'",
    );
    const dex = paldea?.id ?? 0;
    await setProgress(context, scarlet, 'dex', dex, [
      { formId: sprigatito?.id ?? 0, progress: { status: 'caught', shinyStatus: null } },
    ]);
    expect((await readProgress(context, scarlet, 'dex', dex)).get(sprigatito?.id ?? 0)).toEqual({
      status: 'caught',
      shinyStatus: null,
    });
    expect(
      await hintOf(
        setProgress(context, scarlet, 'dex', dex, [
          { formId: pidgey, progress: { status: 'seen', shinyStatus: null } },
        ]),
      ),
    ).toBe('23514');
    expect(
      await hintOf(
        setProgress(context, scarlet, 'mega', null, [
          { formId: pidgey, progress: { status: 'seen', shinyStatus: null } },
        ]),
      ),
    ).toBe('23514');
    await setProgress(context, scarlet, 'dex', dex, [{ formId: sprigatito?.id ?? 0, progress: null }]);
    expect((await readProgress(context, scarlet, 'dex', dex)).size).toBe(0);
    context.close();
  });

  it('deletes a save with its Pokémon, unless it is connected', async () => {
    const context = await createTestContext();
    const id = await createSave(context, {
      gameId: await gameId(context, 'scarlet'),
      trainerName: 'A',
      trainerId: '1',
    });
    const box = await context.db.first<{ id: string; storage_id: string }>(
      'SELECT b.id, b.storage_id FROM boxes b JOIN storages s ON s.id = b.storage_id WHERE s.save_id = ? LIMIT 1',
      [id],
    );
    const now = context.now();
    await context.db.run(
      "INSERT INTO owned_pokemon (id, form_id, box_id, slot_index, created_at, updated_at) VALUES ('p', 1, ?, 0, ?, ?)",
      [box?.id ?? null, now, now],
    );
    await context.db.run(
      'INSERT INTO transfer_sessions (id, save_id, storage_id, created_at, updated_at) VALUES (1, ?, ?, ?, ?)',
      [id, box?.storage_id ?? null, now, now],
    );
    expect(await hintOf(removeSave(context, id))).toBe('session_locked');
    await context.db.run('DELETE FROM transfer_sessions');
    await removeSave(context, id);
    expect(await listSaves(context)).toEqual([]);
    expect(await context.db.first("SELECT id FROM owned_pokemon WHERE id = 'p'")).toBeNull();
    context.close();
  });

  it('reads and updates the Living Dex settings', async () => {
    const context = await createTestContext();
    await updateLivingDexSettings(context, 'shiny', ['default']);
    expect(await readLivingDexSettings(context)).toMatchObject({ shiny: ['default'] });
    context.close();
  });

  it('reads and updates the save dex settings', async () => {
    const context = await createTestContext();
    expect(await readSaveDexSettings(context)).toEqual({ otherGames: true, everyDex: false });
    await updateSaveDexSettings(context, { everyDex: true });
    expect(await readSaveDexSettings(context)).toEqual({ otherGames: true, everyDex: true });
    await updateSaveDexSettings(context, { otherGames: false });
    expect(await readSaveDexSettings(context)).toEqual({ otherGames: false, everyDex: true });
    context.close();
  });
});
