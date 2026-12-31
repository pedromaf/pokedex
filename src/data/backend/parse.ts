import type { DraftPlacement } from '../../domain/sandbox';
import type { BoxRenames, SessionMove } from '../../domain/transfer-session';

type Entry = Record<string, unknown>;

function isEntry(value: unknown): value is Entry {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSlot(value: unknown): value is { box: string; slot: number } {
  return isEntry(value) && typeof value.box === 'string' && typeof value.slot === 'number';
}

export function toMoves(value: unknown): SessionMove[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (!isEntry(entry) || typeof entry.id !== 'string' || !isSlot(entry.from) || !isSlot(entry.to))
      return [];
    return [
      {
        id: entry.id,
        from: { box: entry.from.box, slot: entry.from.slot },
        to: { box: entry.to.box, slot: entry.to.slot },
      },
    ];
  });
}

export function toRenames(value: unknown): BoxRenames {
  if (!isEntry(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([boxId, name]) =>
      typeof name === 'string' || name === null ? [[boxId, name]] : [],
    ),
  );
}

export function isPlacement(value: unknown): value is DraftPlacement {
  return (
    isEntry(value) &&
    typeof value.id === 'string' &&
    typeof value.box === 'string' &&
    typeof value.slot === 'number'
  );
}

export function toPlacements(value: unknown): DraftPlacement[] {
  return Array.isArray(value) ? value.filter(isPlacement) : [];
}
