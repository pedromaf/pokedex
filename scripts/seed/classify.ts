export type FormKind =
  | 'default'
  | 'regional'
  | 'gender'
  | 'alternate'
  | 'cosmetic'
  | 'held_item'
  | 'battle_only'
  | 'mega'
  | 'gigantamax'
  | 'unobtainable';

export type FormGender = 'male' | 'female';

export type FormOverrides = {
  heldItem: string[];
  heldItemPrefixes: string[];
  battleOnly: string[];
  unobtainable: string[];
  unobtainablePrefixes: string[];
  maleOnly: string[];
  femaleRegional: string[];
  noShiny: string[];
  formNames?: Record<string, string>;
};

export type FormFacts = {
  slug: string;
  formSlug: string;
  isSpeciesDefault: boolean;
  hasOwnPokemon: boolean;
  isBattleOnly: boolean;
  isMega: boolean;
  speciesHasFemaleForm: boolean;
};

export type FormClassification = {
  kind: FormKind;
  regionSlug: string | null;
  gender: FormGender | null;
  isStorable: boolean;
};

const regionalFormSlugs: Record<string, string> = {
  alola: 'alola',
  galar: 'galar',
  'galar-standard': 'galar',
  hisui: 'hisui',
  paldea: 'paldea',
  'paldea-combat-breed': 'paldea',
  'paldea-blaze-breed': 'paldea',
  'paldea-aqua-breed': 'paldea',
};

const storableKinds = new Set<FormKind>(['default', 'regional', 'gender', 'alternate', 'cosmetic', 'held_item']);

function isUnobtainable(facts: FormFacts, overrides: FormOverrides): boolean {
  if (overrides.unobtainable.includes(facts.slug)) return true;
  if (/(^|-)totem(-|$)/.test(facts.slug)) return true;
  if (facts.isSpeciesDefault) return false;
  return overrides.unobtainablePrefixes.some((prefix) => facts.slug.startsWith(prefix));
}

function isHeldItemForm(facts: FormFacts, overrides: FormOverrides): boolean {
  if (facts.isSpeciesDefault) return false;
  if (overrides.heldItem.includes(facts.slug)) return true;
  return overrides.heldItemPrefixes.some((prefix) => facts.slug.startsWith(prefix));
}

function classifyKind(facts: FormFacts, overrides: FormOverrides): FormKind {
  if (facts.isMega) return 'mega';
  if (/(^|-)gmax$/.test(facts.formSlug)) return 'gigantamax';
  if (facts.isBattleOnly || overrides.battleOnly.includes(facts.slug)) return 'battle_only';
  if (isUnobtainable(facts, overrides)) return 'unobtainable';
  if (isHeldItemForm(facts, overrides)) return 'held_item';
  if (facts.formSlug === 'female') return 'gender';
  if (facts.formSlug in regionalFormSlugs) return 'regional';
  if (facts.isSpeciesDefault) return 'default';
  return facts.hasOwnPokemon ? 'alternate' : 'cosmetic';
}

export function classifyForm(facts: FormFacts, overrides: FormOverrides): FormClassification {
  const kind = classifyKind(facts, overrides);
  const regionSlug = kind === 'regional' ? regionalFormSlugs[facts.formSlug] : null;

  let gender: FormGender | null = null;
  if (kind === 'gender') gender = 'female';
  else if (facts.isSpeciesDefault && facts.speciesHasFemaleForm) gender = 'male';
  else if (overrides.maleOnly.includes(facts.slug)) gender = 'male';
  else if (kind === 'regional' && overrides.femaleRegional.includes(facts.slug)) gender = 'male';

  return { kind, regionSlug, gender, isStorable: storableKinds.has(kind) };
}
