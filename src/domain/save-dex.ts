export type SaveDexRules = { otherGames: boolean; everyDex: boolean };

type StoredPokemon = { originGameId: number | null; originPokedexId: number | null };

export function countedInSaveDex<T extends StoredPokemon>(
  pokemon: readonly T[],
  pokedexId: number | null,
  rules: SaveDexRules,
  sameGame: (originGameId: number) => boolean,
): T[] {
  return pokemon.filter(
    (entry) =>
      (rules.otherGames || entry.originGameId === null || sameGame(entry.originGameId)) &&
      (pokedexId === null || rules.everyDex || entry.originPokedexId === pokedexId),
  );
}
