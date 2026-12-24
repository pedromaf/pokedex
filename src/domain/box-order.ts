export type BoxMoveMode = 'swap' | 'reorder';

function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

export function moveBoxes(
  order: readonly string[],
  selected: readonly string[],
  anchorId: string,
  target: number,
  mode: BoxMoveMode,
): string[] | null {
  const chosen = new Set(selected);
  const anchor = order.indexOf(anchorId);
  if (anchor < 0 || !chosen.has(anchorId) || target < 0 || target >= order.length) return null;
  const positions = order.flatMap((id, index) => (chosen.has(id) ? [index] : []));
  if (positions.length !== chosen.size) return null;

  const next = mode === 'reorder' ? reorder(order, chosen, target) : swap(order, positions, anchor, target);
  return next && !sameOrder(next, order) ? next : null;
}

function reorder(order: readonly string[], chosen: ReadonlySet<string>, target: number): string[] {
  const moving = order.filter((id) => chosen.has(id));
  const rest = order.filter((id) => !chosen.has(id));
  const at = Math.min(target, rest.length);
  return [...rest.slice(0, at), ...moving, ...rest.slice(at)];
}

function swap(order: readonly string[], positions: number[], anchor: number, target: number): string[] | null {
  const shift = target - anchor;
  const destinations = positions.map((position) => position + shift);
  if (destinations.some((position) => position < 0 || position >= order.length)) return null;

  const sources = new Set(positions);
  const landing = new Set(destinations);
  const displaced = destinations.filter((position) => !sources.has(position)).sort((a, b) => a - b);
  const vacated = positions.filter((position) => !landing.has(position)).sort((a, b) => a - b);

  const next = [...order];
  positions.forEach((position, index) => {
    next[destinations[index]] = order[position];
  });
  displaced.forEach((position, index) => {
    next[vacated[index]] = order[position];
  });
  return next;
}
