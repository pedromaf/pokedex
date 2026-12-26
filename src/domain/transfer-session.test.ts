import { describe, expect, it } from 'vitest';

import {
  applyRenames,
  pairBoxes,
  sessionMoves,
  stagedLayout,
  summarizeSession,
  swapBoxContents,
  swapBoxNames,
} from './transfer-session';

const real = [
  { id: 'a', boxId: 'h1', slot: 0 },
  { id: 'b', boxId: 'h1', slot: 1 },
  { id: 'c', boxId: 's1', slot: 0 },
  { id: 'd', boxId: 'x1', slot: 0 },
];
const sessionBoxes = new Set(['h1', 'h2', 's1', 's2']);

describe('stagedLayout', () => {
  it('places moved Pokémon at their staged slot', () => {
    const staged = stagedLayout(real, [
      { id: 'a', from: { box: 'h1', slot: 0 }, to: { box: 's1', slot: 3 } },
    ]);
    expect(staged.find((entry) => entry.id === 'a')).toEqual({ id: 'a', boxId: 's1', slot: 3 });
  });

  it('ignores a move whose Pokémon is no longer where it started', () => {
    const staged = stagedLayout(real, [
      { id: 'a', from: { box: 'h2', slot: 0 }, to: { box: 's1', slot: 3 } },
    ]);
    expect(staged).toEqual(real);
  });
});

describe('sessionMoves', () => {
  it('lists the net moves inside the session boxes', () => {
    const staged = [
      { id: 'a', boxId: 's1', slot: 0 },
      { id: 'b', boxId: 'h1', slot: 1 },
      { id: 'c', boxId: 'h1', slot: 0 },
      { id: 'd', boxId: 'h2', slot: 0 },
    ];
    expect(sessionMoves(real, staged, sessionBoxes)).toEqual([
      { id: 'a', from: { box: 'h1', slot: 0 }, to: { box: 's1', slot: 0 } },
      { id: 'c', from: { box: 's1', slot: 0 }, to: { box: 'h1', slot: 0 } },
    ]);
  });

  it('drops a Pokémon that went back to its slot', () => {
    expect(sessionMoves(real, real, sessionBoxes)).toEqual([]);
  });
});

describe('pairBoxes', () => {
  it('pairs the dragged boxes with the boxes from the target on', () => {
    expect(pairBoxes(['s1', 's2'], ['h1', 'h2', 'h3'], 1)).toEqual([
      { from: 's1', to: 'h2' },
      { from: 's2', to: 'h3' },
    ]);
  });

  it('refuses pairs past the last box', () => {
    expect(pairBoxes(['s1', 's2'], ['h1', 'h2', 'h3'], 2)).toBeNull();
  });
});

describe('swapBoxContents', () => {
  it('swaps the contents slot by slot', () => {
    const result = swapBoxContents(real, [{ from: 's1', to: 'h1' }], () => 30);
    expect(result).toEqual({
      kind: 'ok',
      pokemon: [
        { id: 'a', boxId: 's1', slot: 0 },
        { id: 'b', boxId: 's1', slot: 1 },
        { id: 'c', boxId: 'h1', slot: 0 },
        { id: 'd', boxId: 'x1', slot: 0 },
      ],
    });
  });

  it('refuses when a slot does not exist in the other box', () => {
    const result = swapBoxContents(real, [{ from: 's1', to: 'h1' }], (boxId) => (boxId === 's1' ? 1 : 30));
    expect(result).toEqual({ kind: 'noRoom' });
  });
});

describe('box names', () => {
  const names: Record<string, string | null> = { h1: 'Favoritos', s1: null, h2: 'Shiny', s2: 'Time' };

  it('swaps the names and drops the ones back to their real name', () => {
    const renames = swapBoxNames([{ from: 's1', to: 'h1' }], {}, (boxId) => names[boxId]);
    expect(renames).toEqual({ s1: 'Favoritos', h1: null });
    expect(swapBoxNames([{ from: 's1', to: 'h1' }], renames, (boxId) => names[boxId])).toEqual({});
  });

  it('applies renames to boxes', () => {
    const boxes = [
      { id: 'h1', name: 'Favoritos' },
      { id: 'h2', name: 'Shiny' },
    ];
    expect(applyRenames(boxes, { h1: null })).toEqual([
      { id: 'h1', name: null },
      { id: 'h2', name: 'Shiny' },
    ]);
  });
});

describe('summarizeSession', () => {
  it('counts where each Pokémon goes', () => {
    const moves = [
      { id: 'a', from: { box: 'h1', slot: 0 }, to: { box: 's1', slot: 0 } },
      { id: 'c', from: { box: 's1', slot: 0 }, to: { box: 'h1', slot: 0 } },
      { id: 'b', from: { box: 'h1', slot: 1 }, to: { box: 'h2', slot: 1 } },
    ];
    expect(summarizeSession(moves, new Set(['s1', 's2']))).toEqual({
      toSave: 1,
      toStorage: 1,
      withinStorage: 1,
      withinSave: 0,
    });
  });
});
