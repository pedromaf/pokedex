import { type CatalogGroup } from './catalog';
import { type Count } from './dex';
import { byDexOrder, type DexNumbers, originDexOptions, type OriginPokedex } from './origin';

export const NATIONAL_DEX = 'national';

export type HomeDexId = typeof NATIONAL_DEX | number;

export type HomeDexFilter = 'all' | 'missing' | 'registered';

export const SHARED_DEX_GROUPS: readonly (readonly string[])[] = [
  ['red-blue', 'yellow', 'red-green-japan', 'blue-japan'],
];

export type HomeDexEntry = {
  speciesId: number;
  entryNumber: number;
};

export type HomeOrigin = {
  originGameId: number | null;
  originPokedexId: number | null;
  originDexNational: boolean;
};

export type HomeSpecimen = HomeOrigin & {
  formId: number;
  boxId: string | null;
};

export type DexOf = (origin: HomeOrigin, speciesId: number) => number | undefined;

export type RegisteredSpecies = {
  copies: number;
};

export type Registry = Pick<ReadonlyMap<number, unknown>, 'has'>;

export function parseHomeDexId(value: string | undefined): HomeDexId | null {
  if (value === NATIONAL_DEX) return NATIONAL_DEX;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export type HomeRegistry = {
  national: ReadonlyMap<number, RegisteredSpecies>;
  byDex: ReadonlyMap<number, ReadonlyMap<number, RegisteredSpecies>>;
};

const NONE: ReadonlyMap<number, RegisteredSpecies> = new Map();

function count(registered: Map<number, RegisteredSpecies>, speciesId: number) {
  const current = registered.get(speciesId);
  if (current) current.copies += 1;
  else registered.set(speciesId, { copies: 1 });
}

export function homeDexResolver(
  games: Iterable<{ id: number; versionGroupId: number; versionGroupSlug: string }>,
  pokedexes: readonly OriginPokedex[],
  numbers: DexNumbers,
): DexOf {
  const gameList = [...games];
  const shared = sharedGroupIds(gameList);
  const canonical = (groupId: number) => shared.get(groupId) ?? groupId;
  const groupOfGame = new Map(gameList.map((game) => [game.id, canonical(game.versionGroupId)]));
  const dexById = new Map(pokedexes.map((dex) => [dex.id, dex]));
  const primary = new Map<number, number>();
  const national = new Map<number, number>();
  for (const dex of [...pokedexes].sort(byDexOrder)) {
    if (!primary.has(dex.versionGroupId)) primary.set(dex.versionGroupId, dex.id);
    if (dex.isNational) national.set(dex.versionGroupId, dex.id);
  }
  return (origin, speciesId) => {
    if (origin.originPokedexId !== null) {
      const dex = dexById.get(origin.originPokedexId);
      if (!dex) return undefined;
      const group = canonical(dex.versionGroupId);
      return group === dex.versionGroupId ? dex.id : primary.get(group);
    }
    if (origin.originGameId === null) return undefined;
    const group = groupOfGame.get(origin.originGameId);
    if (group === undefined) return undefined;
    if (origin.originDexNational) return national.get(group);
    return originDexOptions(pokedexes, numbers, group, speciesId)[0]?.id;
  };
}

function registerIn(
  byDex: Map<number, Map<number, RegisteredSpecies>>,
  dexId: number,
): Map<number, RegisteredSpecies> {
  const dex = byDex.get(dexId) ?? new Map<number, RegisteredSpecies>();
  byDex.set(dexId, dex);
  return dex;
}

export function homeRegistry(
  pokemon: Iterable<HomeSpecimen>,
  homeBoxIds: ReadonlySet<string>,
  speciesOf: (formId: number) => number | undefined,
  dexOf: DexOf,
): HomeRegistry {
  const national = new Map<number, RegisteredSpecies>();
  const byDex = new Map<number, Map<number, RegisteredSpecies>>();
  for (const entry of pokemon) {
    if (entry.boxId === null || !homeBoxIds.has(entry.boxId)) continue;
    const speciesId = speciesOf(entry.formId);
    if (speciesId === undefined) continue;
    count(national, speciesId);
    const dexId = dexOf(entry, speciesId);
    if (dexId !== undefined) count(registerIn(byDex, dexId), speciesId);
  }
  return { national, byDex };
}

export function withRegistrations(
  stored: HomeRegistry,
  registrations: Iterable<HomeOrigin & { formId: number }>,
  speciesOf: (formId: number) => number | undefined,
  dexOf: DexOf,
): HomeRegistry {
  const national = new Map(stored.national);
  const byDex = new Map([...stored.byDex].map(([id, dex]) => [id, new Map(dex)]));
  for (const row of registrations) {
    const speciesId = speciesOf(row.formId);
    if (speciesId === undefined) continue;
    if (!national.has(speciesId)) national.set(speciesId, { copies: 0 });
    const dexId = dexOf(row, speciesId);
    if (dexId === undefined) continue;
    const dex = registerIn(byDex, dexId);
    if (!dex.has(speciesId)) dex.set(speciesId, { copies: 0 });
  }
  return { national, byDex };
}

export function speciesRegistrationIds(
  registrations: Iterable<HomeOrigin & { id: string; formId: number }>,
  speciesId: number,
  speciesOf: (formId: number) => number | undefined,
  dexOf: DexOf,
  dexId: number | null,
): string[] {
  const ids: string[] = [];
  for (const row of registrations) {
    if (speciesOf(row.formId) !== speciesId) continue;
    if (dexId !== null && dexOf(row, speciesId) !== dexId) continue;
    ids.push(row.id);
  }
  return ids;
}

export function sharedGroupIds(
  games: Iterable<{ versionGroupId: number; versionGroupSlug: string }>,
): ReadonlyMap<number, number> {
  const idOfSlug = new Map<string, number>();
  for (const game of games) idOfSlug.set(game.versionGroupSlug, game.versionGroupId);
  const shared = new Map<number, number>();
  for (const family of SHARED_DEX_GROUPS) {
    const ids = family.flatMap((slug) => idOfSlug.get(slug) ?? []);
    for (const id of ids) shared.set(id, ids[0]);
  }
  return shared;
}

export function mergeSharedGroups(groups: readonly CatalogGroup[]): CatalogGroup[] {
  const familyOf = (group: CatalogGroup) => SHARED_DEX_GROUPS.find((family) => family.includes(group.slug));
  const merged: CatalogGroup[] = [];
  const done = new Set<readonly string[]>();
  for (const group of groups) {
    const family = familyOf(group);
    if (!family) {
      merged.push(group);
      continue;
    }
    if (done.has(family)) continue;
    done.add(family);
    const members = family.flatMap((slug) => groups.filter((candidate) => candidate.slug === slug));
    if (members.length < 2) {
      merged.push(group);
      continue;
    }
    const games = members.flatMap((member) => member.games);
    merged.push({
      ...members[0],
      name: games.map((game) => game.name).join(' / '),
      games,
      pokedexes: members[0].pokedexes,
    });
  }
  return merged;
}

export function registryFor(
  registry: HomeRegistry,
  dexId: number | null,
): ReadonlyMap<number, RegisteredSpecies> {
  if (dexId === null) return registry.national;
  return registry.byDex.get(dexId) ?? NONE;
}

export function nationalEntries(speciesIds: Iterable<number>): HomeDexEntry[] {
  return [...speciesIds].sort((a, b) => a - b).map((speciesId) => ({ speciesId, entryNumber: speciesId }));
}

export function pokedexEntries(numbers: ReadonlyMap<number, number> | undefined): HomeDexEntry[] {
  if (!numbers) return [];
  return [...numbers]
    .map(([speciesId, entryNumber]) => ({ speciesId, entryNumber }))
    .sort((a, b) => a.entryNumber - b.entryNumber || a.speciesId - b.speciesId);
}

export function homeDexProgress(entries: readonly HomeDexEntry[], registered: Registry): Count {
  return {
    done: entries.filter((entry) => registered.has(entry.speciesId)).length,
    total: entries.length,
  };
}

export function filterHomeDexEntries(
  entries: readonly HomeDexEntry[],
  registered: Registry,
  filter: HomeDexFilter,
): HomeDexEntry[] {
  if (filter === 'all') return [...entries];
  const wanted = filter === 'registered';
  return entries.filter((entry) => registered.has(entry.speciesId) === wanted);
}
