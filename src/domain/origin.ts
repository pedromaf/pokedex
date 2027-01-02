export type OriginPokedex = {
  id: number;
  name: string;
  shortName: string;
  versionGroupId: number;
  isDlc: boolean;
  isNational: boolean;
  sortOrder: number;
};

export type OriginVersionGroup = {
  id: number;
  name: string;
  shortName: string;
};

export type DexNumbers = ReadonlyMap<number, ReadonlyMap<number, number>>;

export type ResolvedOrigin = {
  versionGroup: OriginVersionGroup;
  pokedex: OriginPokedex | null;
  number: number;
  national: boolean;
  badge: string;
};

export const byDexOrder = (a: OriginPokedex, b: OriginPokedex) =>
  Number(a.isDlc) - Number(b.isDlc) || a.sortOrder - b.sortOrder || a.id - b.id;

export function originDexOptions(
  pokedexes: readonly OriginPokedex[],
  numbers: DexNumbers,
  versionGroupId: number,
  speciesId: number,
): OriginPokedex[] {
  return pokedexes
    .filter((dex) => dex.versionGroupId === versionGroupId && numbers.get(dex.id)?.has(speciesId))
    .sort(byDexOrder);
}

export function resolveOrigin(
  origin: { versionGroup: OriginVersionGroup; pokedexId: number | null; national?: boolean },
  speciesId: number,
  pokedexes: readonly OriginPokedex[],
  numbers: DexNumbers,
): ResolvedOrigin {
  const options = originDexOptions(pokedexes, numbers, origin.versionGroup.id, speciesId);
  const chosen = pokedexes.find(
    (dex) => dex.id === origin.pokedexId && numbers.get(dex.id)?.has(speciesId) === true,
  );
  const pokedex = origin.national ? null : (chosen ?? options[0] ?? null);
  const primary = pokedexes
    .filter((dex) => dex.versionGroupId === origin.versionGroup.id)
    .sort(byDexOrder)[0];
  const suffix = pokedex && pokedex.id !== primary?.id ? `·${pokedex.shortName}` : '';
  return {
    versionGroup: origin.versionGroup,
    pokedex,
    number: (pokedex ? numbers.get(pokedex.id)?.get(speciesId) : undefined) ?? speciesId,
    national: pokedex === null,
    badge: `${origin.versionGroup.shortName}${suffix}`,
  };
}
