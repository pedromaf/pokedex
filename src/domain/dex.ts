export type DexStatus = 'seen' | 'caught';

export type EntryStatus = DexStatus | 'none';

export type FormProgress = {
  status: DexStatus;
  shinyCaught: boolean;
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

export type DexFilter = 'all' | 'missing' | 'incompleteForms';

export type Count = {
  done: number;
  total: number;
};

export type DexProgress = {
  seen: Count;
  caught: Count;
  forms: Count;
  shinyForms: Count;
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

export function entryStatus(entry: DexEntry, progress: ProgressMap): EntryStatus {
  let status: EntryStatus = 'none';
  for (const formId of entry.formIds) {
    const form = progress.get(formId);
    if (form?.status === 'caught') return 'caught';
    if (form?.status === 'seen') status = 'seen';
  }
  return status;
}

export function caughtForms(entry: DexEntry, progress: ProgressMap): Count {
  return {
    done: entry.formIds.filter((formId) => progress.get(formId)?.status === 'caught').length,
    total: entry.formIds.length,
  };
}

export function hasShinyCaught(entry: DexEntry, progress: ProgressMap): boolean {
  return entry.formIds.some((formId) => progress.get(formId)?.shinyCaught === true);
}

export function dexProgress(entries: readonly DexEntry[], progress: ProgressMap): DexProgress {
  const result: DexProgress = {
    seen: { done: 0, total: entries.length },
    caught: { done: 0, total: entries.length },
    forms: { done: 0, total: 0 },
    shinyForms: { done: 0, total: 0 },
  };
  for (const entry of entries) {
    const status = entryStatus(entry, progress);
    if (status !== 'none') result.seen.done += 1;
    if (status === 'caught') result.caught.done += 1;
    for (const formId of entry.formIds) {
      const form = progress.get(formId);
      result.forms.total += 1;
      result.shinyForms.total += 1;
      if (form?.status === 'caught') result.forms.done += 1;
      if (form?.shinyCaught) result.shinyForms.done += 1;
    }
  }
  return result;
}

export function filterEntries(entries: readonly DexEntry[], progress: ProgressMap, filter: DexFilter): DexEntry[] {
  switch (filter) {
    case 'all':
      return [...entries];
    case 'missing':
      return entries.filter((entry) => entryStatus(entry, progress) !== 'caught');
    case 'incompleteForms':
      return entries.filter((entry) => {
        const forms = caughtForms(entry, progress);
        return forms.total > 1 && forms.done < forms.total;
      });
  }
}

export function nextQuickProgress(current: FormProgress | undefined): FormProgress | null {
  if (!current) return { status: 'seen', shinyCaught: false };
  if (current.status === 'seen') return { status: 'caught', shinyCaught: false };
  return null;
}

export function withShiny(current: FormProgress | undefined, shinyCaught: boolean): FormProgress | null {
  if (shinyCaught) return { status: 'caught', shinyCaught: true };
  return current ? { ...current, shinyCaught: false } : null;
}

export type FormChange = {
  formId: number;
  progress: FormProgress | null;
};

export function toggleEntryStatus(
  entry: DexEntry,
  progress: ProgressMap,
  target: DexStatus,
): FormChange[] | null {
  const status = entryStatus(entry, progress);
  const marked = entry.formIds.filter((formId) =>
    target === 'seen' ? progress.has(formId) : progress.get(formId)?.status === 'caught',
  );
  const active = target === 'seen' ? status !== 'none' : status === 'caught';

  if (!active) {
    const formId = entry.formIds.find((id) => progress.get(id)?.status === 'seen') ?? entry.formIds[0];
    return [{ formId, progress: { status: target, shinyCaught: false } }];
  }
  if (marked.length !== 1) return null;
  const next: FormProgress | null = target === 'seen' ? null : { status: 'seen', shinyCaught: false };
  return [{ formId: marked[0], progress: next }];
}
