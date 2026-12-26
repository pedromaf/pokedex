import { describe, expect, it } from 'vitest';

import { buildMegaDex } from './build-mega-dex.ts';

const forms = [
  { id: 10134, slug: 'charizard-mega-x', kind: 'mega' },
  { id: 10181, slug: 'rayquaza-mega', kind: 'mega' },
  { id: 6, slug: 'charizard', kind: 'default' },
];

describe('buildMegaDex', () => {
  it('keeps the configured order and stones', () => {
    expect(
      buildMegaDex(
        {
          entries: [
            { form: 'rayquaza-mega', stone: null },
            { form: 'charizard-mega-x', stone: 'charizardite-x' },
          ],
        },
        forms,
      ),
    ).toEqual([
      { sort_order: 1, form_id: 10181, stone_slug: null },
      { sort_order: 2, form_id: 10134, stone_slug: 'charizardite-x' },
    ]);
  });

  it('refuses unknown, non-Mega and repeated forms', () => {
    const build = (form: string) =>
      buildMegaDex(
        {
          entries: [
            { form, stone: null },
            { form, stone: null },
          ],
        },
        forms,
      );
    expect(() => build('mewtwo-mega-z')).toThrow('does not exist');
    expect(() => build('charizard')).toThrow('is not a Mega Evolution');
    expect(() => build('rayquaza-mega')).toThrow('listed twice');
  });
});
