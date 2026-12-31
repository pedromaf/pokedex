import { useCallback, useMemo } from 'react';

import { useReferenceData } from '@/data/reference';
import { homeBoxIds, useOwnedPokemon, useStorages } from '@/data/storage';
import {
  type HomeDexEntry,
  type HomeDexId,
  homeRegistry,
  nationalEntries,
  NATIONAL_DEX,
  pokedexEntries,
  type RegisteredSpecies,
  registryFor,
  sharedGroupIds,
} from '@/domain/home-dex';

export function useHomeDex() {
  const reference = useReferenceData();
  const pokemon = useOwnedPokemon();
  const storages = useStorages();

  const registry = useMemo(() => {
    if (!reference.data || !pokemon.data || !storages.data) return null;
    const { forms, games } = reference.data;
    const shared = sharedGroupIds(games);
    const groupOfGame = new Map(
      games.map((game) => [game.id, shared.get(game.versionGroupId) ?? game.versionGroupId]),
    );
    return homeRegistry(
      pokemon.data,
      homeBoxIds(storages.data),
      (formId) => forms.get(formId)?.speciesId,
      (gameId) => groupOfGame.get(gameId),
    );
  }, [reference.data, pokemon.data, storages.data]);

  const dexGroups = useMemo(() => {
    const shared = sharedGroupIds(reference.data?.games ?? []);
    return new Map(
      reference.data?.pokedexes.map((dex) => [dex.id, shared.get(dex.versionGroupId) ?? dex.versionGroupId]),
    );
  }, [reference.data]);

  const registryOf = useCallback(
    (id: HomeDexId): ReadonlyMap<number, RegisteredSpecies> | null => {
      if (!registry) return null;
      return registryFor(registry, id === NATIONAL_DEX ? null : (dexGroups.get(id) ?? -1));
    },
    [registry, dexGroups],
  );

  const national = useMemo(
    () => (reference.data ? nationalEntries(reference.data.species.keys()) : null),
    [reference.data],
  );

  const dexNumbers = reference.data?.dexNumbers;
  const entriesOf = useCallback(
    (id: HomeDexId): HomeDexEntry[] =>
      id === NATIONAL_DEX ? (national ?? []) : pokedexEntries(dexNumbers?.get(id)),
    [national, dexNumbers],
  );

  return {
    ready: registry !== null,
    registryOf,
    entriesOf,
    reference: reference.data,
    error: reference.error ?? pokemon.error ?? storages.error,
  };
}
