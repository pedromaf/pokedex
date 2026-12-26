import { type FormKind } from './classify.ts';
import { availableForms, type FormRef, introducedForms, matchShowdownIds } from './form-availability.ts';
import { type PokeApiData } from './pokeapi.ts';
import { type ShowdownData, type ShowdownGame } from './showdown.ts';
import { type SqlRow } from './sql.ts';

export type PokedexConfig = {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  versionGroup: string;
  dlcVersionGroup?: string;
  showdownGame?: ShowdownGame;
  source?: { pokedexId: number; maxEntryNumber: number };
};

export type PokedexSeed = {
  pokedexes: SqlRow[];
  entries: SqlRow[];
  entryForms: SqlRow[];
  warnings: string[];
};

export function toFormRef(row: SqlRow): FormRef {
  return {
    id: row.id as number,
    speciesId: row.species_id as number,
    formSlug: row.form_slug as string | null,
    kind: row.kind as FormKind,
    isDefault: row.is_default as boolean,
    isStorable: row.is_storable as boolean,
  };
}

export function buildPokedexes(
  data: PokeApiData,
  configs: PokedexConfig[],
  versionGroups: SqlRow[],
  forms: SqlRow[],
  showdown: ShowdownData,
): PokedexSeed {
  const versionGroupIdBySlug = new Map(versionGroups.map((group) => [group.slug as string, group.id as number]));
  const versionGroupId = (slug: string) => {
    const id = versionGroupIdBySlug.get(slug);
    if (id === undefined) throw new Error(`Unknown version group ${slug}`);
    return id;
  };

  const formRefs = forms.map(toFormRef);
  const versionGroupOrder = new Map(versionGroups.map((group) => [group.id as number, group.sort_order as number]));
  const introducedOrder = new Map(
    forms.map((row) => [
      row.id as number,
      versionGroupOrder.get(row.introduced_in_version_group_id as number) ?? Number.POSITIVE_INFINITY,
    ]),
  );
  const sortOrderByForm = new Map(forms.map((row) => [row.id as number, row.sort_order as number]));
  const formsBySpecies = new Map<number, FormRef[]>();
  for (const form of formRefs) {
    const list = formsBySpecies.get(form.speciesId) ?? [];
    list.push(form);
    formsBySpecies.set(form.speciesId, list);
  }
  for (const list of formsBySpecies.values()) {
    list.sort((a, b) => (sortOrderByForm.get(a.id) ?? 0) - (sortOrderByForm.get(b.id) ?? 0));
  }

  const showdownIdByForm = matchShowdownIds(formRefs, showdown.species);

  const pokedexes: SqlRow[] = [];
  const entries: SqlRow[] = [];
  const entryForms: SqlRow[] = [];
  const warnings: string[] = [];

  configs.forEach((config, index) => {
    pokedexes.push({
      id: config.id,
      slug: config.slug,
      name: config.name,
      version_group_id: versionGroupId(config.versionGroup),
      dlc_version_group_id: config.dlcVersionGroup ? versionGroupId(config.dlcVersionGroup) : null,
      sort_order: index,
      short_name: config.shortName,
    });

    const sourceId = String(config.source?.pokedexId ?? config.id);
    const maxEntryNumber = config.source?.maxEntryNumber ?? Number.POSITIVE_INFINITY;
    const dexNumbers = data.pokemon_dex_numbers
      .filter((row) => row.pokedex_id === sourceId && Number(row.pokedex_number) <= maxEntryNumber)
      .sort((a, b) => Number(a.pokedex_number) - Number(b.pokedex_number));

    if (dexNumbers.length === 0) throw new Error(`Pokédex ${config.slug} has no entries`);

    const available = config.showdownGame ? showdown.available[config.showdownGame] : null;
    const groupOrder = versionGroupOrder.get(versionGroupId(config.versionGroup)) ?? 0;

    for (const row of dexNumbers) {
      const speciesId = Number(row.species_id);
      entries.push({ pokedex_id: config.id, species_id: speciesId, entry_number: Number(row.pokedex_number) });

      const speciesForms = formsBySpecies.get(speciesId) ?? [];
      let selected = available
        ? availableForms(speciesForms, showdownIdByForm, available)
        : introducedForms(
            speciesForms,
            (form) => introducedOrder.get(form.id) ?? Number.POSITIVE_INFINITY,
            groupOrder,
          );
      if (selected.length === 0) {
        const fallback = speciesForms.find((form) => form.isDefault);
        if (!fallback) throw new Error(`Species ${speciesId} has no default form`);
        warnings.push(`${config.slug}: no available form for species ${speciesId}, using its default form`);
        selected = [fallback];
      }

      selected.forEach((form, formIndex) => {
        entryForms.push({ pokedex_id: config.id, species_id: speciesId, form_id: form.id, sort_order: formIndex });
      });
    }
  });

  return { pokedexes, entries, entryForms, warnings };
}
