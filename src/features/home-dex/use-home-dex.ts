import { useMemo } from 'react';

import { useReferenceData } from '@/data/reference';
import { homeBoxIds, useOwnedPokemon, useStorages } from '@/data/storage';
import {
  type HomeDexEntry,
  type HomeDexId,
  nationalEntries,
  NATIONAL_DEX,
  pokedexEntries,
  registeredSpecies,
} from '@/domain/home-dex';

export function useHomeDex() {
  const reference = useReferenceData();
  const pokemon = useOwnedPokemon();
  const storages = useStorages();

  const registered = useMemo(() => {
    if (!reference.data || !pokemon.data || !storages.data) return null;
    const { forms } = reference.data;
    return registeredSpecies(
      pokemon.data,
      homeBoxIds(storages.data),
      (formId) => forms.get(formId)?.speciesId,
    );
  }, [reference.data, pokemon.data, storages.data]);

  const national = useMemo(
    () => (reference.data ? nationalEntries(reference.data.species.keys()) : null),
    [reference.data],
  );

  const entriesOf = useMemo(() => {
    const cache = new Map<HomeDexId, HomeDexEntry[]>();
    return (id: HomeDexId): HomeDexEntry[] => {
      if (id === NATIONAL_DEX) return national ?? [];
      const cached = cache.get(id);
      if (cached) return cached;
      const entries = pokedexEntries(reference.data?.dexNumbers.get(id));
      cache.set(id, entries);
      return entries;
    };
  }, [national, reference.data]);

  return {
    registered,
    entriesOf,
    reference: reference.data,
    error: reference.error ?? pokemon.error ?? storages.error,
  };
}
