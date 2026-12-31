import { describe, expect, it } from 'vitest';

import { type PokedataCommon } from '../../domain/pokedata';
import { defenseGroups, eggSteps, entryGenerations, statRange } from './detail-data';

const common = {
  types: {
    1: { slug: 'normal', name: 'Normal' },
    5: { slug: 'ground', name: 'Ground' },
    8: { slug: 'ghost', name: 'Ghost' },
    9: { slug: 'steel', name: 'Steel' },
    10: { slug: 'fire', name: 'Fire' },
    13: { slug: 'electric', name: 'Electric' },
    10001: { slug: 'unknown', name: 'Unknown' },
  },
  efficacy: {
    5: { 13: 200 },
    8: { 1: 0 },
    9: { 13: 50 },
    13: { 13: 50 },
  },
  versions: {
    1: { name: 'Red', versionGroupId: 1, generationId: 1 },
    2: { name: 'Blue', versionGroupId: 1, generationId: 1 },
    17: { name: 'Diamond', versionGroupId: 8, generationId: 4 },
    18: { name: 'Pearl', versionGroupId: 8, generationId: 4 },
    44: { name: 'Legends: Z-A', versionGroupId: 30, generationId: 9 },
  },
} as unknown as PokedataCommon;

describe('statRange', () => {
  it('computes HP at level 100 with no and full investment', () => {
    expect(statRange(0, 55)).toEqual({ min: 220, max: 314 });
  });

  it('keeps Shedinja at 1 HP', () => {
    expect(statRange(0, 1)).toEqual({ min: 1, max: 1 });
  });

  it('applies the nature to the other stats', () => {
    expect(statRange(1, 40)).toEqual({ min: 76, max: 196 });
    expect(statRange(4, 45)).toEqual({ min: 85, max: 207 });
  });
});

describe('eggSteps', () => {
  it('counts 257 steps per cycle', () => {
    expect(eggSteps(20)).toBe(5140);
  });
});

describe('defenseGroups', () => {
  it('splits attack types by the damage they deal', () => {
    const groups = defenseGroups(common, [13]);
    expect(groups.weak.map(({ slug, factor }) => [slug, factor])).toEqual([['ground', 2]]);
    expect(groups.resist.map(({ slug }) => slug)).toEqual(['steel', 'electric']);
    expect(groups.normal.map(({ slug }) => slug)).toEqual(['normal', 'ghost', 'fire']);
    expect(groups.immune).toEqual([]);
  });

  it('lists immunities apart', () => {
    expect(defenseGroups(common, [1]).immune.map(({ slug }) => slug)).toEqual(['ghost']);
  });
});

describe('entryGenerations', () => {
  it('groups entries by generation, newest first, joining versions with the same text', () => {
    const generations = entryGenerations(
      [
        [1, 'Old text'],
        [2, 'Old text'],
        [17, 'Same text'],
        [18, 'Same text'],
        [44, 'New text'],
      ],
      common,
    );
    expect(generations).toEqual([
      { generationId: 9, entries: [{ text: 'New text', versionIds: [44] }] },
      { generationId: 4, entries: [{ text: 'Same text', versionIds: [17, 18] }] },
      { generationId: 1, entries: [{ text: 'Old text', versionIds: [1, 2] }] },
    ]);
  });
});
