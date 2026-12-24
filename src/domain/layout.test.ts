import { describe, expect, it } from 'vitest';

import { applyMove, boxFill, boxSlots, findAt, type Placed } from './layout';

const pokemon: Placed[] = [
  { id: 'pikachu', boxId: 'home-1', slot: 0 },
  { id: 'eevee', boxId: 'home-1', slot: 1 },
  { id: 'bulbasaur', boxId: 'bank-1', slot: 0 },
  { id: 'loose', boxId: null, slot: null },
];

describe('applyMove', () => {
  it('moves to an empty slot', () => {
    const moved = applyMove(pokemon, 'pikachu', { boxId: 'home-2', slot: 4 });
    expect(findAt(moved, { boxId: 'home-2', slot: 4 })?.id).toBe('pikachu');
    expect(findAt(moved, { boxId: 'home-1', slot: 0 })).toBeUndefined();
  });

  it('swaps with the occupant', () => {
    const moved = applyMove(pokemon, 'pikachu', { boxId: 'home-1', slot: 1 });
    expect(findAt(moved, { boxId: 'home-1', slot: 1 })?.id).toBe('pikachu');
    expect(findAt(moved, { boxId: 'home-1', slot: 0 })?.id).toBe('eevee');
  });

  it('unboxes when there is no target', () => {
    const moved = applyMove(pokemon, 'eevee', null);
    expect(moved.find((entry) => entry.id === 'eevee')).toEqual({ id: 'eevee', boxId: null, slot: null });
  });

  it('leaves the layout alone when an unboxed Pokémon targets an occupied slot', () => {
    expect(applyMove(pokemon, 'loose', { boxId: 'home-1', slot: 0 })).toEqual(pokemon);
  });

  it('does not mutate the input', () => {
    const copy = structuredClone(pokemon);
    applyMove(pokemon, 'pikachu', { boxId: 'home-1', slot: 1 });
    expect(pokemon).toEqual(copy);
  });
});

describe('boxSlots and boxFill', () => {
  it('lays a box out slot by slot', () => {
    const slots = boxSlots(pokemon, 'home-1', 30);
    expect(slots).toHaveLength(30);
    expect(slots[0]?.id).toBe('pikachu');
    expect(slots[1]?.id).toBe('eevee');
    expect(slots[2]).toBeNull();
  });

  it('counts Pokémon per box', () => {
    expect(boxFill(pokemon)).toEqual(
      new Map([
        ['home-1', 2],
        ['bank-1', 1],
      ]),
    );
  });
});
