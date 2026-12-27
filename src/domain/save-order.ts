type Ordered = { lastOpenedAt: string; createdAt: string };

export function sortSavesByRecent<T extends Ordered>(saves: readonly T[]): T[] {
  return [...saves].sort(
    (a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt) || b.createdAt.localeCompare(a.createdAt),
  );
}
