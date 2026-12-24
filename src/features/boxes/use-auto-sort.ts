import { useCallback } from 'react';

import { DEFAULT_LIVING_DEX_KINDS, useLivingDexSettings } from '@/data/living-dex-settings';
import { useReferenceData } from '@/data/reference';
import { type OwnedPokemon, type Storage } from '@/data/storage';
import { autoSort, type SortStrategy } from '@/domain/auto-sort';
import { livingDexEntries } from '@/domain/living-dex';

export function useAutoSort() {
  const reference = useReferenceData();
  const settings = useLivingDexSettings();

  return useCallback(
    (strategy: SortStrategy, storage: Storage, pokemon: readonly OwnedPokemon[]): OwnedPokemon[] | null => {
      if (!reference.data) return null;
      const { forms, games, formOrder } = reference.data;
      const boxIds = storage.boxes.map((box) => box.id);
      const inStorage = new Set(boxIds);
      const members = pokemon.filter((entry) => entry.boxId !== null && inStorage.has(entry.boxId));
      const kinds = new Set(settings.data?.normal ?? DEFAULT_LIVING_DEX_KINDS);
      const livingTargets = livingDexEntries(forms.values(), kinds, formOrder)
        .flatMap((entry) => entry.formIds)
        .filter((formId) => storage.kind === 'home' || forms.get(formId)?.bankCompatible);
      const gameOrder = new Map(games.map((game) => [game.id, game.sortOrder]));

      const placements = autoSort(members, boxIds, storage.slotsPerBox, strategy, {
        speciesOf: (formId) => forms.get(formId)?.speciesId ?? formId,
        formOrder,
        gameOrder: (gameId) => gameOrder.get(gameId) ?? 0,
        livingTargets,
      });
      if (!placements) return null;
      const byId = new Map(placements.map((placement) => [placement.id, placement]));
      return pokemon.map((entry) => {
        const placement = byId.get(entry.id);
        return placement ? { ...entry, boxId: placement.box, slot: placement.slot } : entry;
      });
    },
    [reference.data, settings.data],
  );
}
