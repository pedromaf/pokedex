import { describe, expect, it } from 'vitest';

import { loadReferenceColumns, readReferenceTable } from './reference';
import { createTestContext } from './test-context';

describe('reference database', () => {
  it('reads tables with booleans and arrays restored', async () => {
    const context = await createTestContext();
    const columns = await loadReferenceColumns(context.db);
    const [bulbasaur] = await readReferenceTable<{ id: number; slug: string; is_storable: boolean }>(
      context.db,
      columns,
      'forms',
      ['id', 'slug', 'is_storable'],
      'id = ?',
      [1],
    );
    expect(bulbasaur).toEqual({ id: 1, slug: 'bulbasaur', is_storable: true });
    const [groups] = await readReferenceTable<{ version_group_ids: number[] }>(
      context.db,
      columns,
      'form_game_groups',
      ['version_group_ids'],
      'form_id = ?',
      [1],
    );
    expect(Array.isArray(groups.version_group_ids)).toBe(true);
    expect(groups.version_group_ids.length).toBeGreaterThan(5);
    context.close();
  });

  it('refuses unknown columns', async () => {
    const context = await createTestContext();
    const columns = await loadReferenceColumns(context.db);
    await expect(readReferenceTable(context.db, columns, 'forms', ['nope'])).rejects.toThrow('Unknown');
    context.close();
  });
});
