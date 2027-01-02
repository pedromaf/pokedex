import { describe, expect, it } from 'vitest';

import { countedInSaveDex } from './save-dex';

const paldea = 1;
const kitakami = 2;
const scarlet = 10;
const violet = 11;
const sword = 20;
const sameGame = (gameId: number) => gameId === scarlet || gameId === violet;

const own = { id: 'own', originGameId: scarlet, originPokedexId: paldea };
const traded = { id: 'traded', originGameId: violet, originPokedexId: paldea };
const transferred = { id: 'transferred', originGameId: sword, originPokedexId: paldea };
const unknown = { id: 'unknown', originGameId: null, originPokedexId: paldea };
const teal = { id: 'teal', originGameId: scarlet, originPokedexId: kitakami };
const all = [own, traded, transferred, unknown, teal];

const ids = (list: { id: string }[]) => list.map((entry) => entry.id);

describe('countedInSaveDex', () => {
  it('counts Pokémon from other games when allowed', () => {
    expect(ids(countedInSaveDex(all, paldea, { otherGames: true, everyDex: false }, sameGame))).toEqual([
      'own',
      'traded',
      'transferred',
      'unknown',
    ]);
  });

  it('keeps only the save game and its pair when other games are left out', () => {
    expect(ids(countedInSaveDex(all, paldea, { otherGames: false, everyDex: false }, sameGame))).toEqual([
      'own',
      'traded',
      'unknown',
    ]);
  });

  it('counts only the origin dex', () => {
    expect(ids(countedInSaveDex(all, kitakami, { otherGames: true, everyDex: false }, sameGame))).toEqual([
      'teal',
    ]);
  });

  it('counts every Pokémon of the save in every dex when asked', () => {
    expect(ids(countedInSaveDex(all, kitakami, { otherGames: false, everyDex: true }, sameGame))).toEqual([
      'own',
      'traded',
      'unknown',
      'teal',
    ]);
  });
});
