export type DexRecord = 'registered' | 'stored';

export type Registration = {
  id: string;
  formId: number;
  isShiny: boolean;
  originGameId: number | null;
};

export type FormSet = Pick<ReadonlySet<number>, 'has'>;

export function parseDexRecord(value: string | undefined, fallback: DexRecord): DexRecord {
  return value === 'registered' || value === 'stored' ? value : fallback;
}

export function registeredForms(
  registrations: Iterable<Registration>,
  shiny: boolean,
  stored: Iterable<number> = [],
): Set<number> {
  const forms = new Set(stored);
  for (const row of registrations) if (row.isShiny === shiny) forms.add(row.formId);
  return forms;
}

export function formRegistrationIds(
  registrations: Iterable<Registration>,
  formId: number,
  shiny: boolean,
): string[] {
  const ids: string[] = [];
  for (const row of registrations) if (row.formId === formId && row.isShiny === shiny) ids.push(row.id);
  return ids;
}
