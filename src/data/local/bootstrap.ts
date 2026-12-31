import {
  BANK_BOXES,
  DEFAULT_LIVING_DEX_KINDS,
  HOME_BOXES,
  type LocalContext,
  SLOTS_PER_BOX,
} from './context';
import { migrate } from './schema';
import { type Sql } from './sql';

export async function insertBoxes(
  tx: Sql,
  context: LocalContext,
  storageId: string,
  count: number,
): Promise<void> {
  for (let position = 0; position < count; position += 1) {
    await tx.run('INSERT INTO boxes (id, storage_id, position, default_number) VALUES (?, ?, ?, ?)', [
      context.newId(),
      storageId,
      position,
      position + 1,
    ]);
  }
}

export async function bootstrap(context: LocalContext): Promise<void> {
  await context.db.transaction(async (tx) => {
    for (const [kind, count] of [
      ['home', HOME_BOXES],
      ['bank', BANK_BOXES],
    ] as const) {
      const existing = await tx.first('SELECT id FROM storages WHERE kind = ? AND save_id IS NULL', [kind]);
      if (existing) continue;
      const id = context.newId();
      await tx.run('INSERT INTO storages (id, kind, box_count, slots_per_box) VALUES (?, ?, ?, ?)', [
        id,
        kind,
        count,
        SLOTS_PER_BOX,
      ]);
      await insertBoxes(tx, context, id, count);
    }
    const kinds = JSON.stringify(DEFAULT_LIVING_DEX_KINDS);
    await tx.run(
      'INSERT OR IGNORE INTO living_dex_settings (id, normal_kinds, shiny_kinds, updated_at) VALUES (1, ?, ?, ?)',
      [kinds, kinds, context.now()],
    );
  });
}

export async function eraseUserData(context: LocalContext): Promise<void> {
  await context.db.transaction(async (tx) => {
    for (const table of [
      'transfer_sessions',
      'layout_drafts',
      'owned_pokemon',
      'home_registrations',
      'saves',
      'storages',
      'living_dex_settings',
    ]) {
      await tx.run(`DELETE FROM ${table}`);
    }
  });
  await bootstrap(context);
}

export async function prepareLocalDatabase(context: LocalContext): Promise<void> {
  await migrate(context.db);
  await bootstrap(context);
}
