import { type AssetForm, type CryVariant, resolveCrySource, resolveSpriteSource, type SpriteVariant } from './resolve.ts';

export type PlannedForm = AssetForm & { slug: string };

export type AssetJob = {
  type: 'sprite' | 'cry' | 'icon';
  source: string;
  bucket: 'sprites' | 'cries';
  target: string;
};

export type FormAssets = {
  sprite?: string;
  shiny?: string;
  cry?: string;
  cryLegacy?: string;
};

export type AssetGap = { formId: number; slug: string; missing: ('sprite' | 'shiny' | 'cry')[] };

export type AssetPlan = {
  jobs: AssetJob[];
  forms: Record<number, FormAssets>;
  gaps: AssetGap[];
};

const spriteVariants: [SpriteVariant, 'sprite' | 'shiny'][] = [
  ['normal', 'sprite'],
  ['shiny', 'shiny'],
];

const cryVariants: [CryVariant, 'cry' | 'cryLegacy'][] = [
  ['latest', 'cry'],
  ['legacy', 'cryLegacy'],
];

export function planAssets(
  forms: PlannedForm[],
  spriteFiles: ReadonlySet<string>,
  cryFiles: ReadonlySet<string>,
): AssetPlan {
  const defaultPokemonBySpecies = new Map(
    forms.filter((form) => form.isDefault).map((form) => [form.speciesId, form.pokemonId]),
  );
  const jobsByTarget = new Map<string, AssetJob>();
  const planned: Record<number, FormAssets> = {};
  const gaps: AssetGap[] = [];

  for (const form of forms) {
    const assets: FormAssets = {};
    const missing: AssetGap['missing'] = [];

    for (const [variant, key] of spriteVariants) {
      const source = resolveSpriteSource(form, variant, spriteFiles);
      if (!source) {
        missing.push(key);
        continue;
      }
      const target = `${variant}/${form.id}.webp`;
      jobsByTarget.set(`sprites/${target}`, { type: 'sprite', source, bucket: 'sprites', target });
      assets[key] = target;
    }

    const defaultPokemonId = defaultPokemonBySpecies.get(form.speciesId) ?? form.pokemonId;
    for (const [variant, key] of cryVariants) {
      const resolved = resolveCrySource(form, variant, defaultPokemonId, cryFiles);
      if (!resolved) {
        if (variant === 'latest') missing.push('cry');
        continue;
      }
      const target = `${variant}/${resolved.pokemonId}.m4a`;
      jobsByTarget.set(`cries/${target}`, { type: 'cry', source: resolved.path, bucket: 'cries', target });
      assets[key] = target;
    }

    planned[form.id] = assets;
    if (missing.length > 0) gaps.push({ formId: form.id, slug: form.slug, missing });
  }

  return { jobs: [...jobsByTarget.values()], forms: planned, gaps };
}
