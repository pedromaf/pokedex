import { toFormRef } from './build-pokedexes.ts';
import { availableForms, type FormRef, introducedForms, matchShowdownIds } from './form-availability.ts';
import { type ShowdownData, type ShowdownGame } from './showdown.ts';
import { type SqlRow } from './sql.ts';

export const OPEN_VERSION_GROUPS: ReadonlySet<string> = new Set(['pokemon-go', 'champions']);

export type GameFormsInput = {
  versionGroups: SqlRow[];
  games: SqlRow[];
  species: SqlRow[];
  forms: SqlRow[];
  pokedexes: SqlRow[];
  entryForms: SqlRow[];
  showdownGames: ReadonlyMap<string, ShowdownGame>;
  showdown: ShowdownData;
};

export function buildGameForms(input: GameFormsInput): SqlRow[] {
  const formRefs = input.forms.map(toFormRef);
  const showdownIdByForm = matchShowdownIds(formRefs, input.showdown.species);
  const generationOfSpecies = new Map(
    input.species.map((row) => [row.id as number, row.generation_id as number]),
  );
  const groupOrder = new Map(input.versionGroups.map((row) => [row.id as number, row.sort_order as number]));
  const introducedOrder = new Map(
    input.forms.map((row) => [
      row.id as number,
      groupOrder.get(row.introduced_in_version_group_id as number) ?? Number.POSITIVE_INFINITY,
    ]),
  );
  const formsBySpecies = new Map<number, FormRef[]>();
  for (const form of formRefs) {
    const list = formsBySpecies.get(form.speciesId) ?? [];
    list.push(form);
    formsBySpecies.set(form.speciesId, list);
  }
  const dexGroupOf = new Map(
    input.pokedexes.map((row) => [row.id as number, row.version_group_id as number]),
  );
  const groupsWithGames = new Set(input.games.map((row) => row.version_group_id as number));

  const rows: SqlRow[] = [];
  for (const group of input.versionGroups) {
    const groupId = group.id as number;
    const slug = group.slug as string;
    if (!groupsWithGames.has(groupId) || OPEN_VERSION_GROUPS.has(slug)) continue;

    const showdownGame = input.showdownGames.get(slug);
    const available = showdownGame ? input.showdown.available[showdownGame] : null;
    const generation = group.generation_id as number;
    const order = group.sort_order as number;
    const selected = new Set<number>();

    for (const [speciesId, speciesForms] of formsBySpecies) {
      const forms = available
        ? availableForms(speciesForms, showdownIdByForm, available)
        : (generationOfSpecies.get(speciesId) ?? Number.POSITIVE_INFINITY) <= generation
          ? introducedForms(speciesForms, (form) => introducedOrder.get(form.id) ?? Infinity, order)
          : [];
      for (const form of forms) selected.add(form.id);
    }
    for (const row of input.entryForms) {
      if (dexGroupOf.get(row.pokedex_id as number) === groupId) selected.add(row.form_id as number);
    }

    for (const formId of [...selected].sort((a, b) => a - b)) {
      rows.push({ version_group_id: groupId, form_id: formId });
    }
  }
  return rows;
}
