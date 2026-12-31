import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import pack from './pack-manifest.json';

const root = join(import.meta.dirname, '..', '..', '..', 'public', 'pack');

function missing(bucket: string, paths: (string | undefined)[]): string[] {
  return paths
    .filter((path): path is string => !!path)
    .filter((path) => !existsSync(join(root, bucket, path)));
}

describe('bundled asset pack', () => {
  it('holds every sprite and cry the manifest names', () => {
    const forms = Object.values(pack.forms) as Record<string, string | undefined>[];
    expect(
      missing(
        'sprites',
        forms.flatMap((form) => [form.sprite, form.shiny]),
      ),
    ).toEqual([]);
    expect(
      missing(
        'cries',
        forms.flatMap((form) => [form.cry, form.cryLegacy]),
      ),
    ).toEqual([]);
  });

  it('holds every ball, mega stone, cover and mark', () => {
    const icons = [pack.balls, pack.megaStones, pack.covers, pack.marks].flatMap((map) => Object.values(map));
    expect(missing('sprites', icons)).toEqual([]);
  });

  it('holds the Pokédex data of every species', () => {
    expect(missing('sprites', [pack.pokedata.common])).toEqual([]);
    const species = readdirSync(join(root, 'sprites', 'pokedata', 'species'));
    expect(species.length).toBeGreaterThanOrEqual(1025);
  });
});
