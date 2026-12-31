import { localContext } from '../local/open-native';
import { loadReferenceColumns, readReferenceTable, type ReferenceColumns } from '../local/reference';
import { type ReferenceTable, type RowQuery } from './reference-table';

let columns: Promise<ReferenceColumns> | null = null;

export async function selectReferenceRows<T>(
  table: ReferenceTable,
  select: readonly string[],
  query: RowQuery = {},
): Promise<T[]> {
  const context = await localContext();
  columns ??= loadReferenceColumns(context.db);
  return readReferenceTable<T>(context.db, await columns, table, select, query);
}
