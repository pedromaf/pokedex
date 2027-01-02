import { describe, expect, it } from 'vitest';

import { applyDraft, createDraft, listDrafts, updateDraft } from './drafts';
import { readProgress, removeSave } from './saves';
import {
  createPokemon,
  listStorages,
  movePokemon,
  removePokemon,
  renameBox,
  setBoxOrder,
  updatePokemon,
} from './storage';
import { fixture, lookup, outcome } from './test-fixture';
import { cancelSession, commitSession, currentSession, startSession, updateSession } from './transfer';

describe('local transfer sessions', () => {
  it('stages moves, saves them and closes the session', async () => {
    const f = await fixture();
    const save = await f.saveOf('scarlet');
    const home = await f.box('home');
    const saveBox = await f.box('save:scarlet');
    const fromHome = await f.add(25, 'home', 0);
    const fromSave = await f.add(906, 'save:scarlet', 0);

    expect(await outcome(startSession(f.context, save, 'bank'))).toBe('wrong_connection');
    const session = await startSession(f.context, save, 'home');
    expect(session).toMatchObject({ saveId: save, revision: 0, moves: [] });
    expect(await outcome(startSession(f.context, save, 'home'))).toBe('session_active');

    const moves = [
      { id: fromHome, from: { box: home, slot: 0 }, to: { box: saveBox, slot: 0 } },
      { id: fromSave, from: { box: saveBox, slot: 0 }, to: { box: home, slot: 0 } },
    ];
    await updateSession(f.context, moves, { [saveBox]: ' Swapped ' }, 0);
    expect(await outcome(updateSession(f.context, moves, {}, 0))).toBe('session_stale');
    expect((await currentSession(f.context))?.revision).toBe(1);
    expect((await f.pokemon(fromHome)).boxId).toBe(home);
    expect(
      (await readProgress(f.context, save, 'dex', await lookup(f.context, 'pokedexes', 'paldea'))).get(25),
    ).toBeUndefined();

    expect(await outcome(commitSession(f.context, 0))).toBe('session_stale');
    await commitSession(f.context, 1);
    expect(await f.pokemon(fromHome)).toMatchObject({ boxId: saveBox, slot: 0 });
    expect(await f.pokemon(fromSave)).toMatchObject({ boxId: home, slot: 0, reachedHome: true });
    expect(
      (await readProgress(f.context, save, 'dex', await lookup(f.context, 'pokedexes', 'paldea'))).get(25)
        ?.status,
    ).toBe('caught');
    const storages = await listStorages(f.context);
    const saveStorage = storages.find((storage) => storage.save?.id === save);
    expect(saveStorage?.boxes[0]?.name).toBe('Swapped');
    expect(await currentSession(f.context)).toBeNull();
  });

  it('reports a conflict when a destination is taken outside the session', async () => {
    const f = await fixture();
    const save = await f.saveOf('scarlet');
    const home = await f.box('home');
    const saveBox = await f.box('save:scarlet');
    const inSave = await f.add(25, 'save:scarlet', 0);
    await startSession(f.context, save, 'home');
    await updateSession(
      f.context,
      [{ id: inSave, from: { box: saveBox, slot: 0 }, to: { box: home, slot: 5 } }],
      {},
      0,
    );
    await cancelSession(f.context);
    await f.add(4, 'home', 5);
    await startSession(f.context, save, 'home');
    await updateSession(
      f.context,
      [{ id: inSave, from: { box: saveBox, slot: 0 }, to: { box: home, slot: 5 } }],
      {},
      0,
    );
    expect(await outcome(commitSession(f.context, 1))).toBe('session_conflict');
  });

  it('locks the connected storages while the session is open', async () => {
    const f = await fixture();
    const save = await f.saveOf('scarlet');
    await f.saveOf('violet');
    const home = await f.box('home');
    const inHome = await f.add(25, 'home', 0);
    const inSave = await f.add(25, 'save:scarlet', 0);
    const inOther = await f.add(25, 'save:violet', 0);
    const inBank = await f.add(25, 'bank', 0);
    await startSession(f.context, save, 'home');

    expect(await outcome(removeSave(f.context, save))).toBe('session_locked');
    expect(await outcome(f.add(4, 'home', 1))).toBe('session_locked');
    expect(await outcome(f.add(906, 'save:scarlet', 1))).toBe('session_locked');
    expect(await outcome(movePokemon(f.context, inHome, { boxId: home, slot: 3 }))).toBe('session_locked');
    expect(await outcome(updatePokemon(f.context, inSave, { nickname: 'Sparky' }))).toBe('session_locked');
    expect(await outcome(removePokemon(f.context, [inHome]))).toBe('session_locked');
    expect(await outcome(renameBox(f.context, home, 'Locked'))).toBe('session_locked');
    const homeStorage = (await listStorages(f.context)).find((storage) => storage.kind === 'home');
    expect(
      await outcome(
        setBoxOrder(
          f.context,
          homeStorage?.id ?? '',
          (homeStorage?.boxes ?? []).map((box) => box.id),
        ),
      ),
    ).toBe('session_locked');
    expect(await outcome(f.put(inOther, 'home', 2))).toBe('session_locked');
    expect(await outcome(updatePokemon(f.context, inOther, { nickname: 'Free' }))).toBe('ok');
    expect(await outcome(updatePokemon(f.context, inBank, { nickname: 'Free' }))).toBe('ok');

    await updateSession(
      f.context,
      [{ id: inHome, from: { box: home, slot: 0 }, to: { box: await f.box('save:scarlet'), slot: 1 } }],
      {},
      0,
    );
    await commitSession(f.context, 1);
    expect(await outcome(f.add(4, 'home', 1))).toBe('ok');
  });
});

