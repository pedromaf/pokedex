import { fetchAll } from '../fetch-all';
import { supabase } from '../supabase';
import { type ReferenceTable, type RowQuery } from './reference-table';

type Filterable = {
  eq: (column: string, value: number | string) => Filterable;
  order: (column: string) => Filterable;
  range: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>;
};

type LooseClient = { from: (table: string) => { select: (columns: string) => Filterable } };

export async function selectReferenceRows<T>(
  table: ReferenceTable,
  columns: readonly string[],
  query: RowQuery = {},
): Promise<T[]> {
  const client = supabase as unknown as LooseClient;
  return fetchAll<T>((from, to) => {
    let request = client.from(table).select(columns.join(', '));
    for (const [column, value] of Object.entries(query.eq ?? {})) request = request.eq(column, value);
    for (const column of query.order ?? []) request = request.order(column);
    return request.range(from, to) as PromiseLike<{ data: T[] | null; error: unknown }>;
  });
}
