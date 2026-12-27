import { type PokedataEvolutionCondition, type PokedataEvolutionNode } from '@/domain/pokedata';

export type EvolutionLineNode = {
  speciesId: number;
  pokemonId: number | null;
  conditions: PokedataEvolutionCondition[];
  children: EvolutionLineNode[];
};

type Key = string;

const keyOf = (speciesId: number, pokemonId: number | null): Key => `${speciesId}:${pokemonId ?? ''}`;

export function evolutionLines(root: PokedataEvolutionNode | null): EvolutionLineNode[] {
  if (!root) return [];
  const nodes = new Map<Key, { speciesId: number; pokemonId: number | null }>();
  const edges = new Map<Key, Map<Key, PokedataEvolutionCondition[]>>();
  const incoming = new Set<Key>();

  const addEdge = (
    from: { speciesId: number; pokemonId: number | null },
    to: { speciesId: number; pokemonId: number | null },
    condition: PokedataEvolutionCondition | null,
  ) => {
    const fromKey = keyOf(from.speciesId, from.pokemonId);
    const toKey = keyOf(to.speciesId, to.pokemonId);
    if (!nodes.has(fromKey)) nodes.set(fromKey, from);
    if (!nodes.has(toKey)) nodes.set(toKey, to);
    incoming.add(toKey);
    const targets = edges.get(fromKey) ?? new Map<Key, PokedataEvolutionCondition[]>();
    const conditions = targets.get(toKey) ?? [];
    if (condition) conditions.push(condition);
    targets.set(toKey, conditions);
    edges.set(fromKey, targets);
  };

  const walk = (node: PokedataEvolutionNode) => {
    for (const child of node.evolvesTo) {
      if (child.conditions.length === 0)
        addEdge(
          { speciesId: node.speciesId, pokemonId: null },
          { speciesId: child.speciesId, pokemonId: null },
          null,
        );
      for (const condition of child.conditions)
        addEdge(
          { speciesId: node.speciesId, pokemonId: condition.fromPokemon ?? null },
          { speciesId: child.speciesId, pokemonId: condition.toPokemon ?? null },
          condition,
        );
      walk(child);
    }
  };
  walk(root);

  const build = (key: Key, conditions: PokedataEvolutionCondition[], seen: Set<Key>): EvolutionLineNode => {
    const node = nodes.get(key)!;
    const next = new Set(seen).add(key);
    const children = [...(edges.get(key) ?? new Map<Key, PokedataEvolutionCondition[]>()).entries()]
      .filter(([childKey]) => !next.has(childKey))
      .map(([childKey, childConditions]) => build(childKey, childConditions, next));
    return { ...node, conditions, children };
  };

  return [...nodes.keys()]
    .filter((key) => !incoming.has(key))
    .sort((a, b) => Number(nodes.get(a)!.pokemonId !== null) - Number(nodes.get(b)!.pokemonId !== null))
    .map((key) => build(key, [], new Set()));
}
