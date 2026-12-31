import { randomUUID } from 'node:crypto';

import { prepareLocalDatabase } from './bootstrap';
import { type LocalContext } from './context';
import { openNodeDatabase } from './node-database';

export async function createTestContext(): Promise<LocalContext & { close: () => void }> {
  const db = openNodeDatabase();
  let tick = Date.parse('2026-12-30T12:00:00.000Z');
  const context = {
    db,
    newId: () => randomUUID(),
    now: () => new Date((tick += 1000)).toISOString(),
    close: () => db.close(),
  };
  await prepareLocalDatabase(context);
  return context;
}
