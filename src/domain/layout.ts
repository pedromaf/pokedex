export type SlotRef = {
  boxId: string;
  slot: number;
};

export type Placed = {
  id: string;
  boxId: string | null;
  slot: number | null;
};

export function findAt<T extends Placed>(pokemon: readonly T[], target: SlotRef): T | undefined {
  return pokemon.find((entry) => entry.boxId === target.boxId && entry.slot === target.slot);
}

export function applyMove<T extends Placed>(pokemon: readonly T[], pokemonId: string, target: SlotRef | null): T[] {
  const moving = pokemon.find((entry) => entry.id === pokemonId);
  if (!moving) return [...pokemon];
  if (target === null) {
    return pokemon.map((entry) => (entry.id === pokemonId ? { ...entry, boxId: null, slot: null } : entry));
  }
  if (moving.boxId === target.boxId && moving.slot === target.slot) return [...pokemon];

  const occupant = findAt(pokemon, target);
  if (occupant && moving.boxId === null) return [...pokemon];

  return pokemon.map((entry) => {
    if (entry.id === pokemonId) return { ...entry, boxId: target.boxId, slot: target.slot };
    if (occupant && entry.id === occupant.id) return { ...entry, boxId: moving.boxId, slot: moving.slot };
    return entry;
  });
}

export function boxSlots<T extends Placed>(pokemon: readonly T[], boxId: string, slotsPerBox: number): (T | null)[] {
  const slots: (T | null)[] = Array.from({ length: slotsPerBox }, () => null);
  for (const entry of pokemon) {
    if (entry.boxId === boxId && entry.slot !== null && entry.slot < slotsPerBox) slots[entry.slot] = entry;
  }
  return slots;
}

export function boxFill(pokemon: readonly Placed[]): Map<string, number> {
  const fill = new Map<string, number>();
  for (const entry of pokemon) {
    if (entry.boxId !== null) fill.set(entry.boxId, (fill.get(entry.boxId) ?? 0) + 1);
  }
  return fill;
}

export function firstFreeSlotInBox<T extends Placed>(
  pokemon: readonly T[],
  boxId: string,
  slotsPerBox: number,
  ignoreId?: string,
): number | null {
  const taken = new Set(
    pokemon.filter((entry) => entry.boxId === boxId && entry.id !== ignoreId).map((entry) => entry.slot),
  );
  for (let slot = 0; slot < slotsPerBox; slot += 1) if (!taken.has(slot)) return slot;
  return null;
}
