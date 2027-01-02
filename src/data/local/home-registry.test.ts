import { beforeEach, describe, expect, it } from 'vitest';

import { exportBackup, importBackup } from './backup';
import { listHomeRegistrations, removeHomeRegistrations } from './home-registry';
import { migrate } from './schema';
import { movePokemon, removePokemon, updatePokemon } from './storage';
import { type Fixture, fixture, lookup } from './test-fixture';

describe('local HOME registry', () => {
  let f: Fixture;
  let x: number;
  let y: number;
  beforeEach(async () => {
    f = await fixture();
    x = await lookup(f.context, 'games', 'x');
    y = await lookup(f.context, 'games', 'y');
  });

  const registered = async () =>
    (await listHomeRegistrations(f.context)).map(({ formId, isShiny, originGameId }) => ({
      formId,
      isShiny,
      originGameId,
    }));

  it('registers what enters HOME and keeps it after it leaves', async () => {
    const pikachu = await f.add(25, 'home', 0, { isShiny: true, originGameId: x });
    await f.add(1, 'bank', 0, { originGameId: x });
    expect(await registered()).toEqual([{ formId: 25, isShiny: true, originGameId: x }]);

    await movePokemon(f.context, pikachu, null);
    await removePokemon(f.context, [pikachu]);
    expect(await registered()).toEqual([{ formId: 25, isShiny: true, originGameId: x }]);
  });

  it('registers each origin once and copies without an origin once', async () => {
    const charmander = await f.add(4, 'home', 0);
    await f.add(4, 'home', 1);
    await updatePokemon(f.context, charmander, { originGameId: y });
    expect(await registered()).toEqual([
      { formId: 4, isShiny: false, originGameId: null },
      { formId: 4, isShiny: false, originGameId: y },
    ]);
  });

  it('registers each origin dex apart and keeps it in the backup', async () => {
    const scarlet = await lookup(f.context, 'games', 'scarlet');
    const paldea = await lookup(f.context, 'pokedexes', 'paldea');
    const kitakami = await lookup(f.context, 'pokedexes', 'kitakami');
    await f.add(194, 'home', 0, { originGameId: scarlet, originPokedexId: kitakami });
    await f.add(194, 'home', 1, { originGameId: scarlet, originPokedexId: paldea });
    await f.add(194, 'home', 2, { originGameId: scarlet });
    const dexes = async () =>
      (await listHomeRegistrations(f.context))
        .map((row) => (row.originDexNational ? 'national' : String(row.originPokedexId)))
        .sort();
    const expected = ['national', String(paldea), String(kitakami)].sort();
    expect(await dexes()).toEqual(expected);

    const backup = (await exportBackup(f.context)) as Record<string, unknown>;
    await importBackup(f.context, backup);
    expect(await dexes()).toEqual(expected);
  });

  it('removes registrations by hand', async () => {
    await f.add(4, 'home', 0);
    const [row] = await listHomeRegistrations(f.context);
    await removeHomeRegistrations(f.context, [row.id]);
    expect(await registered()).toEqual([]);
  });

  it('keeps the registry in the backup and rebuilds it from older backups', async () => {
    const pikachu = await f.add(25, 'home', 0, { originGameId: x });
    await f.add(4, 'home', 1);
    await movePokemon(f.context, pikachu, null);
    await removePokemon(f.context, [pikachu]);
    const backup = (await exportBackup(f.context)) as Record<string, unknown>;
    expect(backup.homeRegistry).toEqual([
      { form: 4, isShiny: false, origin: null, originDex: null, originDexNational: true },
      { form: 25, isShiny: false, origin: 'x', originDex: null, originDexNational: true },
    ]);

    await importBackup(f.context, backup);
    expect(await registered()).toHaveLength(2);

    const { homeRegistry: _dropped, ...older } = backup;
    await importBackup(f.context, older);
    expect(await registered()).toEqual([{ formId: 4, isShiny: false, originGameId: null }]);
  });

  it('fills the registry from HOME and past HOME visits when the database is upgraded', async () => {
    const pikachu = await f.add(25, 'home', 0);
    await f.add(1, 'bank', 0, { originGameId: x });
    await movePokemon(f.context, pikachu, null);
    await f.context.db.run('DELETE FROM home_registrations');
    await f.context.db.exec('DROP TABLE home_registrations');
    await f.context.db.exec(
      'ALTER TABLE living_dex_settings DROP COLUMN save_dex_other_games; ALTER TABLE living_dex_settings DROP COLUMN save_dex_every_dex;',
    );
    await f.context.db.exec('PRAGMA user_version = 1');
    await migrate(f.context.db);
    expect(await registered()).toEqual([{ formId: 25, isShiny: false, originGameId: null }]);
  });
});
