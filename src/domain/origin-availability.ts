export type OriginAvailability = {
  formGroups: ReadonlyMap<number, ReadonlySet<number>>;
  dexedGroups: ReadonlySet<number>;
  catchable: Readonly<Record<number, readonly number[]>> | null;
};

export type AvailabilityForm = {
  id: number;
  speciesId: number;
  regional: boolean;
};

export const ALPHA_ORIGIN_GROUPS: ReadonlySet<number> = new Set([24, 30]);

export function canOriginateIn(
  form: AvailabilityForm,
  versionGroupId: number,
  data: OriginAvailability,
): boolean {
  if (data.formGroups.get(form.id)?.has(versionGroupId)) return true;
  const catchable = data.catchable?.[versionGroupId];
  if (!form.regional && catchable?.includes(form.speciesId)) return true;
  return !data.dexedGroups.has(versionGroupId) && catchable === undefined;
}
