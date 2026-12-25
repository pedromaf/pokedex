import { describe, expect, it } from 'vitest';

import { type PokedataCommon } from '../../domain/pokedata';

import { moveSections } from './moves';

const common = {
  moves: {
    1: ['Pound', 1, 'physical', 40, 35, 100],
    2: ['Thunderbolt', 13, 'special', 90, 15, 100],
    3: ['Growl', 1, 'status', null, 40, 100],
    4: ['Surf', 11, 'special', 90, 15, 100],
    5: ['Volt Tackle', 13, 'physical', 120, 15, 100],
  },
  machines: { 7: { 2: 'TM24', 4: 'HM03', 1: 'TM100' } },
} as unknown as PokedataCommon;

describe('moveSections', () => {
  it('splits the learnset by method and sorts each section', () => {
    const sections = moveSections(
      [
        [3, 1, 5],
        [1, 1, 1],
        [1, 1, 1],
        [2, 4, 0],
        [4, 4, 0],
        [1, 4, 0],
        [5, 2, 0],
        [4, 3, 0],
        [3, 13, 0],
        [2, 12, 0],
      ],
      common,
      7,
    );
    expect(sections.levelUp.map((row) => [row.level, row.name])).toEqual([
      [1, 'Pound'],
      [5, 'Growl'],
    ]);
    expect(sections.machine.map((row) => row.machine)).toEqual(['TM24', 'TM100', 'HM03']);
    expect(sections.egg.map((row) => row.name)).toEqual(['Volt Tackle']);
    expect(sections.tutor.map((row) => row.name)).toEqual(['Surf']);
    expect(sections.reminder.map((row) => row.name)).toEqual(['Growl']);
    expect(sections.train.map((row) => row.name)).toEqual(['Thunderbolt']);
  });
});
