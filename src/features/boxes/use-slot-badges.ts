import { useCallback, useMemo } from 'react';

import { type GenderMark } from '@/components/gender-symbol';
import { usePreferences } from '@/data/preferences';
import { type ReferenceData } from '@/data/reference';
import { type OwnedPokemon } from '@/data/storage';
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
): Map<string, SlotBadge> {
  const games = new Map(reference.games.map((game) => [game.id, game]));
  const balls = new Map(reference.balls.map((ball) => [ball.id, ball.slug]));
  const badges = new Map<string, SlotBadge>();
  for (const entry of pokemon) {
    const form = reference.forms.get(entry.formId);
    const species = form ? reference.species.get(form.speciesId) : undefined;
    const game = entry.originGameId !== null ? games.get(entry.originGameId) : undefined;
    const versionGroup = game ? reference.versionGroups.get(game.versionGroupId) : undefined;
    const origin =
      versionGroup && species
        ? resolveOrigin(
            { versionGroup, pokedexId: entry.originPokedexId, national: entry.originDexNational },
            species.id,
            reference.pokedexes,
            reference.dexNumbers,
          )
        : null;
    badges.set(entry.id, {
      origin: origin?.badge ?? null,
      number: origin?.number ?? species?.id ?? null,
      national: origin?.national ?? true,
      ball: entry.ballId !== null ? (balls.get(entry.ballId) ?? null) : null,
      gender: genderOf(entry, reference, species?.genderRate),
    });
  }
  return badges;
}

export function useSlotBadges(pokemon: readonly OwnedPokemon[], reference: ReferenceData | undefined) {
  const { showOriginBadges } = usePreferences();
  const badges = useMemo(
    () => (reference && showOriginBadges ? buildSlotBadges(pokemon, reference) : null),
    [pokemon, reference, showOriginBadges],
  );
  const slotBadge = useCallback(
    (entry: OwnedPokemon | null) => (entry && badges ? (badges.get(entry.id) ?? null) : null),
    [badges],
  );
  return { showOriginBadges, slotBadge };
}
