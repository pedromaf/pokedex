import { type CatalogGroup } from './catalog';
import { type Count } from './dex';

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

export type HomeSpecimen = {
  formId: number;
  originGameId: number | null;
  boxId: string | null;
};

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
  byGroup: ReadonlyMap<number, ReadonlyMap<number, RegisteredSpecies>>;
};

const NONE: ReadonlyMap<number, RegisteredSpecies> = new Map();

function count(registered: Map<number, RegisteredSpecies>, speciesId: number) {
  const current = registered.get(speciesId);
  if (current) current.copies += 1;
  else registered.set(speciesId, { copies: 1 });
}

export function homeRegistry(
  pokemon: Iterable<HomeSpecimen>,
  homeBoxIds: ReadonlySet<string>,
  speciesOf: (formId: number) => number | undefined,
  groupOfGame: (gameId: number) => number | undefined,
): HomeRegistry {
  const national = new Map<number, RegisteredSpecies>();
  const byGroup = new Map<number, Map<number, RegisteredSpecies>>();
  for (const entry of pokemon) {
    if (entry.boxId === null || !homeBoxIds.has(entry.boxId)) continue;
    const speciesId = speciesOf(entry.formId);
    if (speciesId === undefined) continue;
    count(national, speciesId);
    const groupId = entry.originGameId === null ? undefined : groupOfGame(entry.originGameId);
    if (groupId === undefined) continue;
    const group = byGroup.get(groupId) ?? new Map<number, RegisteredSpecies>();
    byGroup.set(groupId, group);
    count(group, speciesId);
  }
  return { national, byGroup };
}

export function withRegistrations(
  stored: HomeRegistry,
  registrations: Iterable<{ formId: number; originGameId: number | null }>,
  speciesOf: (formId: number) => number | undefined,
  groupOfGame: (gameId: number) => number | undefined,
): HomeRegistry {
  const national = new Map(stored.national);
  const byGroup = new Map([...stored.byGroup].map(([id, group]) => [id, new Map(group)]));
  for (const row of registrations) {
    const speciesId = speciesOf(row.formId);
    if (speciesId === undefined) continue;
    if (!national.has(speciesId)) national.set(speciesId, { copies: 0 });
    const groupId = row.originGameId === null ? undefined : groupOfGame(row.originGameId);
    if (groupId === undefined) continue;
    const group = byGroup.get(groupId) ?? new Map<number, RegisteredSpecies>();
    byGroup.set(groupId, group);
    if (!group.has(speciesId)) group.set(speciesId, { copies: 0 });
  }
  return { national, byGroup };
}

export function speciesRegistrationIds(
  registrations: Iterable<{ id: string; formId: number; originGameId: number | null }>,
  speciesId: number,
  speciesOf: (formId: number) => number | undefined,
  groupOfGame: (gameId: number) => number | undefined,
  versionGroupId: number | null,
): string[] {
  const ids: string[] = [];
  for (const row of registrations) {
    if (speciesOf(row.formId) !== speciesId) continue;
    if (
      versionGroupId !== null &&
      (row.originGameId === null || groupOfGame(row.originGameId) !== versionGroupId)
    )
      continue;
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
  versionGroupId: number | null,
): ReadonlyMap<number, RegisteredSpecies> {
  if (versionGroupId === null) return registry.national;
  return registry.byGroup.get(versionGroupId) ?? NONE;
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
