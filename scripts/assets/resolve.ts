export type AssetForm = {
  id: number;
  speciesId: number;
  formSlug: string | null;
  isDefault: boolean;
  pokemonId: number;
  spriteFemale: boolean;
};

export type SpriteVariant = 'normal' | 'shiny';

export const ARTWORK_PREFIX = 'official-artwork/';
export type CryVariant = 'latest' | 'legacy';

export function spriteSourceCandidates(form: AssetForm, variant: SpriteVariant): string[] {
  const shiny = variant === 'shiny' ? 'shiny/' : '';
  if (form.spriteFemale) return [`${shiny}female/${form.pokemonId}.png`];

  const candidates: string[] = [];
  if (form.formSlug && form.pokemonId === form.speciesId) {
    candidates.push(`${shiny}${form.pokemonId}-${form.formSlug}.png`);
  }
  candidates.push(`${shiny}${form.pokemonId}.png`);
  candidates.push(`${ARTWORK_PREFIX}${shiny}${form.pokemonId}.png`);
  return candidates;
}

export function resolveSpriteSource(
  form: AssetForm,
  variant: SpriteVariant,
  available: ReadonlySet<string>,
): string | null {
  return spriteSourceCandidates(form, variant).find((path) => available.has(path)) ?? null;
}

export function resolveCrySource(
  form: AssetForm,
  variant: CryVariant,
  defaultPokemonId: number,
  available: ReadonlySet<string>,
): { pokemonId: number; path: string } | null {
  for (const pokemonId of new Set([form.pokemonId, defaultPokemonId])) {
    const path = `${variant}/${pokemonId}.ogg`;
    if (available.has(path)) return { pokemonId, path };
  }
  return null;
}
