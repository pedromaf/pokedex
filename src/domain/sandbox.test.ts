import { describe, expect, it } from 'vitest';

import { diffDraft, draftLayout, orderBoxes, placementsOf, slotKey } from './sandbox';

const boxes = ['one', 'two'];

describe('orderBoxes', () => {
  it('follows the draft order and keeps boxes it does not know at the end', () => {
    const ordered = orderBoxes([{ id: 'a' }, { id: 'b' }, { id: 'c' }], ['c', 'x', 'a']);
    expect(ordered.map((box) => box.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('draftLayout', () => {
  it('puts each Pokémon where the draft planned it', () => {
    const real = [
      { id: 'a', boxId: 'one', slot: 0 },
      { id: 'b', boxId: 'one', slot: 1 },
    ];
    const view = draftLayout(real, boxes, 4, [
      { id: 'a', box: 'two', slot: 3 },
      { id: 'b', box: 'one', slot: 0 },
    ]);
    expect(view).toEqual([
      { id: 'a', boxId: 'two', slot: 3 },
      { id: 'b', boxId: 'one', slot: 0 },
    ]);
  });

  it('keeps Pokémon added after the draft in place when their slot is free', () => {
    const real = [{ id: 'new', boxId: 'two', slot: 2 }];
    expect(draftLayout(real, boxes, 4, [])).toEqual(real);
  });

  it('moves Pokémon added after the draft to the first free slot when the draft took theirs', () => {
    const real = [
      { id: 'a', boxId: 'one', slot: 0 },
      { id: 'new', boxId: 'one', slot: 1 },
    ];
    const view = draftLayout(real, boxes, 2, [{ id: 'a', box: 'one', slot: 1 }]);
    expect(view).toEqual([
      { id: 'a', boxId: 'one', slot: 1 },
      { id: 'new', boxId: 'one', slot: 0 },
    ]);
  });

  it('ignores Pokémon outside the storage and placements that point outside it', () => {
    const real = [
      { id: 'bank', boxId: 'elsewhere', slot: 0 },
      { id: 'a', boxId: 'one', slot: 0 },
    ];
    const view = draftLayout(real, boxes, 4, [
      { id: 'bank', box: 'one', slot: 3 },
      { id: 'a', box: 'elsewhere', slot: 1 },
    ]);
    expect(view).toEqual(real);
  });
});

describe('placementsOf', () => {
  it('lists every boxed Pokémon of the storage', () => {
    const pokemon = [
      { id: 'a', boxId: 'one', slot: 0 },
      { id: 'b', boxId: null, slot: null },
      { id: 'c', boxId: 'elsewhere', slot: 1 },
    ];
    expect(placementsOf(pokemon, boxes)).toEqual([{ id: 'a', box: 'one', slot: 0 }]);
  });
});

describe('diffDraft', () => {
  it('counts moved Pokémon, moved boxes and the slots that changed', () => {
    const real = [
      { id: 'a', boxId: 'one', slot: 0 },
      { id: 'b', boxId: 'one', slot: 1 },
    ];
    const draft = [
      { id: 'a', boxId: 'one', slot: 1 },
      { id: 'b', boxId: 'one', slot: 0 },
    ];
    const diff = diffDraft(real, draft, ['one', 'two', 'three'], ['two', 'one', 'three']);
    expect(diff.moved).toBe(2);
    expect(diff.boxesMoved).toBe(2);
    expect([...diff.changedSlots].sort()).toEqual([slotKey('one', 0), slotKey('one', 1)]);
  });

  it('reports nothing for an untouched draft', () => {
    const real = [{ id: 'a', boxId: 'one', slot: 0 }];
    const diff = diffDraft(real, real, boxes, boxes);
    expect(diff).toEqual({ moved: 0, boxesMoved: 0, changedSlots: new Set() });
  });
});
