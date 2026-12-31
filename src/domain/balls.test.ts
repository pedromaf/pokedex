import { describe, expect, it } from 'vitest';

import { ballsForGame, defaultBallId, displayedBallId } from './balls';

const POKE = 4;
const MASTER = 1;
const STRANGE = 2219;
const HISUI_POKE = 2220;
const SV = 25;
const PLA = 24;
const RUBY = 5;

const rules = {
  gameBalls: new Map([
    [SV, new Set([POKE, MASTER])],
    [PLA, new Set([MASTER, HISUI_POKE])],
  ]),
  substituteBalls: new Map([
    [SV, STRANGE],
    [PLA, STRANGE],
  ]),
};
const balls = [{ id: POKE }, { id: MASTER }, { id: STRANGE }, { id: HISUI_POKE }];

describe('ballsForGame', () => {
  it('keeps only the balls of the game', () => {
    expect(ballsForGame(balls, rules, SV)).toEqual([{ id: POKE }, { id: MASTER }]);
    expect(ballsForGame(balls, rules, PLA)).toEqual([{ id: MASTER }, { id: HISUI_POKE }]);
  });

  it('keeps the current ball so it is not lost', () => {
    expect(ballsForGame(balls, rules, SV, HISUI_POKE)).toEqual([
      { id: POKE },
      { id: MASTER },
      { id: HISUI_POKE },
    ]);
  });

  it('offers every ball outside a game or for a game without rules', () => {
    expect(ballsForGame(balls, rules, null)).toHaveLength(4);
    expect(ballsForGame(balls, rules, RUBY)).toHaveLength(4);
  });
});

describe('displayedBallId', () => {
  it('shows the substitute when the game lacks the ball', () => {
    expect(displayedBallId(HISUI_POKE, rules, SV)).toBe(STRANGE);
    expect(displayedBallId(POKE, rules, PLA)).toBe(STRANGE);
  });

  it('shows the real ball when the game has it or outside a game', () => {
    expect(displayedBallId(MASTER, rules, SV)).toBe(MASTER);
    expect(displayedBallId(HISUI_POKE, rules, null)).toBe(HISUI_POKE);
    expect(displayedBallId(null, rules, SV)).toBeNull();
  });
});

describe('defaultBallId', () => {
  it('picks the Poké Ball, or nothing when the list lacks it', () => {
    expect(
      defaultBallId([
        { id: 2, slug: 'great-ball' },
        { id: 4, slug: 'poke-ball' },
      ]),
    ).toBe(4);
    expect(defaultBallId([{ id: 2, slug: 'great-ball' }])).toBeNull();
  });
});
