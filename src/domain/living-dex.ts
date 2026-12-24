import { type Count, type DexEntry } from './dex';

export type LivingDexMode = 'normal' | 'shiny';

export type LivingDexFilter = 'all' | 'missing' | 'incomplete';

export const OPTIONAL_FORM_KINDS = ['regional', 'gender', 'alternate', 'cosmetic', 'held_item'] as const;

export type OptionalFormKind = (typeof OPTIONAL_FORM_KINDS)[number];

export type LivingForm = {
  id: number;
  speciesId: number;
  kind: string;
  isStorable: boolean;
  shinyAvailable?: boolean;
};

export type LivingSpecimen = {
  id: string;
  formId: number;
  isShiny: boolean;
  countsForLivingDex: boolean;
  boxId: string | null;
  slot: number | null;
};

export type LivingDexProgress = {
  species: Count;
  forms: Count;
};

export function livingDexEntries(
  forms: Iterable<LivingForm>,
  kinds: ReadonlySet<string>,
  formOrder: (formId: number) => number,
  mode: LivingDexMode = 'normal',
): DexEntry[] {
  const bySpecies = new Map<number, DexEntry>();
  for (const form of forms) {
    if (!form.isStorable || (form.kind !== 'default' && !kinds.has(form.kind))) continue;
    if (mode === 'shiny' && form.shinyAvailable === false) continue;
    const entry = bySpecies.get(form.speciesId);
    if (entry) entry.formIds.push(form.id);
    else
      bySpecies.set(form.speciesId, {
        speciesId: form.speciesId,
        entryNumber: form.speciesId,
        formIds: [form.id],
      });
  }
  const entries = [...bySpecies.values()];
  for (const entry of entries) entry.formIds.sort((a, b) => formOrder(a) - formOrder(b));
  return entries.sort((a, b) => a.entryNumber - b.entryNumber);
}

export function obtainedForms<T extends LivingSpecimen>(
  pokemon: readonly T[],
  mode: LivingDexMode,
): Map<number, T> {
  const obtained = new Map<number, T>();
  for (const entry of pokemon) {
    if (!entry.countsForLivingDex || entry.isShiny !== (mode === 'shiny')) continue;
    const current = obtained.get(entry.formId);
    if (!current || (current.boxId === null && entry.boxId !== null)) obtained.set(entry.formId, entry);
  }
  return obtained;
}

export function livingEntryCount(entry: DexEntry, obtained: ReadonlyMap<number, unknown>): Count {
  return { done: entry.formIds.filter((formId) => obtained.has(formId)).length, total: entry.formIds.length };
}

export function livingDexProgress(
  entries: readonly DexEntry[],
  obtained: ReadonlyMap<number, unknown>,
): LivingDexProgress {
  const progress: LivingDexProgress = {
    species: { done: 0, total: entries.length },
    forms: { done: 0, total: 0 },
  };
  for (const entry of entries) {
    const count = livingEntryCount(entry, obtained);
    progress.forms.done += count.done;
    progress.forms.total += count.total;
    if (count.done === count.total) progress.species.done += 1;
  }
  return progress;
}

export function filterLivingEntries(
  entries: readonly DexEntry[],
  obtained: ReadonlyMap<number, unknown>,
  filter: LivingDexFilter,
): DexEntry[] {
  if (filter === 'all') return [...entries];
  return entries.filter((entry) => {
    const count = livingEntryCount(entry, obtained);
    if (filter === 'missing') return count.done < count.total;
    return count.done > 0 && count.done < count.total;
  });
}
