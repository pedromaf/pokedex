import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const root = join(import.meta.dirname, '..', '..');
const output = join(root, 'assets', 'reference', 'ref.db');
const versionFile = join(root, 'src', 'data', 'local', 'reference-version.ts');

const TABLES = [
  'regions',
  'generations',
  'version_groups',
  'games',
  'species',
  'forms',
  'balls',
  'pokedexes',
  'pokedex_entries',
  'pokedex_entry_forms',
  'game_forms',
  'game_balls',
  'mega_dex_entries',
  'form_version_groups',
  'form_game_groups',
];

const INDEXES = [
  'CREATE INDEX pokedex_entries_species ON pokedex_entries (species_id)',
  'CREATE INDEX pokedex_entry_forms_form ON pokedex_entry_forms (form_id)',
  'CREATE INDEX game_forms_form ON game_forms (version_group_id, form_id)',
  'CREATE INDEX forms_species ON forms (species_id)',
];

type Column = { column_name: string; udt_name: string };

function databaseContainer(): string {
  const names = execSync('docker ps --format "{{.Names}}"', { encoding: 'utf8' }).split(/\r?\n/);
  const name = names.find((candidate) => candidate.startsWith('supabase_db'));
  if (!name) throw new Error('The local Supabase database is not running (npx supabase start).');
  return name;
}

function query<T>(container: string, sql: string): T {
  const text = execSync(`docker exec -i ${container} psql -U postgres -At -v ON_ERROR_STOP=1`, {
    encoding: 'utf8',
    input: sql,
    maxBuffer: 256 * 1024 * 1024,
  });
  return JSON.parse(text.trim() || 'null') as T;
}

function sqliteType(udt: string): { type: string; kind: 'int' | 'real' | 'bool' | 'json' | 'text' } {
  if (udt.startsWith('_')) return { type: 'TEXT', kind: 'json' };
  if (udt === 'bool') return { type: 'INTEGER', kind: 'bool' };
  if (udt.startsWith('int')) return { type: 'INTEGER', kind: 'int' };
  if (udt.startsWith('float') || udt === 'numeric') return { type: 'REAL', kind: 'real' };
  return { type: 'TEXT', kind: 'text' };
}

function main() {
  const container = databaseContainer();
  rmSync(output, { force: true });
  mkdirSync(join(root, 'assets', 'reference'), { recursive: true });
  const db = new DatabaseSync(output);
  db.exec(
    'CREATE TABLE ref_columns (table_name TEXT NOT NULL, column_name TEXT NOT NULL, kind TEXT NOT NULL)',
  );
  const hash = createHash('sha256');

  for (const table of TABLES) {
    const columns = query<Column[]>(
      container,
      `select json_agg(c order by c.ordinal_position) from information_schema.columns c
       where c.table_schema = 'public' and c.table_name = '${table}';`,
    );
    const types = columns.map((column) => ({ name: column.column_name, ...sqliteType(column.udt_name) }));
    db.exec(`CREATE TABLE ${table} (${types.map((column) => `"${column.name}" ${column.type}`).join(', ')})`);
    const columnInsert = db.prepare(
      'INSERT INTO ref_columns (table_name, column_name, kind) VALUES (?, ?, ?)',
    );
    for (const column of types) columnInsert.run(table, column.name, column.kind);

    const rows =
      query<Record<string, unknown>[] | null>(
        container,
        `select json_agg(t order by ${types.map((column) => `t."${column.name}"`).join(', ')}) from public.${table} t;`,
      ) ?? [];
    const insert = db.prepare(`INSERT INTO ${table} VALUES (${types.map(() => '?').join(', ')})`);
    db.exec('BEGIN');
    for (const row of rows) {
      const values = types.map((column) => {
        const value = row[column.name];
        if (value === null || value === undefined) return null;
        if (column.kind === 'bool') return value ? 1 : 0;
        if (column.kind === 'json') return JSON.stringify(value);
        return value as string | number;
      });
      insert.run(...values);
    }
    db.exec('COMMIT');
    hash.update(table).update(JSON.stringify(rows));
    console.log(`${table}: ${rows.length}`);
  }

  for (const index of INDEXES) db.exec(index);
  const version = hash.digest('hex').slice(0, 16);
  db.exec('CREATE TABLE ref_meta (key TEXT PRIMARY KEY, value TEXT)');
  db.prepare('INSERT INTO ref_meta (key, value) VALUES (?, ?)').run('version', version);
  db.exec('VACUUM');
  db.close();

  writeFileSync(versionFile, `export const REFERENCE_VERSION = '${version}';\n`);
  console.log(`ref.db written (version ${version})`);
}

main();
