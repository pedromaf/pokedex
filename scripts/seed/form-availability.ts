import { type FormKind } from './classify.ts';
import { type ShowdownSpecies } from './showdown.ts';

export type FormRef = {
  id: number;
  speciesId: number;
  formSlug: string | null;
  kind: FormKind;
  isDefault: boolean;
  isStorable: boolean;
};

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function unique<T>(items: T[]): T | undefined {
  return items.length === 1 ? items[0] : undefined;
}

function matchForme(forme: string, candidates: FormRef[]): FormRef | undefined {
  const target = normalize(forme);
  const named = candidates.filter((form) => form.formSlug !== null);
  const slugOf = (form: FormRef) => normalize(form.formSlug ?? '');

  return (
    unique(named.filter((form) => slugOf(form) === target)) ??
    unique(named.filter((form) => slugOf(form).startsWith(target))) ??
    unique(named.filter((form) => target.startsWith(slugOf(form))))
  );
}

export function matchShowdownIds(forms: FormRef[], showdown: ShowdownSpecies[]): Map<number, string> {
  const storableBySpecies = new Map<number, FormRef[]>();
  for (const form of forms) {
    if (!form.isStorable) continue;
    const list = storableBySpecies.get(form.speciesId) ?? [];
    list.push(form);
    storableBySpecies.set(form.speciesId, list);
  }

  const showdownIdByForm = new Map<number, string>();
  for (const entry of showdown) {
    const candidates = storableBySpecies.get(entry.num) ?? [];
    const form = entry.forme
      ? matchForme(entry.forme, candidates)
      : candidates.find((candidate) => candidate.isDefault);
    if (form && !showdownIdByForm.has(form.id)) showdownIdByForm.set(form.id, entry.id);
  }
  return showdownIdByForm;
}

export function availableForms(
  speciesForms: FormRef[],
  showdownIdByForm: Map<number, string>,
  available: Set<string>,
): FormRef[] {
  const defaultForm = speciesForms.find((form) => form.isDefault);
  const defaultId = defaultForm ? showdownIdByForm.get(defaultForm.id) : undefined;
  const defaultAvailable = defaultId !== undefined && available.has(defaultId);

  const bySlug = new Map(speciesForms.map((form) => [form.formSlug, form]));

  const isAvailable = (form: FormRef): boolean => {
    if (!form.isStorable) return false;
    const showdownId = showdownIdByForm.get(form.id);
    if (showdownId !== undefined) return available.has(showdownId);
    const baseSlug = form.formSlug?.endsWith('-female') ? form.formSlug.slice(0, -'-female'.length) : undefined;
    const base = baseSlug ? bySlug.get(baseSlug) : undefined;
    if (base) return isAvailable(base);
    if (form.kind === 'regional') return false;
    return defaultAvailable;
  };

  return speciesForms.filter(isAvailable);
}

export function introducedForms(
  speciesForms: FormRef[],
  introducedOrder: (form: FormRef) => number,
  versionGroupOrder: number,
): FormRef[] {
  return speciesForms.filter(
    (form) => form.isStorable && (form.isDefault || introducedOrder(form) <= versionGroupOrder),
  );
}
