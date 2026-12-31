import { type PokedataEncounter } from '@/domain/pokedata';

export type EncounterRow = {
  location: string;
  method: string;
  minLevel: number;
  maxLevel: number;
  chance: number;
  conditions: string[];
};

export function groupEncounters(encounters: readonly PokedataEncounter[]): EncounterRow[] {
  const rows = new Map<string, EncounterRow>();
  for (const [location, method, minLevel, maxLevel, chance, condition] of encounters) {
    const key = [location, method, minLevel, maxLevel, chance].join('|');
    const row = rows.get(key) ?? { location, method, minLevel, maxLevel, chance, conditions: [] };
    if (condition && !row.conditions.includes(condition)) row.conditions.push(condition);
    rows.set(key, row);
  }
  return [...rows.values()];
}

export type LocationGroup = { location: string; rows: EncounterRow[] };

export function groupByLocation(rows: readonly EncounterRow[]): LocationGroup[] {
  const groups = new Map<string, EncounterRow[]>();
  for (const row of rows) groups.set(row.location, [...(groups.get(row.location) ?? []), row]);
  return [...groups].map(([location, entries]) => ({ location, rows: entries }));
}
