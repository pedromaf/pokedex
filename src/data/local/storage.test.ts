import { beforeEach, describe, expect, it } from 'vitest';

import { updateSaveDexSettings } from './living-dex';
import { createSave, readProgress, removeSave, setProgress, updateSave } from './saves';
import {
  firstFreeSlot,
  listPokemon,
  listStorages,
  moveGroup,
  movePokemon,
  removePokemon,
  renameBox,
  setBoxOrder,
  setPositions,
  updatePokemon,
} from './storage';
import { type Fixture, fixture, lookup, outcome } from './test-fixture';

describe('local HOME and Bank', () => {
  let f: Fixture;
  beforeEach(async () => {
    f = await fixture();
  });

  it('applies the Pokémon Bank rules', async () => {
    const x = await lookup(f.context, 'games', 'x');
    const scarlet = await lookup(f.context, 'games', 'scarlet');
    const alolanVulpix = await lookup(f.context, 'forms', 'vulpix-alola');
    expect(await outcome(f.add(1, 'bank', 0, { originGameId: x }))).toBe('ok');
    expect(await outcome(f.add(alolanVulpix, 'bank', 2))).toBe('ok');
    expect(await outcome(f.add(906, 'bank', 3))).toBe('form_not_in_bank');
    expect(await outcome(f.add(808, 'bank', 3))).toBe('form_not_in_bank');
    expect(await outcome(f.add(1, 'bank', 3, { originGameId: scarlet }))).toBe('origin_not_in_bank');
  });

  it('marks HOME arrivals and bumps the layout version', async () => {
    const before = await f.version('home');
    const id = await f.add(25, 'home', 0);
    expect((await f.pokemon(id)).reachedHome).toBe(true);
    expect((await f.pokemon(id)).originDexNational).toBe(true);
    expect(await f.version('home')).toBeGreaterThan(before);

    const unchanged = await f.version('home');
    await updatePokemon(f.context, id, { notes: 'Partner' });
    expect(await f.version('home')).toBe(unchanged);
  });

  it('moves, swaps and refuses illegal swaps', async () => {
    const home = await f.box('home');
    const banked = await f.add(1, 'bank', 0);
    const pikachu = await f.add(25, 'home', 0);
    expect(await outcome(movePokemon(f.context, pikachu, { boxId: home, slot: 5 }))).toBe('ok');
    expect(await outcome(movePokemon(f.context, banked, { boxId: home, slot: 5 }))).toBe('home_to_bank');
    expect(await f.pokemon(banked)).toMatchObject({ boxId: await f.box('bank'), slot: 0 });

    expect(await outcome(f.put(banked, 'home', 1))).toBe('ok');
    expect(await outcome(f.put(banked, 'bank', 1))).toBe('home_to_bank');

    const charmander = await f.add(4, 'home', 2);
    await movePokemon(f.context, pikachu, { boxId: home, slot: 2 });
    expect((await f.pokemon(pikachu)).slot).toBe(2);
    expect((await f.pokemon(charmander)).slot).toBe(5);

    const loose = await f.add(4, null);
    expect(await outcome(movePokemon(f.context, loose, { boxId: home, slot: 2 }))).toBe('slot_occupied');
    expect(await outcome(movePokemon(f.context, 'missing', null))).toBe('P0002');
  });

  it('finds the first free slot', async () => {
    await f.add(25, 'home', 0);
    expect(await firstFreeSlot(f.context, 'home')).toEqual({ boxId: await f.box('home'), slot: 1 });
  });

  it('checks gender, Gigantamax and OT rules', async () => {
    expect(await outcome(f.add(132, 'home', 0, { gender: 'male' }))).toBe('23514');
    expect(await outcome(f.add(6, 'home', 0, { hasGigantamax: true }))).toBe('ok');
    expect(await outcome(f.add(16, 'home', 1, { hasGigantamax: true }))).toBe('gigantamax_unavailable');
    const ruby = await lookup(f.context, 'games', 'ruby');
    expect(await outcome(f.add(25, 'home', 2, { originGameId: ruby, otName: 'Brendan1' }))).toBe(
      'trainer_name_too_long',
    );
    expect(await outcome(f.add(25, 'home', 2, { originGameId: ruby, otId: '70000' }))).toBe(
      'trainer_id_out_of_range',
    );
  });

  it('checks the origin dex against the species', async () => {
    const scarlet = await lookup(f.context, 'games', 'scarlet');
    const sword = await lookup(f.context, 'games', 'sword');
    const kitakami = await lookup(f.context, 'pokedexes', 'kitakami');
    expect(await outcome(f.add(25, null, 0, { originGameId: scarlet, originPokedexId: kitakami }))).toBe(
      'ok',
    );
    expect(await outcome(f.add(1, null, 0, { originGameId: scarlet, originPokedexId: kitakami }))).toBe(
      'origin_dex_mismatch',
    );
    expect(await outcome(f.add(25, null, 0, { originGameId: sword, originPokedexId: kitakami }))).toBe('ok');
  });

  it('reorders and renames boxes', async () => {
    const storage = (await listStorages(f.context)).find((entry) => entry.kind === 'bank');
    if (!storage) throw new Error('no bank');
    const ids = storage.boxes.map((box) => box.id);
    const reversed = [...ids].reverse();
    await setBoxOrder(f.context, storage.id, reversed);
    const after = (await listStorages(f.context)).find((entry) => entry.kind === 'bank');
    expect(after?.boxes.map((box) => box.id)).toEqual(reversed);
    expect(after?.boxes[0]?.defaultNumber).toBe(ids.length);
    expect(after?.layoutVersion).toBe(storage.layoutVersion + 1);
    expect(await outcome(setBoxOrder(f.context, storage.id, ids.slice(1)))).toBe('invalid_box_order');
    expect(await outcome(setBoxOrder(f.context, storage.id, [ids[0], ...ids.slice(0, -1)]))).toBe(
      'invalid_box_order',
    );
    expect(await outcome(setBoxOrder(f.context, 'missing', []))).toBe('P0002');

    await renameBox(f.context, ids[0], 'A'.repeat(16));
    await expect(renameBox(f.context, ids[0], 'A'.repeat(17))).rejects.toThrow();
  });
});

