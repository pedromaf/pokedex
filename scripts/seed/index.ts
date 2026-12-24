import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { buildCore, type VersionGroupOverrides } from './build-core.ts';
import { type FormOverrides } from './classify.ts';
import { loadPokeApi, POKEAPI_COMMIT } from './pokeapi.ts';
import { insertStatements } from './sql.ts';

const root = join(import.meta.dirname, '..', '..');

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(join(root, path), 'utf8')) as T;
}

async function main() {
  const data = await loadPokeApi();
  const core = buildCore(
    data,
    await readJson<FormOverrides>('data/overrides/forms.json'),
    await readJson<VersionGroupOverrides>('data/overrides/version-groups.json'),
  );

  const sql = [
    insertStatements('public.regions', core.regions),
    insertStatements('public.generations', core.generations),
    insertStatements('public.version_groups', core.versionGroups),
    insertStatements('public.games', core.games),
    insertStatements('public.species', core.species),
    insertStatements('public.forms', core.forms),
  ].join('\n');

  const seedsDir = join(root, 'supabase', 'seeds');
  await mkdir(seedsDir, { recursive: true });
  await writeFile(join(seedsDir, '01_reference_core.sql'), sql);

  console.log(`PokeAPI ${POKEAPI_COMMIT.slice(0, 7)}`);
  for (const [table, rows] of Object.entries(core)) console.log(`${table}: ${rows.length}`);
}

await main();
