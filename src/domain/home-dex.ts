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

export function registeredSpecies(
  pokemon: Iterable<HomeSpecimen>,
  homeBoxIds: ReadonlySet<string>,
  speciesOf: (formId: number) => number | undefined,
): Map<number, RegisteredSpecies> {
  const registered = new Map<number, RegisteredSpecies>();
  for (const entry of pokemon) {
    if (entry.boxId === null || !homeBoxIds.has(entry.boxId)) continue;
    const speciesId = speciesOf(entry.formId);
    if (speciesId === undefined) continue;
    const current = registered.get(speciesId);
    if (current) current.copies += 1;
    else registered.set(speciesId, { copies: 1 });
  }
  return registered;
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
