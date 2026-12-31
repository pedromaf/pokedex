import { describe, expect, it } from 'vitest';

import { type PokedataEvolutionCondition, type PokedataEvolutionNode } from '../../domain/pokedata';
import { type EvolutionLineNode, evolutionLines } from './evolution-lines';

const node = (
  speciesId: number,
  conditions: PokedataEvolutionCondition[],
  evolvesTo: PokedataEvolutionNode[] = [],
): PokedataEvolutionNode => ({ speciesId, conditions, evolvesTo });

type Shape = { id: string; children: Shape[] };

const shape = (line: EvolutionLineNode): Shape => ({
  id: line.pokemonId === null ? String(line.speciesId) : `${line.speciesId}/${line.pokemonId}`,
  children: line.children.map(shape),
});

describe('evolutionLines', () => {
  it('returns nothing without an evolution tree', () => {
    expect(evolutionLines(null)).toEqual([]);
    expect(evolutionLines(node(1, []))).toEqual([]);
  });

  it('keeps branches as siblings', () => {
    const tree = node(935, [], [node(936, [{ trigger: 'use-item' }]), node(937, [{ trigger: 'use-item' }])]);
    expect(evolutionLines(tree).map(shape)).toEqual([
      {
        id: '935',
        children: [
          { id: '936', children: [] },
          { id: '937', children: [] },
        ],
      },
    ]);
  });

  it('splits regional forms into their own diagram', () => {
    const tree = node(
      79,
      [],
      [
        node(80, [
          { trigger: 'level-up', minLevel: 37 },
          { trigger: 'use-item', fromPokemon: 10164, toPokemon: 10165 },
        ]),
        node(199, [{ trigger: 'trade' }, { trigger: 'use-item', fromPokemon: 10164, toPokemon: 10172 }]),
      ],
    );
    const lines = evolutionLines(tree);
    expect(lines.map(shape)).toEqual([
      {
        id: '79',
        children: [
          { id: '80', children: [] },
          { id: '199', children: [] },
        ],
      },
      {
        id: '79/10164',
        children: [
          { id: '80/10165', children: [] },
          { id: '199/10172', children: [] },
        ],
      },
    ]);
    expect(lines[0].children[0].conditions).toEqual([{ trigger: 'level-up', minLevel: 37 }]);
    expect(lines[1].children[1].conditions).toEqual([
      { trigger: 'use-item', fromPokemon: 10164, toPokemon: 10172 },
    ]);
  });

  it('nests a regional branch inside the default line', () => {
    const tree = node(
      439,
      [],
      [
        node(
          122,
          [{ trigger: 'level-up' }, { trigger: 'level-up', toPokemon: 10168, region: 'Galar' }],
          [node(866, [{ trigger: 'level-up', fromPokemon: 10168 }])],
        ),
      ],
    );
    expect(evolutionLines(tree).map(shape)).toEqual([
      {
        id: '439',
        children: [
          { id: '122', children: [] },
          { id: '122/10168', children: [{ id: '866', children: [] }] },
        ],
      },
    ]);
  });

  it('merges conditions that lead to the same form', () => {
    const tree = node(
      155,
      [],
      [node(156, [{ trigger: 'level-up' }, { trigger: 'level-up', region: 'Hisui' }])],
    );
    const [line] = evolutionLines(tree);
    expect(line.children).toHaveLength(1);
    expect(line.children[0].conditions).toHaveLength(2);
  });

  it('follows a regional line through later stages', () => {
    const tree = node(
      263,
      [],
      [
        node(
          264,
          [{ trigger: 'level-up' }, { trigger: 'level-up', fromPokemon: 10174, toPokemon: 10175 }],
          [node(862, [{ trigger: 'level-up', fromPokemon: 10175 }])],
        ),
      ],
    );
    expect(evolutionLines(tree).map(shape)).toEqual([
      { id: '263', children: [{ id: '264', children: [] }] },
      { id: '263/10174', children: [{ id: '264/10175', children: [{ id: '862', children: [] }] }] },
    ]);
  });
});