describe('local group moves', () => {
  it('shifts groups, keeps spacing and fails as a whole', async () => {
    const f = await fixture();
    const home = await f.box('home');
    const other = await f.box('home', 1);
    const a = await f.add(25, 'home', 0);
    const b = await f.add(4, 'home', 1);
    await moveGroup(f.context, home, [
      { id: a, slot: 1 },
      { id: b, slot: 2 },
    ]);
    expect([(await f.pokemon(a)).slot, (await f.pokemon(b)).slot]).toEqual([1, 2]);

    await moveGroup(f.context, other, [
      { id: a, slot: 3 },
      { id: b, slot: 5 },
    ]);
    expect(await f.pokemon(b)).toMatchObject({ boxId: other, slot: 5 });

    const blocker = await f.add(16, 'home', 0);
    expect(
      await outcome(
        moveGroup(f.context, home, [
          { id: a, slot: 0 },
          { id: b, slot: 1 },
        ]),
      ),
    ).toBe('slot_occupied');
    expect(await f.pokemon(a)).toMatchObject({ boxId: other, slot: 3 });

    const scarletBox = await f.box('save:scarlet');
    expect(
      await outcome(
        moveGroup(f.context, scarletBox, [
          { id: a, slot: 0 },
          { id: blocker, slot: 1 },
        ]),
      ),
    ).toBe('form_not_in_game');
    expect(await outcome(moveGroup(f.context, home, [{ id: 'missing', slot: 9 }]))).toBe('P0002');
  });

  it('trades two places in one call and refuses one slot for two', async () => {
    const f = await fixture();
    const home = await f.box('home');
    const a = await f.add(25, 'home', 0);
    const b = await f.add(4, 'home', 1);
    await setPositions(f.context, [
      { id: a, box: home, slot: 1 },
      { id: b, box: home, slot: 0 },
    ]);
    expect((await f.pokemon(a)).slot).toBe(1);
    expect(
      await outcome(
        setPositions(f.context, [
          { id: a, box: home, slot: 4 },
          { id: b, box: home, slot: 4 },
        ]),
      ),
    ).toBe('slot_occupied');
  });
});

