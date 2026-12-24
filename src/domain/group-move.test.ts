import { describe, expect, it } from 'vitest';

import { applyGroupPlacements, occupiedInBox, planGroupMove, slotsInRectangle } from './group-move';

const grid = { columns: 6, rows: 5 };

describe('planGroupMove', () => {
  it('keeps the shape when the target area is free', () => {
    const plan = planGroupMove({
      ...grid,
      members: [
        { id: 'a', slot: 0 },
        { id: 'b', slot: 2 },
        { id: 'c', slot: 7 },
      ],
      anchorId: 'a',
      target: 9,
      occupied: new Map(),
    });
    expect(plan).toEqual({
      kind: 'exact',
      placements: [
        { id: 'a', slot: 9 },
        { id: 'b', slot: 11 },
        { id: 'c', slot: 16 },
      ],
    });
  });

  it('anchors on the dragged member', () => {
    const plan = planGroupMove({
      ...grid,
      members: [
        { id: 'a', slot: 0 },
        { id: 'b', slot: 1 },
      ],
      anchorId: 'b',
      target: 1,
      occupied: new Map(),
    });
    expect(plan).toEqual({ kind: 'exact', placements: [{ id: 'a', slot: 0 }, { id: 'b', slot: 1 }] });
  });

  it('may overlap the group’s own slots inside the same box', () => {
    const plan = planGroupMove({
      ...grid,
      members: [
        { id: 'a', slot: 0 },
        { id: 'b', slot: 1 },
      ],
      anchorId: 'a',
      target: 1,
      occupied: new Map([
        [0, 'a'],
        [1, 'b'],
      ]),
    });
    expect(plan).toEqual({ kind: 'exact', placements: [{ id: 'a', slot: 1 }, { id: 'b', slot: 2 }] });
  });

  it('falls back to free slots in selection order when the shape does not fit', () => {
    const plan = planGroupMove({
      ...grid,
      members: [
        { id: 'b', slot: 5 },
        { id: 'a', slot: 0 },
      ],
      anchorId: 'a',
      target: 5,
      occupied: new Map([
        [0, 'x'],
        [2, 'y'],
      ]),
    });
    expect(plan).toEqual({ kind: 'freeSlots', placements: [{ id: 'b', slot: 1 }, { id: 'a', slot: 3 }] });
  });

  it('falls back when a target slot is taken by someone else', () => {
    const plan = planGroupMove({
      ...grid,
      members: [{ id: 'a', slot: 0 }],
      anchorId: 'a',
      target: 4,
      occupied: new Map([[4, 'x']]),
    });
    expect(plan).toEqual({ kind: 'freeSlots', placements: [{ id: 'a', slot: 0 }] });
  });

  it('refuses when the box cannot hold the whole group', () => {
    const occupied = new Map(Array.from({ length: 29 }, (_value, slot) => [slot, `x${slot}`] as const));
    const plan = planGroupMove({
      ...grid,
      members: [
        { id: 'a', slot: 0 },
        { id: 'b', slot: 1 },
      ],
      anchorId: 'a',
      target: 29,
      occupied,
    });
    expect(plan).toEqual({ kind: 'noRoom' });
  });
});

describe('slotsInRectangle', () => {
  it('lists slots row by row whatever the drag direction', () => {
    expect(slotsInRectangle(14, 1, 6)).toEqual([1, 2, 7, 8, 13, 14]);
    expect(slotsInRectangle(3, 3, 6)).toEqual([3]);
  });
});

describe('applyGroupPlacements', () => {
  it('moves only the placed Pokémon into the target box', () => {
    const pokemon = [
      { id: 'a', boxId: 'one', slot: 0 },
      { id: 'b', boxId: 'one', slot: 1 },
      { id: 'c', boxId: 'two', slot: 5 },
    ];
    expect(
      applyGroupPlacements(pokemon, 'two', [
        { id: 'a', slot: 6 },
        { id: 'b', slot: 7 },
      ]),
    ).toEqual([
      { id: 'a', boxId: 'two', slot: 6 },
      { id: 'b', boxId: 'two', slot: 7 },
      { id: 'c', boxId: 'two', slot: 5 },
    ]);
  });
});

describe('occupiedInBox', () => {
  it('maps the slots of one box to the Pokémon in them', () => {
    const pokemon = [
      { id: 'a', boxId: 'one', slot: 3 },
      { id: 'b', boxId: 'two', slot: 3 },
      { id: 'c', boxId: null, slot: null },
    ];
    expect(occupiedInBox(pokemon, 'one')).toEqual(new Map([[3, 'a']]));
  });
});
