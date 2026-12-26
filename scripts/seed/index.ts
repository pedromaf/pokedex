import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { buildBallGames, type BallGamesConfig } from './build-ball-games.ts';
import { buildBalls } from './build-balls.ts';
import { buildCore, type VersionGroupOverrides } from './build-core.ts';
import { buildGameForms } from './build-game-forms.ts';
import { buildMegaDex, type MegaDexConfig } from './build-mega-dex.ts';
import { buildPokedexes, type PokedexConfig } from './build-pokedexes.ts';
import { type FormOverrides } from './classify.ts';
import { loadPokeApi, POKEAPI_COMMIT } from './pokeapi.ts';
import { loadShowdown, SHOWDOWN_COMMIT, type ShowdownGame } from './showdown.ts';
import { insertStatements, sqlLiteral } from './sql.ts';

const root = join(import.meta.dirname, '..', '..');

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(join(root, path), 'utf8')) as T;
}

async function main() {
  const data = await loadPokeApi();
  const core = buildCore(
    data,
    await readJson<FormOverrides>('data/overrides/forms.json'),
    await readJson<VersionGroupOverrides>('data/overrides/version-groups.json'),
  );

  const balls = buildBalls(data.items, data.item_names);

  const sql = [
    insertStatements('public.regions', core.regions),
    insertStatements('public.generations', core.generations),
    insertStatements('public.version_groups', core.versionGroups),
    insertStatements('public.games', core.games),
    insertStatements('public.species', core.species),
    insertStatements('public.forms', core.forms),
    insertStatements('public.balls', balls),
  ].join('\n');

  const configs = await readJson<PokedexConfig[]>('data/overrides/pokedexes.json');
  const showdown = await loadShowdown();
  const dexes = buildPokedexes(data, configs, core.versionGroups, core.forms, showdown);
  const gameForms = buildGameForms({
    versionGroups: core.versionGroups,
    games: core.games,
    species: core.species,
    forms: core.forms,
    pokedexes: dexes.pokedexes,
    entryForms: dexes.entryForms,
    showdownGames: new Map(
      configs.flatMap((config): [string, ShowdownGame][] =>
        config.showdownGame ? [[config.versionGroup, config.showdownGame]] : [],
      ),
    ),
    showdown,
  });

  const dexSql = [
    insertStatements('public.pokedexes', dexes.pokedexes),
    insertStatements('public.pokedex_entries', dexes.entries),
    insertStatements('public.pokedex_entry_forms', dexes.entryForms),
  ].join('\n');

  const seedsDir = join(root, 'supabase', 'seeds');
  await mkdir(seedsDir, { recursive: true });
  await writeFile(join(seedsDir, '01_reference_core.sql'), sql);
  await writeFile(join(seedsDir, '02_reference_pokedexes.sql'), dexSql);
  await writeFile(
    join(seedsDir, '03_reference_game_forms.sql'),
    insertStatements('public.game_forms', gameForms),
  );
  const megaDex = buildMegaDex(await readJson<MegaDexConfig>('data/overrides/za-mega-dex.json'), core.forms);
  await writeFile(
    join(seedsDir, '04_reference_mega_dex.sql'),
    insertStatements('public.mega_dex_entries', megaDex),
  );

  console.log(`PokeAPI ${POKEAPI_COMMIT.slice(0, 7)}, Showdown ${SHOWDOWN_COMMIT.slice(0, 7)}`);
  for (const [table, rows] of Object.entries(core)) console.log(`${table}: ${rows.length}`);
  console.log(`balls: ${balls.length}`);
  console.log(
    `pokedexes: ${dexes.pokedexes.length}, entries: ${dexes.entries.length}, entry forms: ${dexes.entryForms.length}`,
  );
  const ballGames = buildBallGames(
    await readJson<BallGamesConfig>('data/overrides/ball-games.json'),
    core.versionGroups,
    balls,
  );
  await writeFile(
    join(seedsDir, '05_reference_game_balls.sql'),
    [
      insertStatements('public.game_balls', ballGames.gameBalls),
      ...ballGames.substitutes.map(
        ({ versionGroupId, ballId }) =>
          `update public.version_groups set substitute_ball_id = ${sqlLiteral(ballId)} where id = ${sqlLiteral(versionGroupId)};\n`,
      ),
    ].join('\n'),
  );

  console.log(`game forms: ${gameForms.length}`);
  console.log(`game balls: ${ballGames.gameBalls.length}`);
  console.log(`mega dex: ${megaDex.length}`);
  for (const warning of dexes.warnings) console.warn(`warning: ${warning}`);
}

await main();
