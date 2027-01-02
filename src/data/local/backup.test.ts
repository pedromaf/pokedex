import { describe, expect, it } from 'vitest';

import { exportBackup, importBackup } from './backup';
import { updateLivingDexSettings } from './living-dex';
import { setProgress } from './saves';
import { listStorages, renameBox, setBoxOrder } from './storage';
import { fixture, lookup, outcome } from './test-fixture';

function withoutTimestamps(backup: unknown) {
  const { exportedAt: _exportedAt, ...rest } = backup as Record<string, unknown>;
  return rest;
}

describe('local backup', () => {
  it('exports and imports every kind of data', async () => {
    const source = await fixture();
    const save = await source.saveOf('scarlet');
    const sword = await lookup(source.context, 'games', 'sword');
    const galar = await lookup(source.context, 'pokedexes', 'galar');
    await source.add(25, 'home', 3, {
      level: 42,
      isAlpha: true,
      originGameId: sword,
      originPokedexId: galar,
      otName: 'Ash',
      otId: '12345',
      nickname: 'Sparky',
      ballId: await lookup(source.context, 'balls', 'ultra-ball'),
    });
    await source.add(6, 'home', 4, { hasGigantamax: true, isShiny: true, gender: 'female' });
    await source.add(1, 'bank', 0);
    await source.add(906, 'save:scarlet', 2);
    await source.add(4, null);
    await setProgress(source.context, save, 'dex', await lookup(source.context, 'pokedexes', 'blueberry'), [
      { formId: 1, progress: { status: 'seen', shinyStatus: null } },
    ]);
    await updateLivingDexSettings(source.context, 'shiny', ['default']);
    const home = (await listStorages(source.context)).find((storage) => storage.kind === 'home');
    await setBoxOrder(
      source.context,
      home?.id ?? '',
      [...(home?.boxes ?? [])].reverse().map((box) => box.id),
    );
    await renameBox(source.context, await source.box('home'), 'Favourites');

    const exported = await exportBackup(source.context);
    const target = await fixture();
    await target.add(16, 'home', 0);
    expect(await importBackup(target.context, JSON.parse(JSON.stringify(exported)))).toEqual({
      saves: 1,
      pokemon: 5,
    });
    expect(withoutTimestamps(await exportBackup(target.context))).toEqual(withoutTimestamps(exported));
  });

  it('refuses files that are not backups and keeps the data', async () => {
    const f = await fixture();
    await f.add(25, 'home', 0);
    expect(await outcome(importBackup(f.context, { format: 'other', version: 1 }))).toBe('backup_invalid');
    expect(
      await outcome(
        importBackup(f.context, {
          format: 'pokedex-backup',
          version: 1,
          pokemon: [{ form: 906, storage: 'bank', box: 1, slot: 0 }],
        }),
      ),
    ).toBe('backup_invalid');
    const backup = (await exportBackup(f.context)) as { pokemon: unknown[] };
    expect(backup.pokemon).toHaveLength(1);
  });
});
