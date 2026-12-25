import { useCallback } from 'react';

import { DEFAULT_LIVING_DEX_KINDS, useLivingDexSettings } from '@/data/living-dex-settings';
import { formInGame, useReferenceData } from '@/data/reference';
import { type OwnedPokemon, type Storage } from '@/data/storage';
import { autoSort, type OriginSortKey, type SortablePokemon, type SortStrategy } from '@/domain/auto-sort';
import { livingDexEntries } from '@/domain/living-dex';
import { resolveOrigin } from '@/domain/origin';

export function useAutoSort() {
  const reference = useReferenceData();
  const settings = useLivingDexSettings();

  return useCallback(
    (strategy: SortStrategy, storage: Storage, pokemon: readonly OwnedPokemon[]): OwnedPokemon[] | null => {
      if (!reference.data) return null;
      const { forms, species, games, formOrder, versionGroups, pokedexes, dexNumbers } = reference.data;
      const boxIds = storage.boxes.map((box) => box.id);
      const inStorage = new Set(boxIds);
      const members = pokemon.filter((entry) => entry.boxId !== null && inStorage.has(entry.boxId));
      const kinds = new Set(settings.data?.normal ?? DEFAULT_LIVING_DEX_KINDS);
      const saveGame = storage.save ? games.find((game) => game.id === storage.save?.gameId) : undefined;
      const allowed = (formId: number) =>
        storage.kind === 'home' ||
        (saveGame
          ? formInGame(reference.data, formId, saveGame.versionGroupId)
          : (forms.get(formId)?.bankCompatible ?? false));
      const livingTargets = livingDexEntries(forms.values(), kinds, formOrder)
        .flatMap((entry) => entry.formIds)
        .filter(allowed);
      const gameOrder = new Map(games.map((game) => [game.id, game.sortOrder]));
      const gameGroup = new Map(games.map((game) => [game.id, game.versionGroupId]));
      const groupOrder = new Map<number, number>();
      for (const game of games) {
        const current = groupOrder.get(game.versionGroupId);
        if (current === undefined || game.sortOrder < current)
          groupOrder.set(game.versionGroupId, game.sortOrder);
      }
      const originDex = (entry: SortablePokemon): OriginSortKey | null => {
        const groupId = entry.originGameId !== null ? gameGroup.get(entry.originGameId) : undefined;
        const versionGroup = groupId !== undefined ? versionGroups.get(groupId) : undefined;
        const speciesId = forms.get(entry.formId)?.speciesId;
        if (!versionGroup || speciesId === undefined || !species.has(speciesId)) return null;
        const origin = resolveOrigin(
          { versionGroup, pokedexId: entry.originPokedexId, national: entry.originDexNational },
          speciesId,
          pokedexes,
          dexNumbers,
        );
        return {
          group: groupOrder.get(versionGroup.id) ?? 0,
          dex: origin.pokedex
            ? Number(origin.pokedex.isDlc) * 10000 + origin.pokedex.sortOrder
            : Number.MAX_SAFE_INTEGER,
          number: origin.number,
        };
      };

      const placements = autoSort(members, boxIds, storage.slotsPerBox, strategy, {
        speciesOf: (formId) => forms.get(formId)?.speciesId ?? formId,
        formOrder,
        gameOrder: (gameId) => gameOrder.get(gameId) ?? 0,
        livingTargets,
        originDex,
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
