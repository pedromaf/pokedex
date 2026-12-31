import { useCallback, useMemo } from 'react';

import { useHomeRegistry } from '@/data/home-registry';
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
  speciesRegistrationIds,
  withRegistrations,
} from '@/domain/home-dex';
import { type DexRecord } from '@/domain/home-registry';

export function useHomeDex(record: DexRecord) {
  const reference = useReferenceData();
  const pokemon = useOwnedPokemon();
  const storages = useStorages();
  const registrations = useHomeRegistry();

  const lookups = useMemo(() => {
    if (!reference.data) return null;
    const { forms, games, pokedexes } = reference.data;
    const shared = sharedGroupIds(games);
    const groupOfGame = new Map(
      games.map((game) => [game.id, shared.get(game.versionGroupId) ?? game.versionGroupId]),
    );
    return {
      speciesOf: (formId: number) => forms.get(formId)?.speciesId,
      groupOfGame: (gameId: number) => groupOfGame.get(gameId),
      dexGroups: new Map(
        pokedexes.map((dex) => [dex.id, shared.get(dex.versionGroupId) ?? dex.versionGroupId]),
      ),
    };
  }, [reference.data]);

  const registry = useMemo(() => {
    if (!lookups || !pokemon.data || !storages.data) return null;
    const stored = homeRegistry(
      pokemon.data,
      homeBoxIds(storages.data),
      lookups.speciesOf,
      lookups.groupOfGame,
    );
    if (record === 'stored') return stored;
    if (!registrations.data) return null;
    return withRegistrations(stored, registrations.data, lookups.speciesOf, lookups.groupOfGame);
  }, [lookups, pokemon.data, storages.data, record, registrations.data]);

  const groupOf = useCallback(
    (id: HomeDexId) => (id === NATIONAL_DEX ? null : (lookups?.dexGroups.get(id) ?? -1)),
    [lookups],
  );

  const registryOf = useCallback(
    (id: HomeDexId): ReadonlyMap<number, RegisteredSpecies> | null =>
      registry ? registryFor(registry, groupOf(id)) : null,
    [registry, groupOf],
  );

  const registrationIdsOf = useCallback(
    (id: HomeDexId, speciesId: number): string[] =>
      lookups && registrations.data
        ? speciesRegistrationIds(
            registrations.data,
            speciesId,
            lookups.speciesOf,
            lookups.groupOfGame,
            groupOf(id),
          )
        : [],
    [lookups, registrations.data, groupOf],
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
    registrationIdsOf,
    entriesOf,
    reference: reference.data,
    error: reference.error ?? pokemon.error ?? storages.error ?? registrations.error,
  };
}
