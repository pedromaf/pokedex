import { matchesSearch, normalizeSearch } from './search';

export type BoxFilter = {
  text: string;
  speciesId: number | null;
  formId: number | null;
  shiny: boolean | null;
  gender: string | null;
  ballId: number | null;
  originGameId: number | null;
  alpha: boolean;
  gmax: boolean;
  levelMin: number | null;
  levelMax: number | null;
};

export const EMPTY_FILTER: BoxFilter = {
  text: '',
  speciesId: null,
  formId: null,
  shiny: null,
  gender: null,
  ballId: null,
  originGameId: null,
  alpha: false,
  gmax: false,
  levelMin: null,
  levelMax: null,
};

export type SearchablePokemon = {
  id: string;
  formId: number;
  gender: string | null;
  isShiny: boolean;
  level: number | null;
  isAlpha: boolean;
  hasGigantamax: boolean;
  ballId: number | null;
  originGameId: number | null;
  otName: string | null;
  otId: string | null;
  nickname: string | null;
  boxId: string | null;
  slot: number | null;
};

export type SearchFacts = {
  speciesOf: (formId: number) => number | undefined;
  nameOf: (formId: number) => string;
};

export type SearchResult<T extends SearchablePokemon> = {
  pokemon: T;
  boxIndex: number;
  slot: number;
};

export type StorageSearch<T extends SearchablePokemon> = {
  matches: ReadonlySet<string>;
  results: SearchResult<T>[];
  perBox: ReadonlyMap<string, number>;
};

export function countActiveFilters(filter: BoxFilter): number {
  return [
    filter.speciesId !== null,
    filter.formId !== null,
    filter.shiny !== null,
    filter.gender !== null,
    filter.ballId !== null,
    filter.originGameId !== null,
    filter.alpha,
    filter.gmax,
    filter.levelMin !== null || filter.levelMax !== null,
  ].filter(Boolean).length;
}

export function isFilterActive(filter: BoxFilter): boolean {
  return normalizeSearch(filter.text) !== '' || countActiveFilters(filter) > 0;
}

function matchesText(text: string, pokemon: SearchablePokemon, facts: SearchFacts): boolean {
  const query = normalizeSearch(text);
  if (!query) return true;
  const speciesId = facts.speciesOf(pokemon.formId);
  if (matchesSearch(text, facts.nameOf(pokemon.formId), speciesId === undefined ? [] : [speciesId]))
    return true;
  if (pokemon.otId !== null && normalizeSearch(pokemon.otId) === query) return true;
  return [pokemon.nickname, pokemon.otName].some(
    (value) => value !== null && normalizeSearch(value).includes(query),
  );
}

export function matchesBoxFilter(pokemon: SearchablePokemon, filter: BoxFilter, facts: SearchFacts): boolean {
  if (filter.formId !== null && pokemon.formId !== filter.formId) return false;
  if (filter.speciesId !== null && facts.speciesOf(pokemon.formId) !== filter.speciesId) return false;
  if (filter.shiny !== null && pokemon.isShiny !== filter.shiny) return false;
  if (filter.gender !== null && pokemon.gender !== filter.gender) return false;
  if (filter.ballId !== null && pokemon.ballId !== filter.ballId) return false;
  if (filter.originGameId !== null && pokemon.originGameId !== filter.originGameId) return false;
  if (filter.alpha && !pokemon.isAlpha) return false;
  if (filter.gmax && !pokemon.hasGigantamax) return false;
  if (filter.levelMin !== null && (pokemon.level === null || pokemon.level < filter.levelMin)) return false;
  if (filter.levelMax !== null && (pokemon.level === null || pokemon.level > filter.levelMax)) return false;
  return matchesText(filter.text, pokemon, facts);
}

export function searchStorage<T extends SearchablePokemon>(
  boxes: readonly { id: string }[],
  pokemon: readonly T[],
  filter: BoxFilter,
  facts: SearchFacts,
): StorageSearch<T> {
  const boxIndex = new Map(boxes.map((box, index) => [box.id, index] as const));
  const results: SearchResult<T>[] = [];
  for (const entry of pokemon) {
    const index = entry.boxId === null ? undefined : boxIndex.get(entry.boxId);
    if (index === undefined || entry.slot === null) continue;
    if (matchesBoxFilter(entry, filter, facts))
      results.push({ pokemon: entry, boxIndex: index, slot: entry.slot });
  }
  results.sort((a, b) => a.boxIndex - b.boxIndex || a.slot - b.slot);
  const perBox = new Map<string, number>();
  for (const result of results) {
    const boxId = boxes[result.boxIndex].id;
    perBox.set(boxId, (perBox.get(boxId) ?? 0) + 1);
  }
  return { matches: new Set(results.map((result) => result.pokemon.id)), results, perBox };
}
