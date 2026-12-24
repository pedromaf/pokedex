export type SqlValue = string | number | boolean | null;
export type SqlRow = Record<string, SqlValue>;

export function sqlLiteral(value: SqlValue): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`Invalid number in SQL: ${value}`);
    return String(value);
  }
  return `'${value.replaceAll("'", "''")}'`;
}

export function insertStatements(table: string, rows: SqlRow[], batchSize = 500): string {
  if (rows.length === 0) return '';
  const columns = Object.keys(rows[0]);
  const statements: string[] = [];

  for (let start = 0; start < rows.length; start += batchSize) {
    const batch = rows.slice(start, start + batchSize);
    const values = batch.map((row) => {
      const keys = Object.keys(row);
      if (keys.length !== columns.length || keys.some((key, index) => key !== columns[index])) {
        throw new Error(`Row for ${table} has columns ${keys.join(',')} instead of ${columns.join(',')}`);
      }
      return `  (${columns.map((column) => sqlLiteral(row[column])).join(', ')})`;
    });
    statements.push(`insert into ${table} (${columns.join(', ')}) values\n${values.join(',\n')};\n`);
  }

  return statements.join('\n');
}
