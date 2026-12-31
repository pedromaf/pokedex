import { describe, expect, it } from 'vitest';

import { bootstrap } from './bootstrap';
import { migrate, MIGRATIONS } from './schema';
import { createTestContext } from './test-context';

describe('local database', () => {
  it('creates HOME and Bank with their boxes and the Living Dex settings', async () => {
    const context = await createTestContext();
    const storages = await context.db.all<{ kind: string; box_count: number; boxes: number }>(
      `SELECT s.kind, s.box_count, count(b.id) AS boxes
       FROM storages s JOIN boxes b ON b.storage_id = s.id
       GROUP BY s.id ORDER BY s.kind`,
    );
    expect(storages).toEqual([
      { kind: 'bank', box_count: 100, boxes: 100 },
      { kind: 'home', box_count: 300, boxes: 300 },
    ]);
    const first = await context.db.first<{ position: number; default_number: number }>(
      "SELECT b.position, b.default_number FROM boxes b JOIN storages s ON s.id = b.storage_id WHERE s.kind = 'home' ORDER BY b.position LIMIT 1",
    );
    expect(first).toEqual({ position: 0, default_number: 1 });
    const settings = await context.db.first<{ normal_kinds: string }>(
      'SELECT normal_kinds FROM living_dex_settings',
    );
    expect(JSON.parse(settings?.normal_kinds ?? '[]')).toContain('regional');
    context.close();
  });

  it('migrates and bootstraps only once', async () => {
    const context = await createTestContext();
    expect(await migrate(context.db)).toBe(MIGRATIONS.length);
    await bootstrap(context);
    const count = await context.db.first<{ total: number }>('SELECT count(*) AS total FROM storages');
    expect(count?.total).toBe(2);
    context.close();
  });

  it('keeps one Pokémon per slot and cascades a deleted save to its storage', async () => {
    const context = await createTestContext();
    const now = context.now();
    const box = await context.db.first<{ id: string }>('SELECT id FROM boxes LIMIT 1');
    const insert = (id: string) =>
      context.db.run(
        'INSERT INTO owned_pokemon (id, form_id, box_id, slot_index, created_at, updated_at) VALUES (?, 1, ?, 0, ?, ?)',
        [id, box?.id ?? null, now, now],
      );
    await insert('a');
    await expect(insert('b')).rejects.toThrow();

    await context.db.run(
      "INSERT INTO saves (id, game_id, trainer_name, trainer_id, created_at, updated_at, last_opened_at) VALUES ('s', 1, 'Red', '12345', ?, ?, ?)",
      [now, now, now],
    );
    await context.db.run(
      "INSERT INTO storages (id, kind, box_count, slots_per_box, save_id) VALUES ('st', 'save', 12, 30, 's')",
    );
    const save = await context.db.first<{ name: string }>("SELECT name FROM saves WHERE id = 's'");
    expect(save?.name).toBe('Red (12345)');
    await context.db.run("DELETE FROM saves WHERE id = 's'");
    expect(await context.db.first("SELECT id FROM storages WHERE id = 'st'")).toBeNull();
    context.close();
  });

  it('rolls a failed transaction back', async () => {
    const context = await createTestContext();
    await expect(
      context.db.transaction(async (tx) => {
        await tx.run("UPDATE storages SET layout_version = 7 WHERE kind = 'home'");
        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');
    const home = await context.db.first<{ layout_version: number }>(
      "SELECT layout_version FROM storages WHERE kind = 'home'",
    );
    expect(home?.layout_version).toBe(0);
    context.close();
  });
});
