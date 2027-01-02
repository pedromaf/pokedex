export type TrainerPair = { name: string | null; id: string | null };

export function trainerIdOwner(pairs: Iterable<TrainerPair>, id: string): string | null {
  if (id === '') return null;
  for (const pair of pairs) if (pair.id === id && pair.name !== null) return pair.name.trim();
  return null;
}

export function trainerIdConflict(pairs: Iterable<TrainerPair>, name: string, id: string): string | null {
  const trimmed = name.trim();
  if (id === '' || trimmed === '') return null;
  for (const pair of pairs) {
    if (pair.id === id && pair.name !== null && pair.name.trim() !== trimmed) return pair.name.trim();
  }
  return null;
}

export type TrainerFill = { before: string } | null;

export function fillTrainerName(
  pairs: Iterable<TrainerPair>,
  id: string,
  name: string,
  fill: TrainerFill,
): { name: string; fill: TrainerFill } {
  const base = fill ? fill.before : name;
  const owner = trainerIdOwner(pairs, id);
  if (owner !== null && owner !== base.trim()) return { name: owner, fill: { before: base } };
  return { name: base, fill: null };
}
