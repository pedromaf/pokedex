import { useMemo } from 'react';

import { useLivingDexSettings } from '@/data/living-dex-settings';
import { useReferenceData } from '@/data/reference';
import { homeBoxIds, useOwnedPokemon, useStorages } from '@/data/storage';
import {
  type LivingDexMode,
  type LivingDexProgress,
  livingDexEntries,
  livingDexProgress,
  obtainedForms,
} from '@/domain/living-dex';

export function useLivingDexProgress() {
  const reference = useReferenceData();
  const settings = useLivingDexSettings();
  const pokemon = useOwnedPokemon();
  const storages = useStorages();

  const progress = useMemo(() => {
    if (!reference.data || !settings.data || !pokemon.data || !storages.data) return null;
    const { forms, formOrder } = reference.data;
    const home = homeBoxIds(storages.data);
    const of = (mode: LivingDexMode): LivingDexProgress =>
      livingDexProgress(
        livingDexEntries(forms.values(), new Set(settings.data[mode]), formOrder, mode),
        obtainedForms(pokemon.data, mode, home),
      );
    return { normal: of('normal'), shiny: of('shiny') };
  }, [reference.data, settings.data, pokemon.data, storages.data]);

  return { progress, error: reference.error ?? settings.error ?? pokemon.error ?? storages.error };
}
