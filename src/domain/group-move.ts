export type GroupMember = {
  id: string;
  slot: number;
};

export type GroupPlacement = {
  id: string;
  slot: number;
};

export type GroupPlan =
  | { kind: 'exact'; placements: GroupPlacement[] }
  | { kind: 'freeSlots'; placements: GroupPlacement[] }
  | { kind: 'noRoom' };

export type GroupMoveInput = {
  members: readonly GroupMember[];
  anchorId: string;
  target: number;
  columns: number;
  rows: number;
  occupied: ReadonlyMap<number, string>;
};

function movingIds(members: readonly GroupMember[]): Set<string> {
  return new Set(members.map((member) => member.id));
}

export function exactPlacements(input: GroupMoveInput): GroupPlacement[] | null {
  const { members, anchorId, target, columns, rows, occupied } = input;
  const anchor = members.find((member) => member.id === anchorId);
  if (!anchor) return null;
  const moving = movingIds(members);
  const rowShift = Math.floor(target / columns) - Math.floor(anchor.slot / columns);
  const columnShift = (target % columns) - (anchor.slot % columns);

  const placements: GroupPlacement[] = [];
  for (const member of members) {
    const row = Math.floor(member.slot / columns) + rowShift;
    const column = (member.slot % columns) + columnShift;
    if (row < 0 || row >= rows || column < 0 || column >= columns) return null;
    const slot = row * columns + column;
    const occupant = occupied.get(slot);
    if (occupant !== undefined && !moving.has(occupant)) return null;
    placements.push({ id: member.id, slot });
  }
  return placements;
}

export function freeSlotPlacements(
  members: readonly GroupMember[],
  slotsPerBox: number,
  occupied: ReadonlyMap<number, string>,
): GroupPlacement[] | null {
  const moving = movingIds(members);
  const free: number[] = [];
  for (let slot = 0; slot < slotsPerBox; slot += 1) {
    const occupant = occupied.get(slot);
    if (occupant === undefined || moving.has(occupant)) free.push(slot);
  }
  if (free.length < members.length) return null;
  return members.map((member, index) => ({ id: member.id, slot: free[index] }));
}

export function planGroupMove(input: GroupMoveInput): GroupPlan {
  const exact = exactPlacements(input);
  if (exact) return { kind: 'exact', placements: exact };
  const fallback = freeSlotPlacements(input.members, input.columns * input.rows, input.occupied);
  return fallback ? { kind: 'freeSlots', placements: fallback } : { kind: 'noRoom' };
}

export function slotsInRectangle(from: number, to: number, columns: number): number[] {
  const top = Math.min(Math.floor(from / columns), Math.floor(to / columns));
  const bottom = Math.max(Math.floor(from / columns), Math.floor(to / columns));
  const left = Math.min(from % columns, to % columns);
  const right = Math.max(from % columns, to % columns);
  const slots: number[] = [];
  for (let row = top; row <= bottom; row += 1) {
    for (let column = left; column <= right; column += 1) slots.push(row * columns + column);
  }
  return slots;
}

export function applyGroupPlacements<T extends { id: string; boxId: string | null; slot: number | null }>(
  pokemon: readonly T[],
  boxId: string,
  placements: readonly GroupPlacement[],
): T[] {
  const slots = new Map(placements.map((placement) => [placement.id, placement.slot]));
  return pokemon.map((entry) => {
    const slot = slots.get(entry.id);
    return slot === undefined ? entry : { ...entry, boxId, slot };
  });
}

export function occupiedInBox<T extends { id: string; boxId: string | null; slot: number | null }>(
  pokemon: readonly T[],
  boxId: string,
): Map<number, string> {
  const occupied = new Map<number, string>();
  for (const entry of pokemon) {
    if (entry.boxId === boxId && entry.slot !== null) occupied.set(entry.slot, entry.id);
  }
  return occupied;
}
