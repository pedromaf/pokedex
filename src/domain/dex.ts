export type DexStatus = 'seen' | 'caught';

export type EntryStatus = DexStatus | 'none';

export type DexMode = 'normal' | 'shiny';

export type FormProgress = {
  status: DexStatus | null;
  shinyStatus: DexStatus | null;
};

export type ProgressMap = ReadonlyMap<number, FormProgress>;

export type EntryFormRow = {
  speciesId: number;
  formId: number;
  entryNumber: number;
};

export type DexEntry = {
  speciesId: number;
  entryNumber: number;
  formIds: number[];
};

export type DexFilter = 'all' | 'caught' | 'seen' | 'missing' | 'incompleteForms';

export type Count = {
  done: number;
  total: number;
};

export type DexProgress = {
  seen: Count;
  caught: Count;
  forms: Count;
};

export function groupFormsBySpecies(rows: readonly EntryFormRow[], formOrder: (formId: number) => number): DexEntry[] {
  const bySpecies = new Map<number, DexEntry>();
  for (const row of rows) {
    const entry = bySpecies.get(row.speciesId);
    if (entry) {
      if (!entry.formIds.includes(row.formId)) entry.formIds.push(row.formId);
    } else {
      bySpecies.set(row.speciesId, { speciesId: row.speciesId, entryNumber: row.entryNumber, formIds: [row.formId] });
    }
  }
  const entries = [...bySpecies.values()];
  for (const entry of entries) entry.formIds.sort((a, b) => formOrder(a) - formOrder(b));
  return entries.sort((a, b) => a.entryNumber - b.entryNumber);
}

export function combineDexEntries(dexes: readonly (readonly DexEntry[])[], formOrder: (formId: number) => number): DexEntry[] {
  const bySpecies = new Map<number, DexEntry>();
  for (const dex of dexes) {
    for (const entry of dex) {
      const existing = bySpecies.get(entry.speciesId);
      if (existing) {
        for (const formId of entry.formIds) {
          if (!existing.formIds.includes(formId)) existing.formIds.push(formId);
        }
      } else {
        bySpecies.set(entry.speciesId, { ...entry, entryNumber: bySpecies.size + 1, formIds: [...entry.formIds] });
      }
    }
  }
  const entries = [...bySpecies.values()];
  for (const entry of entries) entry.formIds.sort((a, b) => formOrder(a) - formOrder(b));
  return entries;
}

export function modeStatus(progress: FormProgress | undefined, mode: DexMode): DexStatus | null {
  if (!progress) return null;
  return mode === 'shiny' ? progress.shinyStatus : progress.status;
}

export function withModeStatus(
  current: FormProgress | undefined,
  mode: DexMode,
  status: DexStatus | null,
): FormProgress | null {
  const next: FormProgress = {
    status: mode === 'normal' ? status : (current?.status ?? null),
    shinyStatus: mode === 'shiny' ? status : (current?.shinyStatus ?? null),
  };
  return next.status === null && next.shinyStatus === null ? null : next;
}

export function shinyEntries(entries: readonly DexEntry[], shinyAvailable: (formId: number) => boolean): DexEntry[] {
  return entries.flatMap((entry) => {
    const formIds = entry.formIds.filter(shinyAvailable);
    if (formIds.length === 0) return [];
    return formIds.length === entry.formIds.length ? [entry] : [{ ...entry, formIds }];
  });
}

export function entryStatus(entry: DexEntry, progress: ProgressMap, mode: DexMode): EntryStatus {
  let status: EntryStatus = 'none';
  for (const formId of entry.formIds) {
    const form = modeStatus(progress.get(formId), mode);
    if (form === 'caught') return 'caught';
    if (form === 'seen') status = 'seen';
  }
  return status;
}

export function caughtForms(entry: DexEntry, progress: ProgressMap, mode: DexMode): Count {
  return {
    done: entry.formIds.filter((formId) => modeStatus(progress.get(formId), mode) === 'caught').length,
    total: entry.formIds.length,
  };
}

export function dexProgress(entries: readonly DexEntry[], progress: ProgressMap, mode: DexMode): DexProgress {
  const result: DexProgress = {
    seen: { done: 0, total: entries.length },
    caught: { done: 0, total: entries.length },
    forms: { done: 0, total: 0 },
  };
  for (const entry of entries) {
    const status = entryStatus(entry, progress, mode);
    if (status !== 'none') result.seen.done += 1;
    if (status === 'caught') result.caught.done += 1;
    const forms = caughtForms(entry, progress, mode);
    result.forms.total += forms.total;
    result.forms.done += forms.done;
  }
  return result;
}

