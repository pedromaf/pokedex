import { type Placed } from './layout';

export type DraftPlacement = {
  id: string;
  box: string;
  slot: number;
};

export type DraftDiff = {
  moved: number;
  boxesMoved: number;
  changedSlots: ReadonlySet<string>;
};

export function slotKey(boxId: string, slot: number): string {
  return `${boxId}:${slot}`;
}

export function orderBoxes<B extends { id: string }>(boxes: readonly B[], order: readonly string[]): B[] {
  const remaining = new Map(boxes.map((box) => [box.id, box]));
  const ordered = order.flatMap((id) => {
    const box = remaining.get(id);
    if (!box) return [];
    remaining.delete(id);
    return [box];
  });
  return [...ordered, ...remaining.values()];
}

export function draftLayout<T extends Placed>(
  pokemon: readonly T[],
  boxIds: readonly string[],
  slotsPerBox: number,
  placements: readonly DraftPlacement[],
): T[] {
  const boxIndex = new Map(boxIds.map((id, index) => [id, index]));
  const planned = new Map(
    placements
      .filter(
        (placement) => boxIndex.has(placement.box) && placement.slot >= 0 && placement.slot < slotsPerBox,
      )
      .map((placement) => [placement.id, placement]),
  );
  const inStorage = (entry: T) => entry.boxId !== null && entry.slot !== null && boxIndex.has(entry.boxId);

  const taken = new Set<string>();
  const placed = pokemon.map((entry) => {
    const plan = inStorage(entry) ? planned.get(entry.id) : undefined;
    if (!plan) return entry;
    taken.add(slotKey(plan.box, plan.slot));
    return { ...entry, boxId: plan.box, slot: plan.slot };
  });

  const displaced: number[] = [];
  placed.forEach((entry, index) => {
    if (!inStorage(entry) || planned.has(entry.id) || entry.boxId === null || entry.slot === null) return;
    const key = slotKey(entry.boxId, entry.slot);
    if (taken.has(key)) displaced.push(index);
    else taken.add(key);
  });

  const free = freeSlots(boxIds, slotsPerBox, taken);
  return placed.map((entry, index) => {
    if (!displaced.includes(index)) return entry;
    const next = free.next();
    return next.done
      ? { ...entry, boxId: null, slot: null }
      : { ...entry, boxId: next.value.box, slot: next.value.slot };
  });
}

function* freeSlots(boxIds: readonly string[], slotsPerBox: number, taken: ReadonlySet<string>) {
  for (const box of boxIds) {
    for (let slot = 0; slot < slotsPerBox; slot += 1) {
      if (!taken.has(slotKey(box, slot))) yield { box, slot };
    }
  }
}

export function placementsOf<T extends Placed>(
  pokemon: readonly T[],
  boxIds: readonly string[],
): DraftPlacement[] {
  const inStorage = new Set(boxIds);
  return pokemon.flatMap((entry) =>
    entry.boxId !== null && entry.slot !== null && inStorage.has(entry.boxId)
      ? [{ id: entry.id, box: entry.boxId, slot: entry.slot }]
      : [],
  );
}

export function diffDraft<T extends Placed>(
  real: readonly T[],
  draft: readonly T[],
  realOrder: readonly string[],
  draftOrder: readonly string[],
): DraftDiff {
  const inStorage = new Set(realOrder);
  const occupants = (list: readonly T[]) =>
    new Map(
      list.flatMap((entry) =>
        entry.boxId !== null && entry.slot !== null && inStorage.has(entry.boxId)
          ? [[slotKey(entry.boxId, entry.slot), entry.id] as const]
          : [],
      ),
    );
  const before = occupants(real);
  const after = occupants(draft);
  const changedSlots = new Set<string>();
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    if (before.get(key) !== after.get(key)) changedSlots.add(key);
  }

  const realById = new Map(real.map((entry) => [entry.id, entry]));
  const moved = draft.filter((entry) => {
    const original = realById.get(entry.id);
    return original !== undefined && (original.boxId !== entry.boxId || original.slot !== entry.slot);
  }).length;

  const boxesMoved = draftOrder.filter((id, index) => realOrder[index] !== id).length;
  return { moved, boxesMoved, changedSlots };
}
