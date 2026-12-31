import { randomUUID } from 'expo-crypto';
import { importDatabaseFromAssetAsync, openDatabaseAsync } from 'expo-sqlite';

import { prepareLocalDatabase } from './bootstrap';
import { notifyLocalChange } from './changes';
import { type LocalContext } from './context';
import { expoDatabase } from './expo-database';
import { REFERENCE_VERSION } from './reference-version';

const REFERENCE_FILE = 'ref.db';
const USER_FILE = 'pokedex.db';
const REFERENCE_VERSION_KEY = 'pokedex.referenceVersion';

async function openContext(): Promise<LocalContext> {
  const stale = localStorage.getItem(REFERENCE_VERSION_KEY) !== REFERENCE_VERSION;
  await importDatabaseFromAssetAsync(REFERENCE_FILE, {
    assetId: require('../../../assets/reference/ref.db'),
    forceOverwrite: stale,
  });
  localStorage.setItem(REFERENCE_VERSION_KEY, REFERENCE_VERSION);

  const raw = await openDatabaseAsync(USER_FILE);
  await raw.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const directory = raw.databasePath.slice(0, raw.databasePath.lastIndexOf('/'));
  await raw.runAsync('ATTACH DATABASE ? AS ref', [`${directory}/${REFERENCE_FILE}`]);

  const context: LocalContext = {
    db: expoDatabase(raw, notifyLocalChange),
    newId: () => randomUUID(),
    now: () => new Date().toISOString(),
  };
  await prepareLocalDatabase(context);
  return context;
}

let opening: Promise<LocalContext> | null = null;

export function localContext(): Promise<LocalContext> {
  opening ??= openContext().catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}
