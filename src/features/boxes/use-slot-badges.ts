import { useCallback, useMemo } from 'react';

import { type GenderMark } from '@/components/gender-symbol';
import { usePreferences } from '@/data/preferences';
import { type ReferenceData } from '@/data/reference';
import { type OwnedPokemon } from '@/data/storage';
import { displayedBallId } from '@/domain/balls';
import { resolveOrigin } from '@/domain/origin';

import { type SlotBadge } from './box-slot';

function genderOf(
  entry: OwnedPokemon,
  reference: ReferenceData,
  genderRate: number | undefined,
): GenderMark | null {
  if (genderRate === -1) return 'genderless';
  if (genderRate === 0) return 'male';
  if (genderRate === 8) return 'female';
  return entry.gender ?? reference.forms.get(entry.formId)?.gender ?? null;
}

export function buildSlotBadges(
  pokemon: readonly OwnedPokemon[],
  reference: ReferenceData,
  saveGroupOf: (entry: OwnedPokemon) => number | null = () => null,
): Map<string, SlotBadge> {
  const games = new Map(reference.games.map((game) => [game.id, game]));
  const balls = new Map(reference.balls.map((ball) => [ball.id, ball.slug]));
  const badges = new Map<string, SlotBadge>();
  for (const entry of pokemon) {
    const saveGroup = saveGroupOf(entry);
    const noDex = saveGroup !== null && entry.originPokedexId === null;
    const ballId = displayedBallId(entry.ballId, reference, saveGroup);
    const form = reference.forms.get(entry.formId);
    const species = form ? reference.species.get(form.speciesId) : undefined;
    const game = entry.originGameId !== null ? games.get(entry.originGameId) : undefined;
    const versionGroup = game ? reference.versionGroups.get(game.versionGroupId) : undefined;
    const origin =
      versionGroup && species
        ? resolveOrigin(
            { versionGroup, pokedexId: entry.originPokedexId, national: entry.originDexNational || noDex },
            species.id,
            reference.pokedexes,
            reference.dexNumbers,
          )
        : null;
    badges.set(entry.id, {
      origin: origin?.badge ?? null,
      number: noDex ? null : (origin?.number ?? species?.id ?? null),
      ball: ballId !== null ? (balls.get(ballId) ?? null) : null,
      gender: genderOf(entry, reference, species?.genderRate),
    });
  }
  return badges;
}

export function useSlotBadges(
  pokemon: readonly OwnedPokemon[],
  reference: ReferenceData | undefined,
  saveGroupOf: (entry: OwnedPokemon) => number | null,
) {
  const { showOriginBadges } = usePreferences();
  const badges = useMemo(
    () => (reference && showOriginBadges ? buildSlotBadges(pokemon, reference, saveGroupOf) : null),
    [pokemon, reference, saveGroupOf, showOriginBadges],
  );
  const slotBadge = useCallback(
    (entry: OwnedPokemon | null) => (entry && badges ? (badges.get(entry.id) ?? null) : null),
    [badges],
  );
  return { showOriginBadges, slotBadge };
}
