import { type CsvRow, parseCsv } from './csv.ts';
import { cachedText } from './download.ts';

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
  'pokemon_dex_numbers',
  'items',
  'item_names',
] as const;

export type PokeApiTable = (typeof tables)[number];
export type PokeApiData = Record<PokeApiTable, CsvRow[]>;

async function loadTable(table: PokeApiTable): Promise<CsvRow[]> {
  const text = await cachedText(
    `pokeapi/${POKEAPI_COMMIT}/${table}.csv`,
    `https://raw.githubusercontent.com/PokeAPI/pokeapi/${POKEAPI_COMMIT}/data/v2/csv/${table}.csv`,
  );
  return parseCsv(text);
}

export async function loadPokeApi(): Promise<PokeApiData> {
  const entries = [];
  for (const table of tables) {
    entries.push([table, await loadTable(table)] as const);
  }
  return Object.fromEntries(entries) as PokeApiData;
}
