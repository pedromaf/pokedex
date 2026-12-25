export const HISTORY_LIMIT = 10;

export type Position = { boxId: string; slot: number } | null;

export type Positioned = { id: string; boxId: string | null; slot: number | null };

export type PositionChange = { id: string; from: Position; to: Position };

export type OrderChange = { id: string; from: number; to: number };

export function pushBounded<T>(stack: readonly T[], entry: T, limit = HISTORY_LIMIT): T[] {
  return [...stack, entry].slice(-limit);
}

function positionOf(entry: Positioned): Position {
  return entry.boxId === null || entry.slot === null ? null : { boxId: entry.boxId, slot: entry.slot };
}

function samePosition(a: Position, b: Position): boolean {
  return a === null || b === null ? a === b : a.boxId === b.boxId && a.slot === b.slot;
}

export function positionChanges(
  before: readonly Positioned[],
  after: readonly Positioned[],
): PositionChange[] {
  const previous = new Map(before.map((entry) => [entry.id, positionOf(entry)]));
  return after.flatMap((entry) => {
    if (!previous.has(entry.id)) return [];
    const from = previous.get(entry.id) ?? null;
    const to = positionOf(entry);
    return samePosition(from, to) ? [] : [{ id: entry.id, from, to }];
  });
}

export function positionsAt(
  current: readonly Positioned[],
  expected: readonly { id: string; at: Position }[],
) {
  const byId = new Map(current.map((entry) => [entry.id, entry]));
  return expected.every(({ id, at }) => {
    const entry = byId.get(id);
    return entry !== undefined && samePosition(positionOf(entry), at);
  });
}

export function slotsFree(
  current: readonly Positioned[],
  slots: readonly Position[],
  ignore: ReadonlySet<string>,
) {
  return slots.every(
    (slot) =>
      slot === null ||
      !current.some((entry) => !ignore.has(entry.id) && samePosition(positionOf(entry), slot)),
  );
}

export function orderChanges(before: readonly string[], after: readonly string[]): OrderChange[] {
  const previous = new Map(before.map((id, index) => [id, index]));
  return after.flatMap((id, to) => {
    const from = previous.get(id);
    return from === undefined || from === to ? [] : [{ id, from, to }];
  });
}

export function revertOrder(current: readonly string[], changes: readonly OrderChange[]): string[] | null {
  if (!changes.every((change) => current[change.to] === change.id)) return null;
  const next = [...current];
  for (const change of changes) next[change.from] = change.id;
  return new Set(next).size === next.length ? next : null;
}

export function replayOrder(current: readonly string[], changes: readonly OrderChange[]): string[] | null {
  return revertOrder(
    current,
    changes.map((change) => ({ id: change.id, from: change.to, to: change.from })),
  );
}
