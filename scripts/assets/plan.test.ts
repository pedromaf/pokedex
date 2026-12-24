import { describe, expect, it } from 'vitest';

import { planAssets, type PlannedForm } from './plan.ts';

const forms: PlannedForm[] = [
  { id: 25, speciesId: 25, pokemonId: 25, formSlug: null, isDefault: true, spriteFemale: false, slug: 'pikachu' },
  { id: 100025, speciesId: 25, pokemonId: 25, formSlug: 'female', isDefault: false, spriteFemale: true, slug: 'pikachu-female' },
  { id: 10094, speciesId: 25, pokemonId: 10094, formSlug: 'original-cap', isDefault: false, spriteFemale: false, slug: 'pikachu-original-cap' },
];

const sprites = new Set(['25.png', 'shiny/25.png', 'female/25.png', 'shiny/female/25.png', '10094.png']);
const cries = new Set(['latest/25.ogg', 'legacy/25.ogg']);

describe('planAssets', () => {
  const plan = planAssets(forms, sprites, cries);

  it('maps every form to its own sprite targets', () => {
    expect(plan.forms[100025]).toMatchObject({ sprite: 'normal/100025.webp', shiny: 'shiny/100025.webp' });
    expect(plan.jobs).toContainEqual({ type: 'sprite', source: 'shiny/female/25.png', bucket: 'sprites', target: 'shiny/100025.webp' });
  });

  it('shares one cry file between forms of the same pokemon and falls back to the default', () => {
    expect(plan.forms[25].cry).toBe('latest/25.m4a');
    expect(plan.forms[100025].cry).toBe('latest/25.m4a');
    expect(plan.forms[10094].cry).toBe('latest/25.m4a');
    expect(plan.jobs.filter((job) => job.type === 'cry')).toHaveLength(2);
  });

  it('reports forms with missing sprites or cries', () => {
    expect(plan.gaps).toEqual([{ formId: 10094, slug: 'pikachu-original-cap', missing: ['shiny'] }]);
  });
});