describe('local save boxes', () => {
  it('follows the transfer rules between HOME, Bank and saves', async () => {
    const f = await fixture();
    const scarletSave = await f.saveOf('scarlet');
    const pikachu = await f.add(25, 'home', 0);
    await f.add(16, 'home', 1);
    const banked = await f.add(25, 'bank', 0);
    await updatePokemon(f.context, pikachu, { originGameId: await lookup(f.context, 'games', 'scarlet') });
    expect(
      (await readProgress(f.context, scarletSave, 'dex', await lookup(f.context, 'pokedexes', 'paldea')))
        .size,
    ).toBe(0);

    expect(await outcome(f.put(pikachu, 'save:scarlet', 0))).toBe('ok');
    expect(
      (await readProgress(f.context, scarletSave, 'dex', await lookup(f.context, 'pokedexes', 'paldea'))).get(
        25,
      )?.status,
    ).toBe('caught');

    await f.add(906, 'save:scarlet', 20, {
      isShiny: true,
      originPokedexId: await lookup(f.context, 'pokedexes', 'paldea'),
    });
    expect(
      (await readProgress(f.context, scarletSave, 'dex', await lookup(f.context, 'pokedexes', 'paldea'))).get(
        906,
      ),
    ).toEqual({
      status: null,
      shinyStatus: 'caught',
    });

    const pidgey = (await listPokemon(f.context)).find((entry) => entry.formId === 16)?.id ?? '';
    expect(await outcome(f.put(pidgey, 'save:scarlet', 1))).toBe('form_not_in_game');
    expect(await outcome(f.add(906, 'save:ruby', 5))).toBe('form_not_in_game');
    expect(await outcome(f.put(pikachu, 'save:violet', 0))).toBe('save_to_save');
    expect(await outcome(f.put(pikachu, 'save:scarlet', 5))).toBe('ok');
    expect(await outcome(f.put(pikachu, 'home', 0))).toBe('ok');
    expect(await outcome(f.put(pikachu, 'save:firered-switch', 0))).toBe('game_not_receiving');
    expect(await outcome(f.put(banked, 'save:scarlet', 0))).toBe('wrong_connection');
    expect(await outcome(f.put(banked, 'save:x', 0))).toBe('ok');
    expect(await outcome(f.put(banked, 'bank', 0))).toBe('ok');
    expect(await outcome(f.put(banked, 'save:emerald', 0))).toBe('game_not_receiving');

    const fireRed = await lookup(f.context, 'games', 'firered-switch');
    const emerald = await lookup(f.context, 'games', 'emerald');
    const fromSwitch = await f.add(25, 'save:firered-switch', 0, { originGameId: fireRed });
    const fromGba = await f.add(25, 'save:emerald', 0, { originGameId: emerald });
    expect(await outcome(f.put(fromSwitch, 'bank', 1))).toBe('wrong_connection');
    expect(await outcome(f.put(fromSwitch, 'home', 2))).toBe('ok');
    expect((await f.pokemon(fromSwitch)).reachedHome).toBe(true);
    expect(await outcome(f.put(fromGba, 'home', 3))).toBe('wrong_connection');
    expect(await outcome(f.put(fromGba, 'bank', 1))).toBe('ok');
    expect(await outcome(f.add(25, 'bank', 2, { originGameId: fireRed }))).toBe('origin_not_in_bank');

    await removePokemon(f.context, [pikachu]);
    expect(
      (await readProgress(f.context, scarletSave, 'dex', await lookup(f.context, 'pokedexes', 'paldea'))).get(
        25,
      )?.status,
    ).toBe('caught');
  });

  it('fixes the origin dex when a Pokémon enters a save', async () => {
    const f = await fixture();
    const sword = await lookup(f.context, 'games', 'sword');
    const scarlet = await lookup(f.context, 'games', 'scarlet');
    const dex = (slug: string) => lookup(f.context, 'pokedexes', slug);
    const fromGalar = await f.add(25, 'home', 0, {
      originGameId: sword,
      originPokedexId: await dex('galar'),
    });
    const fromKitakami = await f.add(25, 'home', 1, {
      originGameId: scarlet,
      originPokedexId: await dex('kitakami'),
    });
    const national = await f.add(25, 'home', 2);
    const articuno = await f.add(144, 'home', 3, {
      originGameId: sword,
      originPokedexId: await dex('crown-tundra'),
    });
    for (const [id, slot] of [
      [fromGalar, 0],
      [fromKitakami, 1],
      [national, 2],
      [articuno, 3],
    ] as const) {
      await f.put(id, 'save:scarlet', slot);
    }
    expect((await f.pokemon(fromGalar)).originPokedexId).toBe(await dex('paldea'));
    expect((await f.pokemon(fromKitakami)).originPokedexId).toBe(await dex('kitakami'));
    expect(await f.pokemon(national)).toMatchObject({
      originPokedexId: await dex('paldea'),
      originDexNational: false,
    });
    expect(await f.pokemon(articuno)).toMatchObject({ originPokedexId: null, originDexNational: false });

    await f.put(fromGalar, 'home', 0);
    await f.put(articuno, 'home', 3);
    expect((await f.pokemon(fromGalar)).originPokedexId).toBe(await dex('paldea'));
    expect(await f.pokemon(articuno)).toMatchObject({ originPokedexId: null, originDexNational: true });

    const created = await f.add(25, 'save:scarlet', 5);
    expect(await f.pokemon(created)).toMatchObject({ originPokedexId: null, originDexNational: false });
  });

  it('removes the Pokémon of a deleted save', async () => {
    const f = await fixture();
    const violet = await f.saveOf('violet');
    await f.add(25, 'save:violet', 0);
    await removeSave(f.context, violet);
    expect(await listPokemon(f.context)).toHaveLength(0);
    expect((await listStorages(f.context)).some((storage) => storage.save?.id === violet)).toBe(false);
  });
});

