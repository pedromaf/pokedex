import { describe, expect, it } from 'vitest';

import { parseAvailableIds, parseShowdownPokedex } from './showdown.ts';

const pokedex = `export const Pokedex: import('../sim/dex-species').SpeciesDataTable = {
\twooper: {
\t\tnum: 194,
\t\tname: "Wooper",
\t\tbaseStats: { hp: 55, atk: 45 },
\t\tcosmeticFormes: ["Wooper-Test"],
\t},
\twooperpaldea: {
\t\tnum: 194,
\t\tname: "Wooper-Paldea",
\t\tbaseSpecies: "Wooper",
\t\tforme: "Paldea",
\t},
\tmissingno: {
\t\tnum: 0,
\t\tname: "MissingNo.",
\t},
};
`;

const formats = `export const FormatsData = {
\twooper: {
\t\ttier: "LC",
\t},
\twooperpaldea: {
\t\tisNonstandard: "Past",
\t\ttier: "Illegal",
\t},
\tmeowthalola: {
\t\tisNonstandard: null,
\t},
\tempty: {},
};
`;

describe('parseShowdownPokedex', () => {
  it('reads species ids, numbers and formes, skipping non-positive numbers', () => {
    expect(parseShowdownPokedex(pokedex)).toEqual([
      { id: 'wooper', num: 194, baseSpecies: null, forme: null },
      { id: 'wooperpaldea', num: 194, baseSpecies: 'Wooper', forme: 'Paldea' },
    ]);
  });
});

describe('parseAvailableIds', () => {
  it('keeps entries that are not marked nonstandard', () => {
    expect([...parseAvailableIds(formats)].sort()).toEqual(['empty', 'meowthalola', 'wooper']);
  });
});
