import { type Placed } from './layout';

export type SessionSlot = { box: string; slot: number };

export type SessionMove = { id: string; from: SessionSlot; to: SessionSlot };

export type BoxRenames = Readonly<Record<string, string | null>>;

export type BoxPair = { from: string; to: string };

export type SwapResult<T> = { kind: 'ok'; pokemon: T[] } | { kind: 'noRoom' };

export function stagedLayout<T extends Placed>(pokemon: readonly T[], moves: readonly SessionMove[]): T[] {
  if (moves.length === 0) return [...pokemon];
  const byId = new Map(moves.map((move) => [move.id, move]));
  return pokemon.map((entry) => {
    const move = byId.get(entry.id);
    if (!move || entry.boxId !== move.from.box || entry.slot !== move.from.slot) return entry;
    return { ...entry, boxId: move.to.box, slot: move.to.slot };
  });
}

export function sessionMoves<T extends Placed>(
  real: readonly T[],
  staged: readonly T[],
  boxIds: ReadonlySet<string>,
): SessionMove[] {
  const realById = new Map(real.map((entry) => [entry.id, entry]));
  return staged.flatMap((entry) => {
    const original = realById.get(entry.id);
    if (!original || original.boxId === null || original.slot === null) return [];
    if (entry.boxId === null || entry.slot === null) return [];
    if (!boxIds.has(original.boxId) || !boxIds.has(entry.boxId)) return [];
    if (original.boxId === entry.boxId && original.slot === entry.slot) return [];
    return [
      {
        id: entry.id,
        from: { box: original.boxId, slot: original.slot },
        to: { box: entry.boxId, slot: entry.slot },
      },
    ];
  });
}

export function pairBoxes(
  sourceIds: readonly string[],
  targetIds: readonly string[],
  start: number,
): BoxPair[] | null {
  if (sourceIds.length === 0 || start < 0 || start + sourceIds.length > targetIds.length) return null;
  return sourceIds.map((from, index) => ({ from, to: targetIds[start + index] }));
}

export function swapBoxContents<T extends Placed>(
  pokemon: readonly T[],
  pairs: readonly BoxPair[],
  slotsOf: (boxId: string) => number,
): SwapResult<T> {
  const other = new Map<string, string>();
  for (const { from, to } of pairs) {
    other.set(from, to);
    other.set(to, from);
  }
  for (const entry of pokemon) {
    const target = entry.boxId === null ? undefined : other.get(entry.boxId);
    if (target !== undefined && entry.slot !== null && entry.slot >= slotsOf(target))
      return { kind: 'noRoom' };
  }
  return {
    kind: 'ok',
    pokemon: pokemon.map((entry) => {
      const target = entry.boxId === null ? undefined : other.get(entry.boxId);
      return target === undefined ? entry : { ...entry, boxId: target };
    }),
  };
}

export function swapBoxNames(
  pairs: readonly BoxPair[],
  renames: BoxRenames,
  realName: (boxId: string) => string | null,
): Record<string, string | null> {
  const shown = (boxId: string) => (boxId in renames ? renames[boxId] : realName(boxId));
  const next: Record<string, string | null> = { ...renames };
  for (const { from, to } of pairs) {
    next[from] = shown(to);
    next[to] = shown(from);
  }
  for (const boxId of Object.keys(next)) {
    if (next[boxId] === realName(boxId)) delete next[boxId];
  }
  return next;
}

export function applyRenames<B extends { id: string; name: string | null }>(
  boxes: readonly B[],
  renames: BoxRenames,
): B[] {
  return boxes.map((box) => (box.id in renames ? { ...box, name: renames[box.id] } : box));
}

export type SessionSummary = { toSave: number; toStorage: number; withinStorage: number; withinSave: number };

export function summarizeSession(
  moves: readonly SessionMove[],
  saveBoxIds: ReadonlySet<string>,
): SessionSummary {
  const summary: SessionSummary = { toSave: 0, toStorage: 0, withinStorage: 0, withinSave: 0 };
  for (const move of moves) {
    const fromSave = saveBoxIds.has(move.from.box);
    const toSave = saveBoxIds.has(move.to.box);
    if (fromSave && toSave) summary.withinSave += 1;
    else if (toSave) summary.toSave += 1;
    else if (fromSave) summary.toStorage += 1;
    else summary.withinStorage += 1;
  }
  return summary;
}
