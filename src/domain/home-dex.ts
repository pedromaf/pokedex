import { type Count } from './dex';

export const NATIONAL_DEX = 'national';

export type HomeDexId = typeof NATIONAL_DEX | number;

export type HomeDexFilter = 'all' | 'missing' | 'registered';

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
