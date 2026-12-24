import { cachedText } from './download.ts';

export const SHOWDOWN_COMMIT = '54ec6f0868122a11932f820f89494ad6acb0f733';

export const showdownGames = {
  letsGo: 'mods/gen7letsgo',
  swordShield: 'mods/gen8',
  brilliantDiamondShiningPearl: 'mods/gen8bdsp',
  legendsArceus: 'mods/gen8legends',
  scarletViolet: '',
  legendsZA: 'mods/gen9legends',
} as const;

export type ShowdownGame = keyof typeof showdownGames;

export type ShowdownSpecies = {
  id: string;
  num: number;
  baseSpecies: string | null;
  forme: string | null;
};

export type ShowdownData = {
  species: ShowdownSpecies[];
  available: Record<ShowdownGame, Set<string>>;
};

const topLevelKey = /^\t([a-z0-9]+): \{(.*)$/;

function topLevelBlocks(source: string): Map<string, string[]> {
  const blocks = new Map<string, string[]>();
  let current: string[] | null = null;

  for (const line of source.split(/\r?\n/)) {
    const match = line.match(topLevelKey);
    if (match) {
      current = [];
      blocks.set(match[1], current);
      if (match[2].trim().startsWith('}')) current = null;
      continue;
    }
    if (current === null) continue;
    if (/^\t\},?$/.test(line)) {
      current = null;
      continue;
    }
    current.push(line);
  }

  return blocks;
}

function field(lines: string[], name: string): string | null {
  const pattern = new RegExp(`^\\t\\t${name}: (.+?),?$`);
  for (const line of lines) {
    const match = line.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function stringValue(raw: string | null): string | null {
  if (raw === null) return null;
  const match = raw.match(/^"(.*)"$/);
  return match ? match[1] : null;
}

export function parseShowdownPokedex(source: string): ShowdownSpecies[] {
  const species: ShowdownSpecies[] = [];
  for (const [id, lines] of topLevelBlocks(source)) {
    const num = Number(field(lines, 'num'));
    if (!Number.isInteger(num) || num <= 0) continue;
    species.push({
      id,
      num,
      baseSpecies: stringValue(field(lines, 'baseSpecies')),
      forme: stringValue(field(lines, 'forme')),
    });
  }
  return species;
}

export function parseAvailableIds(source: string): Set<string> {
  const available = new Set<string>();
  for (const [id, lines] of topLevelBlocks(source)) {
    const nonstandard = field(lines, 'isNonstandard');
    if (nonstandard === null || nonstandard === 'null') available.add(id);
  }
  return available;
}

function rawUrl(path: string): string {
  return `https://raw.githubusercontent.com/smogon/pokemon-showdown/${SHOWDOWN_COMMIT}/data/${path}`;
}

async function loadFile(path: string): Promise<string> {
  return cachedText(`showdown/${SHOWDOWN_COMMIT}/${path}`, rawUrl(path));
}

export async function loadShowdown(): Promise<ShowdownData> {
  const species = parseShowdownPokedex(await loadFile('pokedex.ts'));
  const available = {} as Record<ShowdownGame, Set<string>>;
  for (const [game, dir] of Object.entries(showdownGames) as [ShowdownGame, string][]) {
    const path = dir ? `${dir}/formats-data.ts` : 'formats-data.ts';
    available[game] = parseAvailableIds(await loadFile(path));
  }
  return { species, available };
}
