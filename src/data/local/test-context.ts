import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

import { prepareLocalDatabase } from './bootstrap';
import { type LocalContext } from './context';
import { openNodeDatabase } from './node-database';

const REFERENCE_PATH = join(import.meta.dirname, '..', '..', '..', 'assets', 'reference', 'ref.db');

export async function createTestContext(): Promise<LocalContext & { close: () => void }> {
  const db = openNodeDatabase();
  db.raw.prepare('ATTACH DATABASE ? AS ref').run(REFERENCE_PATH);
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
