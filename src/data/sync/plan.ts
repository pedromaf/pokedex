export type SyncSummary = { saves: number; pokemon: number; progress: number };

export type SyncPlan = 'nothing' | 'upload' | 'download' | 'choose';

type Entry = Record<string, unknown>;

function list(value: unknown): Entry[] {
  return Array.isArray(value)
    ? value.filter((item): item is Entry => typeof item === 'object' && item !== null)
    : [];
}

export function backupSummary(backup: unknown): SyncSummary {
  const root = typeof backup === 'object' && backup !== null ? (backup as Entry) : {};
  const saves = list(root.saves);
  return {
    saves: saves.length,
    pokemon: list(root.pokemon).length,
    progress: saves.reduce(
      (total, save) => total + list(save.progress).length + list(save.megaProgress).length,
      0,
    ),
  };
}

export function isEmptySummary(summary: SyncSummary): boolean {
  return summary.saves === 0 && summary.pokemon === 0 && summary.progress === 0;
}

export function planSync(device: SyncSummary, server: SyncSummary): SyncPlan {
  if (isEmptySummary(device) && isEmptySummary(server)) return 'nothing';
  if (isEmptySummary(server)) return 'upload';
  if (isEmptySummary(device)) return 'download';
  return 'choose';
}
