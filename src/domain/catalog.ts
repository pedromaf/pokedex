export type VersionGroupRow = {
  id: number;
  slug: string;
  name: string;
  generationId: number;
  sortOrder: number;
  supportsSaves: boolean;
};

export type GamePlatform = 'gb' | 'gbc' | 'gba' | 'gamecube' | 'ds' | '3ds' | 'switch' | 'mobile';

export type GameTraits = {
  platform: GamePlatform;
  boxCount: number;
  slotsPerBox: number;
  receivesTransfers: boolean;
};

export type GameRow = GameTraits & {
  id: number;
  slug: string;
  name: string;
  versionGroupId: number;
  sortOrder: number;
  supportsSaves: boolean;
};

export type PokedexRow = {
  id: number;
  slug: string;
  name: string;
  versionGroupId: number;
  dlcVersionGroupId: number | null;
  sortOrder: number;
};

export type CatalogPokedex = {
  id: number;
  slug: string;
  name: string;
  dlcName: string | null;
};

export type CatalogGame = GameTraits & {
  id: number;
  slug: string;
  name: string;
  supportsSaves: boolean;
};

export type CatalogGroup = {
  id: number;
  slug: string;
  name: string;
  generationId: number;
  games: CatalogGame[];
  pokedexes: CatalogPokedex[];
};

const bySortOrder = (a: { sortOrder: number }, b: { sortOrder: number }) => a.sortOrder - b.sortOrder;

export function buildCatalog(
  versionGroups: readonly VersionGroupRow[],
  games: readonly GameRow[],
  pokedexes: readonly PokedexRow[],
): CatalogGroup[] {
  const groupNames = new Map(versionGroups.map((group) => [group.id, group.name]));
  return versionGroups
    .filter((group) => group.supportsSaves && pokedexes.some((dex) => dex.versionGroupId === group.id))
    .sort((a, b) => b.sortOrder - a.sortOrder)
    .map((group) => ({
      id: group.id,
      slug: group.slug,
      name: group.name,
      generationId: group.generationId,
      games: games
        .filter((game) => game.versionGroupId === group.id)
        .sort(bySortOrder)
        .map(({ id, slug, name, platform, boxCount, slotsPerBox, receivesTransfers, supportsSaves }) => ({
          id,
          slug,
          name,
          platform,
          boxCount,
          slotsPerBox,
          receivesTransfers,
          supportsSaves,
        })),
      pokedexes: pokedexes
        .filter((dex) => dex.versionGroupId === group.id)
        .sort(
          (a, b) =>
            Number(a.dlcVersionGroupId !== null) - Number(b.dlcVersionGroupId !== null) || bySortOrder(a, b),
        )
        .map((dex) => ({
          id: dex.id,
          slug: dex.slug,
          name: dex.name,
          dlcName: dex.dlcVersionGroupId === null ? null : (groupNames.get(dex.dlcVersionGroupId) ?? null),
        })),
    }));
}

export function findGroupByGame(catalog: readonly CatalogGroup[], gameId: number): CatalogGroup | undefined {
  return catalog.find((group) => group.games.some((game) => game.id === gameId));
}

export function saveGames(group: CatalogGroup): CatalogGame[] {
  return group.games.filter((game) => game.supportsSaves);
}

export function saveGameGroups(catalog: readonly CatalogGroup[]): CatalogGroup[] {
  return catalog.flatMap((group) => {
    const games = saveGames(group);
    if (games.length === 0) return [];
    if (games.length === group.games.length) return [group];
    return [{ ...group, name: games.map((game) => game.name).join(' / '), games }];
  });
}