describe('local layout drafts', () => {
  it('snapshots, applies and resolves conflicts', async () => {
    const f = await fixture();
    const storage = async () => (await listStorages(f.context)).find((entry) => entry.kind === 'home');
    const home = await f.box('home');
    const second = await f.box('home', 1);
    const a = await f.add(25, 'home', 0);
    const b = await f.add(4, 'home', 1);
    const homeId = (await storage())?.id ?? '';

    const draft = await createDraft(f.context, homeId, 'Plan');
    expect(draft.placements).toEqual([
      { id: a, box: home, slot: 0 },
      { id: b, box: home, slot: 1 },
    ]);
    expect(draft.boxOrder).toHaveLength(300);
    expect(draft.baseLayoutVersion).toBe((await storage())?.layoutVersion);

    await updateDraft(f.context, {
      id: draft.id,
      placements: [
        { id: a, box: second, slot: 0 },
        { id: b, box: home, slot: 0 },
      ],
    });
    expect(await applyDraft(f.context, draft.id, false)).toBe('applied');
    expect(await f.pokemon(a)).toMatchObject({ boxId: second, slot: 0 });
    expect(await f.pokemon(b)).toMatchObject({ boxId: home, slot: 0 });
    expect(await listDrafts(f.context)).toHaveLength(0);

    const late = await createDraft(f.context, homeId, 'Late');
    const added = await f.add(1, 'home', 2);
    await updateDraft(f.context, {
      id: late.id,
      boxOrder: [...late.boxOrder].reverse(),
      placements: [
        { id: a, box: second, slot: 0 },
        { id: b, box: home, slot: 2 },
      ],
    });
    expect(await applyDraft(f.context, late.id, false)).toBe('conflict');
    expect((await f.pokemon(b)).slot).toBe(0);
    expect(await applyDraft(f.context, late.id, true)).toBe('applied');
    expect(await f.pokemon(b)).toMatchObject({ boxId: home, slot: 2 });
    const firstBox = late.boxOrder[late.boxOrder.length - 1];
    expect((await storage())?.boxes[0]?.id).toBe(firstBox);
    expect(await f.pokemon(added)).toMatchObject({ boxId: firstBox, slot: 0 });
  });

  it('refuses invalid drafts and changes nothing', async () => {
    const f = await fixture();
    const homeStorage = (await listStorages(f.context)).find((entry) => entry.kind === 'home');
    const home = await f.box('home');
    const a = await f.add(25, 'home', 0);
    const b = await f.add(4, 'home', 1);
    const draft = await createDraft(f.context, homeStorage?.id ?? '', 'Bad');
    await updateDraft(f.context, {
      id: draft.id,
      placements: [{ id: a, box: await f.box('bank'), slot: 0 }],
    });
    expect(await outcome(applyDraft(f.context, draft.id, false))).toBe('draft_invalid');
    await updateDraft(f.context, {
      id: draft.id,
      placements: [
        { id: a, box: home, slot: 7 },
        { id: b, box: home, slot: 7 },
      ],
    });
    expect(await outcome(applyDraft(f.context, draft.id, false))).toBe('draft_invalid');
    expect((await f.pokemon(a)).slot).toBe(0);
    expect(await outcome(applyDraft(f.context, 'missing', false))).toBe('P0002');
    expect(await createPokemon(f.context, { formId: 1, target: null })).toBeTruthy();
  });
});
