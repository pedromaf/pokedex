import { type TFunction } from 'i18next';

import { type PokedataEvolutionCondition } from '@/domain/pokedata';

type Names = {
  species: (id: number) => string;
  type: (id: number) => string;
};

const TRIGGER_KEYS: Record<string, string> = {
  trade: 'trade',
  shed: 'shed',
  spin: 'spin',
  'tower-of-darkness': 'towerOfDarkness',
  'tower-of-waters': 'towerOfWaters',
  'three-critical-hits': 'threeCriticalHits',
  'three-defeated-bisharp': 'threeDefeatedBisharp',
  'gimmighoul-coins': 'gimmighoulCoins',
  'meltan-candies': 'meltanCandies',
};

const TIME_KEYS: Record<string, string> = {
  day: 'day',
  night: 'night',
  dusk: 'dusk',
  'full-moon': 'fullMoon',
};

function triggerText(condition: PokedataEvolutionCondition, t: TFunction): string {
  const count = condition.minMoveCount ?? 20;
  const move = condition.usedMove ?? '';
  const damage = condition.minDamageTaken ?? 0;
  switch (condition.trigger) {
    case 'level-up':
      return condition.minLevel
        ? t('pokedex.evolution.triggers.level', { level: condition.minLevel })
        : t('pokedex.evolution.triggers.levelUp');
    case 'in-battle-level-up':
      return t('pokedex.evolution.triggers.inBattleLevel', { level: condition.minLevel ?? '?' });
    case 'use-item':
      return t('pokedex.evolution.triggers.useItem', { item: condition.item ?? '?' });
    case 'take-damage':
      return t('pokedex.evolution.triggers.takeDamage', { damage });
    case 'recoil-damage':
      return t('pokedex.evolution.triggers.recoilDamage', { damage });
    case 'agile-style-move':
      return t('pokedex.evolution.triggers.agileStyle', { move, count });
    case 'strong-style-move':
      return t('pokedex.evolution.triggers.strongStyle', { move, count });
    case 'use-move':
      return t('pokedex.evolution.triggers.useMove', { move, count });
    default: {
      const key = TRIGGER_KEYS[condition.trigger];
      return t(`pokedex.evolution.triggers.${key ?? 'other'}` as 'pokedex.evolution.triggers.other');
    }
  }
}

function modifierTexts(condition: PokedataEvolutionCondition, t: TFunction, names: Names): string[] {
  const parts: string[] = [];
  const add = (key: string, options: Record<string, unknown> = {}) =>
    parts.push(t(`pokedex.evolution.modifiers.${key}` as 'pokedex.evolution.modifiers.day', options));
  if (condition.trigger === 'spin') return parts;
  if (condition.heldItem) add('heldItem', { item: condition.heldItem });
  if (condition.knownMove) add('knownMove', { move: condition.knownMove });
  if (condition.knownMoveType) add('knownMoveType', { type: names.type(condition.knownMoveType) });
  if (condition.minHappiness) add('happiness');
  if (condition.minBeauty) add('beauty');
  if (condition.minAffection) add('affection');
  if (condition.timeOfDay && TIME_KEYS[condition.timeOfDay]) add(TIME_KEYS[condition.timeOfDay]);
  if (condition.gender) add(condition.gender);
  if (condition.needsRain) add('rain');
  if (condition.upsideDown) add('upsideDown');
  if (condition.tradeSpecies) add('tradeSpecies', { species: names.species(condition.tradeSpecies) });
  if (condition.partySpecies) add('partySpecies', { species: names.species(condition.partySpecies) });
  if (condition.partyType) add('partyType', { type: names.type(condition.partyType) });
  if (condition.relativeStats === 1) add('attackHigher');
  if (condition.relativeStats === -1) add('attackLower');
  if (condition.relativeStats === 0) add('attackEqual');
  if (condition.minSteps) add('steps', { steps: condition.minSteps });
  if (condition.region) add('region', { region: condition.region });
  return parts;
}

export function evolutionTexts(
  conditions: readonly PokedataEvolutionCondition[],
  t: TFunction,
  names: Names,
): string[] {
  const locations = new Map<string, string[]>();
  for (const condition of conditions) {
    const text = [triggerText(condition, t), ...modifierTexts(condition, t, names)].join(', ');
    const list = locations.get(text) ?? [];
    if (condition.location && !list.includes(condition.location)) list.push(condition.location);
    locations.set(text, list);
  }
  return [...locations.entries()].map(([text, places]) =>
    places.length === 0
      ? text
      : `${text}, ${t('pokedex.evolution.modifiers.location', { location: places.join(' / ') })}`,
  );
}
