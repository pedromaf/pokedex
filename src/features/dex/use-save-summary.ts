import { useMemo } from 'react';

import { useDexEntries } from '@/data/dex-entries';
import { type Save, useSaveProgress } from '@/data/saves';
import { type CatalogGroup } from '@/domain/catalog';
import { dexProgress, type DexProgress } from '@/domain/dex';

export function useSaveSummary(save: Save, group: CatalogGroup | undefined): DexProgress | null {
  const pokedexIds = useMemo(() => group?.pokedexes.map((pokedex) => pokedex.id) ?? [], [group]);
  const dex = useDexEntries(pokedexIds);
  const progress = useSaveProgress(save.id);
  return useMemo(
    () => (dex.entries && progress.data ? dexProgress(dex.entries, progress.data, 'normal') : null),
    [dex.entries, progress.data],
  );
}
