export type DamageClass = 'physical' | 'special' | 'status';

export type PokedataMove = [
  name: string,
  typeId: number,
  damageClass: DamageClass,
  power: number | null,
  pp: number | null,
  accuracy: number | null,
];

export type PokedataCommon = {
  source: string;
  types: Record<number, { slug: string; name: string }>;
  efficacy: Record<number, Record<number, number>>;
  moves: Record<number, PokedataMove>;
  abilities: Record<number, { name: string; effect: string }>;
  versions: Record<number, { name: string; versionGroupId: number; generationId: number }>;
  machines: Record<number, Record<number, string>>;
  catchable: Record<number, number[]>;
  speciesTypes: Record<number, number[]>;
  varieties: Record<number, { slug: string; types: number[] }>;
};

export type PokedataLearnset = [moveId: number, methodId: number, level: number][];

export type PokedataEncounter = [
  location: string,
  method: string,
  minLevel: number,
  maxLevel: number,
  chance: number,
  conditions: string,
];

export type PokedataPokemon = {
  id: number;
  slug: string;
  isDefault: boolean;
  types: number[];
  stats: number[];
  effort: number[];
  abilities: [abilityId: number, hidden: boolean][];
  height: number;
  weight: number;
  baseExperience: number | null;
  moves: Record<number, PokedataLearnset>;
  encounters: Record<number, PokedataEncounter[]>;
};

export type PokedataEvolutionCondition = {
  trigger: string;
  minLevel?: number;
  item?: string;
  heldItem?: string;
  timeOfDay?: string;
  knownMove?: string;
  knownMoveType?: number;
  minHappiness?: number;
  minBeauty?: number;
  minAffection?: number;
  location?: string;
  gender?: 'male' | 'female';
  needsRain?: boolean;
  upsideDown?: boolean;
  tradeSpecies?: number;
  partySpecies?: number;
  partyType?: number;
  relativeStats?: number;
  usedMove?: string;
  minMoveCount?: number;
  minSteps?: number;
  minDamageTaken?: number;
  fromPokemon?: number;
  toPokemon?: number;
  region?: string;
};

export type PokedataEvolutionNode = {
  speciesId: number;
  conditions: PokedataEvolutionCondition[];
  evolvesTo: PokedataEvolutionNode[];
};

export type PokedataSpecies = {
  id: number;
  genus: string | null;
  captureRate: number;
  baseHappiness: number | null;
  hatchCounter: number | null;
  genderRate: number;
  growthRate: string | null;
  eggGroups: string[];
  flavor: [versionId: number, text: string][];
  evolution: PokedataEvolutionNode | null;
  pokemon: PokedataPokemon[];
};

export const MOVE_METHOD = {
  levelUp: 1,
  egg: 2,
  tutor: 3,
  machine: 4,
  train: 12,
  reminder: 13,
} as const;

export function damageFactor(
  common: PokedataCommon,
  attackType: number,
  defendTypes: readonly number[],
): number {
  return defendTypes.reduce(
    (factor, defendType) => factor * ((common.efficacy[attackType]?.[defendType] ?? 100) / 100),
    1,
  );
}