describe('local save trainer rename', () => {
  it('updates the save Pokémon that carried the old trainer and nothing else', async () => {
    const f = await fixture();
    const own = await f.add(906, 'save:scarlet', 0, { otName: 'Ash', otId: '1' });
    const traded = await f.add(909, 'save:scarlet', 1, { otName: 'Misty', otId: '7' });
    const home = await f.add(25, 'home', 0, { otName: 'Ash', otId: '1' });
    await updateSave(f.context, await f.saveOf('scarlet'), { trainerName: 'Ashe', trainerId: '2' });
    expect(await f.pokemon(own)).toMatchObject({ otName: 'Ashe', otId: '2' });
    expect(await f.pokemon(traded)).toMatchObject({ otName: 'Misty', otId: '7' });
    expect(await f.pokemon(home)).toMatchObject({ otName: 'Ash', otId: '1' });
  });
});

describe('local trainer ID owner', () => {
  it('binds each ID to one trainer name across saves and Pokémon', async () => {
    const f = await fixture();
    const scarlet = await f.saveOf('scarlet');
    const violet = await lookup(f.context, 'games', 'violet');
    const sword = await lookup(f.context, 'games', 'sword');
    expect(
      await outcome(createSave(f.context, { gameId: violet, trainerName: 'Gary', trainerId: '1' })),
    ).toBe('trainer_id_taken');
    expect(await outcome(createSave(f.context, { gameId: violet, trainerName: 'ash', trainerId: '1' }))).toBe(
      'trainer_id_taken',
    );
    expect(
      await outcome(createSave(f.context, { gameId: violet, trainerName: ' Ash ', trainerId: '1' })),
    ).toBe('ok');
    expect(await outcome(createSave(f.context, { gameId: sword, trainerName: 'Ash', trainerId: '01' }))).toBe(
      'ok',
    );
    expect(await outcome(f.add(25, 'home', 0, { otName: 'Gary', otId: '1' }))).toBe('trainer_id_taken');
    const traded = await f.add(25, 'home', 1, { otName: 'Misty', otId: '7' });
    expect(await outcome(f.add(4, 'home', 2, { otName: 'Brock', otId: '7' }))).toBe('trainer_id_taken');
    expect(await outcome(updatePokemon(f.context, traded, { otName: 'Kasumi' }))).toBe('ok');
    const own = await f.add(906, 'save:scarlet', 0, { otName: 'Ash', otId: '1' });
    expect(await outcome(updatePokemon(f.context, own, { otName: 'Brock' }))).toBe('trainer_id_taken');
    expect(await outcome(updateSave(f.context, scarlet, { trainerName: 'Blue', trainerId: '1' }))).toBe(
      'trainer_id_taken',
    );
    expect((await f.pokemon(own)).otName).toBe('Ash');
  });

  it('renames a pair held only by the save and its Pokémon', async () => {
    const f = await fixture();
    const scarlet = await f.saveOf('scarlet');
    const own = await f.add(906, 'save:scarlet', 0, { otName: 'Ash', otId: '1' });
    expect(await outcome(updateSave(f.context, scarlet, { trainerName: 'Blue', trainerId: '1' }))).toBe('ok');
    expect(await f.pokemon(own)).toMatchObject({ otName: 'Blue', otId: '1' });
  });
});

