import { type LocalContext } from './context';
import { RuleError } from './errors';
import { createSave } from './saves';
import { createPokemon, listPokemon, listStorages, movePokemon } from './storage';
import { createTestContext } from './test-context';

export async function lookup(context: LocalContext, table: string, slug: string): Promise<number> {
  const row = await context.db.first<{ id: number }>(`SELECT id FROM ref.${table} WHERE slug = ?`, [slug]);
  if (!row) throw new Error(`no ${table} ${slug}`);
  return row.id;
}

export async function outcome(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    if (error instanceof RuleError) return error.hint ?? error.code;
    throw error;
  }
  return 'ok';
}

export type Fixture = {
  context: LocalContext;
  box: (place: string, position?: number) => Promise<string>;
  saveOf: (slug: string) => Promise<string>;
  add: (
    formId: number,
    place: string | null,
    slot?: number,
    extra?: Record<string, unknown>,
  ) => Promise<string>;
  put: (id: string, place: string, slot: number) => Promise<void>;
  pokemon: (id: string) => Promise<Awaited<ReturnType<typeof listPokemon>>[number]>;
  version: (kind: string) => Promise<number>;
};

export async function fixture(): Promise<Fixture> {
  const context = await createTestContext();
  const saves = new Map<string, string>();
  const saveOf = async (slug: string) => {
    const existing = saves.get(slug);
    if (existing) return existing;
    const id = await createSave(context, {
      gameId: await lookup(context, 'games', slug),
      trainerName: 'Ash',
      trainerId: '1',
    });
    saves.set(slug, id);
    return id;
  };
  const box = async (place: string, position = 0) => {
    const [kind, slug] = place.split(':');
    const storage = slug
      ? await context.db.first<{ id: string }>('SELECT id FROM storages WHERE save_id = ?', [
          await saveOf(slug),
        ])
      : await context.db.first<{ id: string }>('SELECT id FROM storages WHERE kind = ? AND save_id IS NULL', [
          kind,
        ]);
    const row = await context.db.first<{ id: string }>(
      'SELECT id FROM boxes WHERE storage_id = ? AND position = ?',
      [storage?.id ?? '', position],
    );
    if (!row) throw new Error(`no box ${place}`);
    return row.id;
  };
  const add = async (formId: number, place: string | null, slot = 0, extra: Record<string, unknown> = {}) => {
    const created = await createPokemon(context, {
      formId,
      ...extra,
      target: place ? { boxId: await box(place), slot } : null,
    });
    return created.id;
  };
  const put = async (id: string, place: string, slot: number) =>
    movePokemon(context, id, { boxId: await box(place), slot });
  const pokemon = async (id: string) => {
    const found = (await listPokemon(context)).find((entry) => entry.id === id);
    if (!found) throw new Error(`no pokemon ${id}`);
    return found;
  };
  const version = async (kind: string) =>
    (await listStorages(context)).find((storage) => storage.kind === kind)?.layoutVersion ?? -1;
  return { context, box, saveOf, add, put, pokemon, version };
}
