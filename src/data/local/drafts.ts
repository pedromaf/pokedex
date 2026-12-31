import type { ApplyResult, DraftChange, LayoutDraft } from '../backend/api';
import { toPlacements } from '../backend/parse';
import { type LocalContext } from './context';
import { RuleError, rule } from './errors';
import { parkPokemon, type PokemonRow, readPokemonRows, writePokemon } from './pokemon-rules';
import { type Sql } from './sql';
import { freeSlots, orderBoxes } from './storage';

type DraftRow = {
  id: string;
  storage_id: string;
  name: string;
  base_layout_version: number;
  box_order: string;
  placements: string;
  updated_at: string;
};

const DRAFT_COLUMNS = 'id, storage_id, name, base_layout_version, box_order, placements, updated_at';
const POSITION_COLUMNS = new Set(['box_id', 'slot_index'] as const);

function toDraft(row: DraftRow): LayoutDraft {
  const order: unknown = JSON.parse(row.box_order);
  return {
    id: row.id,
    storageId: row.storage_id,
    name: row.name,
    baseLayoutVersion: row.base_layout_version,
    boxOrder: Array.isArray(order) ? order.filter((id): id is string => typeof id === 'string') : [],
    placements: toPlacements(JSON.parse(row.placements)),
    updatedAt: row.updated_at,
  };
}

export async function listDrafts(context: LocalContext): Promise<LayoutDraft[]> {
  const rows = await context.db.all<DraftRow>(
    `SELECT ${DRAFT_COLUMNS} FROM layout_drafts ORDER BY created_at`,
  );
  return rows.map(toDraft);
}

export function createDraft(context: LocalContext, storageId: string, name: string): Promise<LayoutDraft> {
  return context.db.transaction(async (tx) => {
    const storage = await tx.first<{ layout_version: number }>(
      'SELECT layout_version FROM storages WHERE id = ?',
      [storageId],
    );
    if (!storage) rule(`Storage ${storageId} not found`, null, 'P0002');
    const boxes = await tx.all<{ id: string }>(
      'SELECT id FROM boxes WHERE storage_id = ? ORDER BY position',
      [storageId],
    );
    const placed = await tx.all<{ id: string; box: string; slot: number }>(
      `SELECT p.id, p.box_id AS box, p.slot_index AS slot FROM owned_pokemon p JOIN boxes b ON b.id = p.box_id
       WHERE b.storage_id = ? ORDER BY b.position, p.slot_index`,
      [storageId],
    );
    const id = context.newId();
    const now = context.now();
    await tx.run(
      `INSERT INTO layout_drafts (id, storage_id, name, base_layout_version, box_order, placements, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        storageId,
        name,
        storage.layout_version,
        JSON.stringify(boxes.map((box) => box.id)),
        JSON.stringify(placed),
        now,
        now,
      ],
    );
    const created = await tx.first<DraftRow>(`SELECT ${DRAFT_COLUMNS} FROM layout_drafts WHERE id = ?`, [id]);
    if (!created) rule('Draft was not saved');
    return toDraft(created);
  });
}

export async function updateDraft(context: LocalContext, change: DraftChange): Promise<void> {
  const sets: string[] = [];
  const values: (string | number)[] = [];
  if (change.name !== undefined) {
    sets.push('name = ?');
    values.push(change.name);
  }
  if (change.boxOrder !== undefined) {
    sets.push('box_order = ?');
    values.push(JSON.stringify(change.boxOrder));
  }
  if (change.placements !== undefined) {
    sets.push('placements = ?');
    values.push(JSON.stringify(change.placements));
  }
  sets.push('updated_at = ?');
  values.push(context.now());
  await context.db.run(`UPDATE layout_drafts SET ${sets.join(', ')} WHERE id = ?`, [...values, change.id]);
}

export async function removeDraft(context: LocalContext, id: string): Promise<void> {
  await context.db.run('DELETE FROM layout_drafts WHERE id = ?', [id]);
}

async function placeDraft(
  tx: Sql,
  context: LocalContext,
  storageId: string,
  draft: LayoutDraft,
): Promise<void> {
  const inStorage = await tx.all<{ id: string; box_id: string; slot_index: number }>(
    `SELECT p.id, p.box_id, p.slot_index FROM owned_pokemon p JOIN boxes b ON b.id = p.box_id
     WHERE b.storage_id = ? ORDER BY b.position, p.slot_index, p.created_at`,
    [storageId],
  );
  const current = new Map(inStorage.map((row) => [row.id, row]));
  const planned = draft.placements.filter((placement) => {
    const now = current.get(placement.id);
    return now !== undefined && (now.box_id !== placement.box || now.slot_index !== placement.slot);
  });
  const listed = new Set(draft.placements.map((placement) => placement.id));
  const targets = new Set(planned.map((placement) => `${placement.box}:${placement.slot}`));
  const displaced = inStorage.filter(
    (row) => !listed.has(row.id) && targets.has(`${row.box_id}:${row.slot_index}`),
  );

  const moving = [...planned.map((placement) => placement.id), ...displaced.map((row) => row.id)];
  const originals = new Map<string, PokemonRow>(
    (await readPokemonRows(tx, moving)).map((row) => [row.id, row]),
  );
  await parkPokemon(tx, moving);
  try {
    for (const placement of planned) {
      const old = originals.get(placement.id);
      if (!old) continue;
      await writePokemon(
        tx,
        context,
        old,
        { ...old, box_id: placement.box, slot_index: placement.slot },
        POSITION_COLUMNS,
      );
    }
  } catch (error) {
    if (error instanceof RuleError && error.hint === 'slot_occupied') {
      rule('Draft puts two Pokémon in one slot', 'draft_invalid');
    }
    throw error;
  }
  for (const row of displaced) {
    const old = originals.get(row.id);
    if (!old) continue;
    const free = (await freeSlots(tx, storageId))[0] ?? null;
    await writePokemon(
      tx,
      context,
      old,
      { ...old, box_id: free?.boxId ?? null, slot_index: free?.slot ?? null },
      POSITION_COLUMNS,
    );
  }
}

export function applyDraft(context: LocalContext, id: string, force: boolean): Promise<ApplyResult> {
  return context.db.transaction(async (tx) => {
    const row = await tx.first<DraftRow>(`SELECT ${DRAFT_COLUMNS} FROM layout_drafts WHERE id = ?`, [id]);
    if (!row) rule(`Draft ${id} not found`, null, 'P0002');
    const draft = toDraft(row);
    const storage = await tx.first<{ layout_version: number; slots_per_box: number }>(
      'SELECT layout_version, slots_per_box FROM storages WHERE id = ?',
      [draft.storageId],
    );
    if (!storage) rule(`Storage ${draft.storageId} not found`, null, 'P0002');
    if (storage.layout_version !== draft.baseLayoutVersion && !force) return 'conflict';

    const boxes = await tx.all<{ id: string }>('SELECT id FROM boxes WHERE storage_id = ?', [
      draft.storageId,
    ]);
    const own = new Set(boxes.map((box) => box.id));
    if (
      draft.placements.some(
        (placement) =>
          !own.has(placement.box) || placement.slot < 0 || placement.slot >= storage.slots_per_box,
      )
    ) {
      rule('Draft places Pokémon outside its storage', 'draft_invalid', '22023');
    }
    await orderBoxes(tx, draft.storageId, draft.boxOrder);
    await placeDraft(tx, context, draft.storageId, draft);
    await tx.run('DELETE FROM layout_drafts WHERE id = ?', [id]);
    return 'applied';
  });
}
