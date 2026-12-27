import { type CatalogGame, type CatalogGroup, type GamePlatform } from './catalog';
import { gameRegion } from './game-regions';
import { normalizeSearch } from './search';

export type CatalogEntry = { group: CatalogGroup; game: CatalogGame };

export type CatalogFilter = {
  query: string;
  generation: number | null;
  platform: GamePlatform | null;
};

export function catalogEntries(
  groups: readonly CatalogGroup[],
  savedGameIds: ReadonlySet<number>,
): CatalogEntry[] {
  return groups.flatMap((group) =>
    group.games
      .filter((game) => game.supportsSaves || savedGameIds.has(game.id))
      .map((game) => ({ group, game })),
  );
}

export function filterCatalog(entries: readonly CatalogEntry[], filter: CatalogFilter): CatalogEntry[] {
  const query = normalizeSearch(filter.query);
  return entries.filter(
    ({ group, game }) =>
      (filter.generation === null || group.generationId === filter.generation) &&
      (filter.platform === null || game.platform === filter.platform) &&
      (!query ||
        [game.name, gameRegion(group), ...group.pokedexes.map((dex) => dex.name)].some((text) =>
          normalizeSearch(text).includes(query),
        )),
  );
}

export function catalogGenerations(entries: readonly CatalogEntry[]): number[] {
  return [...new Set(entries.map(({ group }) => group.generationId))].sort((a, b) => b - a);
}

const PLATFORM_ORDER: GamePlatform[] = ['gb', 'gbc', 'gba', 'gamecube', 'ds', '3ds', 'switch', 'mobile'];

export function catalogPlatforms(entries: readonly CatalogEntry[]): GamePlatform[] {
  const present = new Set(entries.map(({ game }) => game.platform));
  return PLATFORM_ORDER.filter((platform) => present.has(platform));
}