export function filterEntries(
  entries: readonly DexEntry[],
  progress: ProgressMap,
  filter: DexFilter,
  mode: DexMode,
): DexEntry[] {
  switch (filter) {
    case 'all':
      return [...entries];
    case 'caught':
      return entries.filter((entry) => entryStatus(entry, progress, mode) === 'caught');
    case 'seen':
      return entries.filter((entry) => entryStatus(entry, progress, mode) === 'seen');
    case 'missing':
      return entries.filter((entry) => entryStatus(entry, progress, mode) !== 'caught');
    case 'incompleteForms':
      return entries.filter((entry) => {
        const forms = caughtForms(entry, progress, mode);
        return forms.total > 1 && forms.done < forms.total;
      });
  }
}

export function nextQuickProgress(current: FormProgress | undefined, mode: DexMode): FormProgress | null {
  const status = modeStatus(current, mode);
  return withModeStatus(current, mode, status === null ? 'seen' : status === 'seen' ? 'caught' : null);
}

export type FormChange = {
  formId: number;
  progress: FormProgress | null;
};

export function toggleEntryStatus(
  entry: DexEntry,
  progress: ProgressMap,
  target: DexStatus,
  mode: DexMode,
): FormChange[] | null {
  const status = entryStatus(entry, progress, mode);
  const marked = entry.formIds.filter((formId) => {
    const form = modeStatus(progress.get(formId), mode);
    return target === 'seen' ? form !== null : form === 'caught';
  });
  const active = target === 'seen' ? status !== 'none' : status === 'caught';

  if (!active) {
    const formId = entry.formIds.find((id) => modeStatus(progress.get(id), mode) === 'seen') ?? entry.formIds[0];
    return [{ formId, progress: withModeStatus(progress.get(formId), mode, target) }];
  }
  if (marked.length !== 1) return null;
  const formId = marked[0];
  return [{ formId, progress: withModeStatus(progress.get(formId), mode, target === 'seen' ? null : 'seen') }];
}

export type BulkAction = 'markSeen' | 'markCaught' | 'unmarkSeen' | 'unmarkCaught';

export const BULK_ACTIONS: readonly BulkAction[] = ['markSeen', 'unmarkSeen', 'markCaught', 'unmarkCaught'];

function bulkStatus(action: BulkAction, status: DexStatus | null): DexStatus | null | undefined {
  switch (action) {
    case 'markSeen':
      return status === null ? 'seen' : undefined;
    case 'markCaught':
      return status === 'caught' ? undefined : 'caught';
    case 'unmarkSeen':
      return status === null ? undefined : null;
    case 'unmarkCaught':
      return status === 'caught' ? 'seen' : undefined;
  }
}

export type BulkResult = {
  changes: FormChange[];
  species: number;
};

export function bulkProgress(
  entries: readonly DexEntry[],
  progress: ProgressMap,
  mode: DexMode,
  action: BulkAction,
): BulkResult {
  const changes: FormChange[] = [];
  let species = 0;
  for (const entry of entries) {
    let changed = false;
    for (const formId of entry.formIds) {
      const current = progress.get(formId);
      const next = bulkStatus(action, modeStatus(current, mode));
      if (next === undefined) continue;
      changes.push({ formId, progress: withModeStatus(current, mode, next) });
      changed = true;
    }
    if (changed) species += 1;
  }
  return { changes, species };
}

export type MirrorAction = 'mirrorAdd' | 'mirrorExact';

export const MIRROR_ACTIONS: readonly MirrorAction[] = ['mirrorAdd', 'mirrorExact'];

export function mirrorProgress(
  entries: readonly DexEntry[],
  progress: ProgressMap,
  stored: ProgressMap,
  mode: DexMode,
  action: MirrorAction,
): BulkResult {
  const changes: FormChange[] = [];
  let species = 0;
  for (const entry of entries) {
    let changed = false;
    for (const formId of entry.formIds) {
      const current = progress.get(formId);
      const status = modeStatus(current, mode);
      const boxed = modeStatus(stored.get(formId), mode) === 'caught';
      const next = boxed ? 'caught' : action === 'mirrorExact' ? null : status;
      if (next === status) continue;
      changes.push({ formId, progress: withModeStatus(current, mode, next) });
      changed = true;
    }
    if (changed) species += 1;
  }
  return { changes, species };
}

export function storedProgress(pokemon: Iterable<{ formId: number; isShiny: boolean }>): ProgressMap {
  const progress = new Map<number, FormProgress>();
  for (const entry of pokemon) {
    const current = progress.get(entry.formId) ?? { status: null, shinyStatus: null };
    progress.set(
      entry.formId,
      entry.isShiny ? { ...current, shinyStatus: 'caught' } : { ...current, status: 'caught' },
    );
  }
  return progress;
}
