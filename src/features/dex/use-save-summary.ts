import { useMemo } from 'react';

import { useDexEntries } from '@/data/dex-entries';
import { type Save, useDexProgresses } from '@/data/saves';
import { type CatalogGroup } from '@/domain/catalog';
import { dexProgress, type DexProgress } from '@/domain/dex';

export function useSaveSummary(save: Save, group: CatalogGroup | undefined): DexProgress | null {
  const pokedexIds = useMemo(() => group?.pokedexes.map((pokedex) => pokedex.id) ?? [], [group]);
  const dex = useDexEntries(pokedexIds);
  const progresses = useDexProgresses(save.id, pokedexIds);
  return useMemo(() => {
    if (!dex.lists || !progresses) return null;
    const total: DexProgress = {
      seen: { done: 0, total: 0 },
      caught: { done: 0, total: 0 },
      forms: { done: 0, total: 0 },
    };
    dex.lists.forEach((entries, index) => {
      const part = dexProgress(entries, progresses[index] ?? new Map(), 'normal');
      for (const key of ['seen', 'caught', 'forms'] as const) {
        total[key].done += part[key].done;
        total[key].total += part[key].total;
      }
    });
    return total;
  }, [dex.lists, progresses]);
}
