import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { type CsvRow, parseCsv } from './csv.ts';

export const POKEAPI_COMMIT = 'acf7a9d3a061c6865648e8dc6ce970ae664962fc';

export const ENGLISH_LANGUAGE_ID = '9';

const tables = [
  'regions',
  'generations',
  'version_groups',
  'versions',
  'version_names',
  'pokemon_species',
  'pokemon_species_names',
  'pokemon',
  'pokemon_forms',
  'pokemon_form_names',
] as const;

export type PokeApiTable = (typeof tables)[number];
export type PokeApiData = Record<PokeApiTable, CsvRow[]>;

const cacheDir = join(import.meta.dirname, '..', '..', '.cache', 'pokeapi', POKEAPI_COMMIT);

async function fetchWithRetry(url: string, attempts = 5): Promise<string> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
  throw lastError;
}

async function loadTable(table: PokeApiTable): Promise<CsvRow[]> {
  const path = join(cacheDir, `${table}.csv`);
  if (!existsSync(path)) {
    const url = `https://raw.githubusercontent.com/PokeAPI/pokeapi/${POKEAPI_COMMIT}/data/v2/csv/${table}.csv`;
    await mkdir(cacheDir, { recursive: true });
    await writeFile(path, await fetchWithRetry(url));
  }
  return parseCsv(await readFile(path, 'utf8'));
}

export async function loadPokeApi(): Promise<PokeApiData> {
  const entries = [];
  for (const table of tables) {
    entries.push([table, await loadTable(table)] as const);
  }
  return Object.fromEntries(entries) as PokeApiData;
}