describe('local save dex per origin', () => {
  it('leaves Pokémon from other games out of the save dex when asked', async () => {
    const f = await fixture();
    const save = await f.saveOf('scarlet');
    const paldea = await lookup(f.context, 'pokedexes', 'paldea');
    const sword = await lookup(f.context, 'games', 'sword');
    const violet = await lookup(f.context, 'games', 'violet');
    await updateSaveDexSettings(f.context, { otherGames: false });
    await f.add(25, 'save:scarlet', 0, { originGameId: sword, originPokedexId: paldea });
    await f.add(906, 'save:scarlet', 1, { originGameId: violet, originPokedexId: paldea });
    let progress = await readProgress(f.context, save, 'dex', paldea);
    expect(progress.get(25)).toBeUndefined();
    expect(progress.get(906)?.status).toBe('caught');
    await updateSaveDexSettings(f.context, { otherGames: true });
    await f.add(25, 'save:scarlet', 2, { originGameId: sword, originPokedexId: paldea });
    progress = await readProgress(f.context, save, 'dex', paldea);
    expect(progress.get(25)?.status).toBe('caught');
  });

  it('marks only the dex the Pokémon came from', async () => {
    const f = await fixture();
    const save = await f.saveOf('scarlet');
    const kitakami = await lookup(f.context, 'pokedexes', 'kitakami');
    const paldea = await lookup(f.context, 'pokedexes', 'paldea');
    await f.add(194, 'save:scarlet', 0, { originPokedexId: kitakami });
    expect((await readProgress(f.context, save, 'dex', kitakami)).get(194)?.status).toBe('caught');
    expect((await readProgress(f.context, save, 'dex', paldea)).get(194)).toBeUndefined();
  });
});

describe('local save dex in every dex', () => {
  it('spreads marks to every dex of the save that lists the form', async () => {
    const f = await fixture();
    const save = await f.saveOf('scarlet');
    const dex = async (slug: string) => lookup(f.context, 'pokedexes', slug);
    const [paldea, kitakami, blueberry] = [
      await dex('paldea'),
      await dex('kitakami'),
      await dex('blueberry'),
    ];
    const marks = async (pokedexId: number, formId: number) =>
      (await readProgress(f.context, save, 'dex', pokedexId)).get(formId) ?? null;

    await setProgress(f.context, save, 'dex', paldea, [
      { formId: 602, progress: { status: 'caught', shinyStatus: null } },
    ]);
    expect(await marks(kitakami, 602)).toBeNull();

    await updateSaveDexSettings(f.context, { everyDex: true });
    expect(await marks(kitakami, 602)).toEqual({ status: 'caught', shinyStatus: null });
    expect(await marks(blueberry, 602)).toEqual({ status: 'caught', shinyStatus: null });

    await setProgress(f.context, save, 'dex', kitakami, [
      { formId: 603, progress: { status: 'seen', shinyStatus: null } },
    ]);
    await setProgress(f.context, save, 'dex', blueberry, [
      { formId: 603, progress: { status: 'seen', shinyStatus: 'caught' } },
    ]);
    expect(await marks(paldea, 603)).toEqual({ status: 'seen', shinyStatus: 'caught' });
    await setProgress(f.context, save, 'dex', paldea, [{ formId: 603, progress: null }]);
    expect(await marks(kitakami, 603)).toBeNull();
    expect(await marks(blueberry, 603)).toBeNull();

    await f.add(604, 'save:scarlet', 0, { originPokedexId: paldea });
    expect(await marks(kitakami, 604)).toEqual({ status: 'caught', shinyStatus: null });
    expect(await marks(blueberry, 604)).toEqual({ status: 'caught', shinyStatus: null });

    await setProgress(f.context, save, 'dex', paldea, [
      { formId: 39, progress: { status: 'caught', shinyStatus: null } },
    ]);
    expect(await marks(kitakami, 39)).toBeNull();

    await updateSaveDexSettings(f.context, { everyDex: false });
    await setProgress(f.context, save, 'dex', paldea, [
      { formId: 602, progress: { status: 'seen', shinyStatus: null } },
    ]);
    expect(await marks(kitakami, 602)).toEqual({ status: 'caught', shinyStatus: null });
  });
});
