import { type DraftPlacement } from './sandbox';

export type SortStrategy = 'national' | 'livingDex' | 'originGame' | 'originDex' | 'shinyApart';

export const SORT_STRATEGIES: readonly SortStrategy[] = [
  'national',
  'livingDex',
  'originGame',
  'originDex',
  'shinyApart',
];

export type SortablePokemon = {
  id: string;
  formId: number;
  isShiny: boolean;
  originGameId: number | null;
  originPokedexId: number | null;
  originDexNational?: boolean;
  countsForLivingDex: boolean;
};

export type OriginSortKey = { group: number; dex: number; number: number | null };

export type SortContext = {
  speciesOf: (formId: number) => number;
  formOrder: (formId: number) => number;
  gameOrder: (gameId: number) => number;
  livingTargets: readonly number[];
  originDex: (pokemon: SortablePokemon) => OriginSortKey | null;
};

function compareNational(context: SortContext) {
  return (a: SortablePokemon, b: SortablePokemon) =>
    context.speciesOf(a.formId) - context.speciesOf(b.formId) ||
    context.formOrder(a.formId) - context.formOrder(b.formId) ||
    Number(a.isShiny) - Number(b.isShiny) ||
    a.id.localeCompare(b.id);
}

function groupBy<T, K>(items: readonly T[], key: (item: T) => K, order: (a: K, b: K) => number): T[][] {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const value = key(item);
    const group = groups.get(value);
    if (group) group.push(item);
    else groups.set(value, [item]);
  }
  return [...groups.entries()].sort(([a], [b]) => order(a, b)).map(([, group]) => group);
}

function originDexGroups(sorted: readonly SortablePokemon[], context: SortContext): SortablePokemon[][] {
  const groups = new Map<
    string,
    { key: OriginSortKey | null; members: { entry: SortablePokemon; number: number }[] }
  >();
  for (const entry of sorted) {
    const key = context.originDex(entry);
    const id = key ? `${key.group}:${key.dex}` : 'none';
    const group = groups.get(id) ?? { key, members: [] };
    group.members.push({ entry, number: key?.number ?? Number.MAX_SAFE_INTEGER });
    groups.set(id, group);
  }
  const rank = (key: OriginSortKey | null) => (key ? [key.group, key.dex] : [Number.MAX_SAFE_INTEGER, 0]);
  return [...groups.values()]
    .sort((a, b) => {
      const [groupA, dexA] = rank(a.key);
      const [groupB, dexB] = rank(b.key);
      return groupA - groupB || dexA - dexB;
    })
    .map((group) => [...group.members].sort((a, b) => a.number - b.number).map(({ entry }) => entry));
}

type Slotted = { pokemon: SortablePokemon; index: number };

function pack(groups: readonly (readonly SortablePokemon[])[], slotsPerBox: number, start = 0): Slotted[] {
  const placed: Slotted[] = [];
  let cursor = start;
  for (const group of groups) {
    if (group.length === 0) continue;
    if (cursor % slotsPerBox !== 0 && placed.length > 0) cursor += slotsPerBox - (cursor % slotsPerBox);
    for (const pokemon of group) placed.push({ pokemon, index: cursor++ });
  }
  return placed;
}

function livingDexSlots(
  pokemon: readonly SortablePokemon[],
  context: SortContext,
  slotsPerBox: number,
): Slotted[] {
  const targetIndex = new Map(context.livingTargets.map((formId, index) => [formId, index]));
  const reserved: Slotted[] = [];
  const rest: SortablePokemon[] = [];
  const filled = new Set<number>();
  for (const entry of pokemon) {
    const index = targetIndex.get(entry.formId);
    if (index !== undefined && !entry.isShiny && entry.countsForLivingDex && !filled.has(index)) {
      filled.add(index);
      reserved.push({ pokemon: entry, index });
    } else {
      rest.push(entry);
    }
  }
  const restStart = Math.ceil(context.livingTargets.length / slotsPerBox) * slotsPerBox;
  return [...reserved, ...pack([rest], slotsPerBox, restStart)];
}

export function autoSort(
  pokemon: readonly SortablePokemon[],
  boxIds: readonly string[],
  slotsPerBox: number,
  strategy: SortStrategy,
  context: SortContext,
): DraftPlacement[] | null {
  const sorted = [...pokemon].sort(compareNational(context));
  let slotted: Slotted[];
  if (strategy === 'livingDex') {
    slotted = livingDexSlots(sorted, context, slotsPerBox);
  } else if (strategy === 'originGame') {
    const order = (game: number | null) =>
      game === null ? Number.MAX_SAFE_INTEGER : context.gameOrder(game);
    slotted = pack(
      groupBy(
        sorted,
        (entry) => entry.originGameId,
        (a, b) => order(a) - order(b),
      ),
      slotsPerBox,
    );
  } else if (strategy === 'originDex') {
    slotted = pack(originDexGroups(sorted, context), slotsPerBox);
  } else if (strategy === 'shinyApart') {
    slotted = pack(
      [sorted.filter((entry) => !entry.isShiny), sorted.filter((entry) => entry.isShiny)],
      slotsPerBox,
    );
  } else {
    slotted = pack([sorted], slotsPerBox);
  }

  const capacity = boxIds.length * slotsPerBox;
  if (slotted.some((entry) => entry.index >= capacity)) return null;
  return slotted.map(({ pokemon: entry, index }) => ({
    id: entry.id,
    box: boxIds[Math.floor(index / slotsPerBox)],
    slot: index % slotsPerBox,
  }));
}
