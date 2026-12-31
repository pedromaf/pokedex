import { type Sql } from './sql';

type ColumnKind = 'int' | 'real' | 'bool' | 'json' | 'text';

export type ReferenceColumns = ReadonlyMap<string, ReadonlyMap<string, ColumnKind>>;

export async function loadReferenceColumns(sql: Sql): Promise<ReferenceColumns> {
  const rows = await sql.all<{ table_name: string; column_name: string; kind: ColumnKind }>(
    'SELECT table_name, column_name, kind FROM ref.ref_columns',
  );
  const tables = new Map<string, Map<string, ColumnKind>>();
  for (const row of rows) {
    const columns = tables.get(row.table_name) ?? new Map<string, ColumnKind>();
    columns.set(row.column_name, row.kind);
    tables.set(row.table_name, columns);
  }
  return tables;
}

export function coerceRow<T>(row: Record<string, unknown>, kinds: ReadonlyMap<string, ColumnKind>): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const kind = kinds.get(key);
    if (value === null || value === undefined) result[key] = null;
    else if (kind === 'bool') result[key] = value === 1 || value === true;
    else if (kind === 'json') result[key] = JSON.parse(String(value));
    else result[key] = value;
  }
  return result as T;
}

export async function readReferenceTable<T>(
  sql: Sql,
  columns: ReferenceColumns,
  table: string,
  select: readonly string[],
  where = '',
  params: readonly (string | number)[] = [],
): Promise<T[]> {
  const kinds = columns.get(table);
  if (!kinds) throw new Error(`Unknown reference table ${table}`);
  for (const column of select) {
    if (!kinds.has(column)) throw new Error(`Unknown reference column ${table}.${column}`);
  }
  const rows = await sql.all<Record<string, unknown>>(
    `SELECT ${select.map((column) => `"${column}"`).join(', ')} FROM ref.${table}${where ? ` WHERE ${where}` : ''}`,
    params,
  );
  return rows.map((row) => coerceRow<T>(row, kinds));
}
