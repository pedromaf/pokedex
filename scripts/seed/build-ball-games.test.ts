import { describe, expect, it } from 'vitest';

import { buildBallGames } from './build-ball-games.ts';

const groups = [
  { id: 24, slug: 'legends-arceus' },
  { id: 25, slug: 'scarlet-violet' },
];
const balls = [
  { id: 4, slug: 'poke-ball' },
  { id: 1, slug: 'master-ball' },
  { id: 2219, slug: 'lastrange-ball' },
  { id: 2220, slug: 'lapoke-ball' },
];

describe('buildBallGames', () => {
  it('lists the balls of each game and its substitute', () => {
    expect(
      buildBallGames(
        {
          sets: { hisui: ['master-ball', 'lapoke-ball'], paldea: ['poke-ball', 'master-ball', 'poke-ball'] },
          versionGroups: {
            'legends-arceus': { balls: 'hisui', substitute: 'lastrange-ball' },
            'scarlet-violet': { balls: 'paldea' },
          },
        },
        groups,
        balls,
      ),
    ).toEqual({
      gameBalls: [
        { version_group_id: 24, ball_id: 1 },
        { version_group_id: 24, ball_id: 2220 },
        { version_group_id: 25, ball_id: 4 },
        { version_group_id: 25, ball_id: 1 },
      ],
      substitutes: [{ versionGroupId: 24, ballId: 2219 }],
    });
  });

  it('fails on unknown balls, sets and games', () => {
    const build = (
      versionGroups: Record<string, { balls: string; substitute?: string }>,
      set = ['poke-ball'],
    ) => buildBallGames({ sets: { main: set }, versionGroups }, groups, balls);
    expect(() => build({ 'scarlet-violet': { balls: 'main' } }, ['cool-ball'])).toThrow(
      'Unknown ball cool-ball',
    );
    expect(() => build({ 'scarlet-violet': { balls: 'other' } })).toThrow('Unknown ball set other');
    expect(() => build({ colosseum: { balls: 'main' } })).toThrow('Unknown version group colosseum');
  });
});
