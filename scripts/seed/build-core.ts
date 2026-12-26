import { classifyForm, type FormOverrides } from './classify.ts';
import { type CsvRow } from './csv.ts';
import { ENGLISH_LANGUAGE_ID, type PokeApiData } from './pokeapi.ts';
import { type SqlRow } from './sql.ts';

export type VersionGroupOverrides = {
  names: Record<string, string>;
  parents: Record<string, string>;
  homeCompatible: string[];
  bankIncompatible: string[];
  gameNames: Record<string, string>;
  noSaves: string[];
  noSaveGames: string[];
  excluded: string[];
  shortNames: Record<string, string>;
  extraVersionGroups: ExtraVersionGroup[];
  extraGames: ExtraGame[];
  platforms: Record<string, string>;
  boxLayouts: Record<string, [number, number]>;
  receivesTransfers: string[];
};

const DEFAULT_BOX_LAYOUT: [number, number] = [32, 30];

export type ExtraVersionGroup = {
  id: number;
  slug: string;
  name: string;
  generationId: number;
  sortOrder: number;
  homeCompatible: boolean;
  bankCompatible: boolean;
};

export type ExtraGame = {
  id: number;
  slug: string;
  name: string;
  versionGroup: string;
  sortOrder: number;
  platform: string;
  receivesTransfers?: boolean;
};

export type CoreSeed = {
  regions: SqlRow[];
  generations: SqlRow[];
  versionGroups: SqlRow[];
  games: SqlRow[];
  species: SqlRow[];
  forms: SqlRow[];
};

export const GENERATED_FEMALE_FORM_ID_OFFSET = 100000;
export const GENERATED_REGIONAL_FEMALE_FORM_ID_OFFSET = 200000;

const MAX_BANK_GENERATION = 7;
const FIRST_GENDER_DIFFERENCE_VERSION_GROUP = 'diamond-pearl';

function int(value: string | undefined): number {
  const parsed = Number(value);
  if (value === undefined || value === '' || !Number.isInteger(parsed)) {
    throw new Error(`Expected an integer, got "${value}"`);
  }
  return parsed;
}

function nullableInt(value: string | undefined): number | null {
  return value === undefined || value === '' ? null : int(value);
}

function flag(value: string | undefined): boolean {
  return value === '1';
}

function titleCase(slug: string): string {
  return slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function indexBy(rows: CsvRow[], key: string): Map<string, CsvRow> {
  return new Map(rows.map((row) => [row[key], row]));
}

function englishNames(rows: CsvRow[], idKey: string, nameKey: string): Map<string, string> {
  return new Map(
    rows
      .filter((row) => row.local_language_id === ENGLISH_LANGUAGE_ID && row[nameKey] !== '')
      .map((row) => [row[idKey], row[nameKey]]),
  );
}

function required<T>(value: T | undefined, message: string): T {
  if (value === undefined) throw new Error(message);
  return value;
}

export function buildCore(
  data: PokeApiData,
  formOverrides: FormOverrides,
  versionGroupOverrides: VersionGroupOverrides,
): CoreSeed {
  const regions = data.regions.map((row) => ({
    id: int(row.id),
    slug: row.identifier,
    name: titleCase(row.identifier),
  }));
  const regionIdBySlug = new Map(regions.map((region) => [region.slug, region.id]));

  const generations = data.generations.map((row) => ({
    id: int(row.id),
    slug: row.identifier,
    main_region_id: nullableInt(row.main_region_id),
  }));

  const versionNames = englishNames(data.version_names, 'version_id', 'name');
  const versionsByGroup = new Map<string, CsvRow[]>();
  for (const version of data.versions) {
    const list = versionsByGroup.get(version.version_group_id) ?? [];
    list.push(version);
    versionsByGroup.set(version.version_group_id, list);
  }

  const versionGroupIdBySlug = new Map(data.version_groups.map((row) => [row.identifier, int(row.id)]));
  const versionGroupRows = new Map(data.version_groups.map((row) => [row.identifier, row]));

  for (const [child, parent] of Object.entries(versionGroupOverrides.parents)) {
    required(versionGroupIdBySlug.get(child), `Unknown DLC version group ${child}`);
    required(versionGroupIdBySlug.get(parent), `Unknown parent version group ${parent}`);
  }

  const excludedGroups = new Set(versionGroupOverrides.excluded);
  const includedGroups = data.version_groups.filter((row) => !excludedGroups.has(row.identifier));
  const versionGroups = includedGroups.map((row) => {
    const slug = row.identifier;
    const parentSlug = versionGroupOverrides.parents[slug] ?? null;
    const rootSlug = parentSlug ?? slug;
    const generationId = int(row.generation_id);
    const name =
      versionGroupOverrides.names[slug] ??
      (versionsByGroup.get(row.id) ?? [])
        .map((version) => required(versionNames.get(version.id), `Missing name for version ${version.identifier}`))
        .join(' / ');
    const rootGeneration = int(required(versionGroupRows.get(rootSlug), `Unknown ${rootSlug}`).generation_id);

    return {
      id: int(row.id),
      slug,
      name,
      generation_id: generationId,
      parent_id: parentSlug ? required(versionGroupIdBySlug.get(parentSlug), parentSlug) : null,
      sort_order: int(row.order),
      home_compatible: versionGroupOverrides.homeCompatible.includes(rootSlug),
      bank_compatible:
        parentSlug === null &&
        rootGeneration <= MAX_BANK_GENERATION &&
        !versionGroupOverrides.bankIncompatible.includes(slug),
      supports_saves: parentSlug === null && !versionGroupOverrides.noSaves.includes(slug),
      short_name: required(versionGroupOverrides.shortNames[slug], `Missing short name for ${slug}`),
    };
  });
  for (const extra of versionGroupOverrides.extraVersionGroups) {
    versionGroups.push({
      id: extra.id,
      slug: extra.slug,
      name: extra.name,
      generation_id: extra.generationId,
      parent_id: null,
      sort_order: extra.sortOrder,
      home_compatible: extra.homeCompatible,
      bank_compatible: extra.bankCompatible,
      supports_saves: !versionGroupOverrides.noSaves.includes(extra.slug),
      short_name: required(versionGroupOverrides.shortNames[extra.slug], `Missing short name for ${extra.slug}`),
    });
  }
  const versionGroupById = new Map(versionGroups.map((group) => [group.id, group]));

  const gameTraits = (versionGroupSlug: string, platform?: string, receives?: boolean) => {
    const [boxCount, slotsPerBox] = versionGroupOverrides.boxLayouts[versionGroupSlug] ?? DEFAULT_BOX_LAYOUT;
    return {
      platform:
        platform ??
        required(versionGroupOverrides.platforms[versionGroupSlug], `Missing platform for ${versionGroupSlug}`),
      box_count: boxCount,
      slots_per_box: slotsPerBox,
      receives_transfers: receives ?? versionGroupOverrides.receivesTransfers.includes(versionGroupSlug),
    };
  };
  const games = data.versions
    .filter((row) => versionGroupById.get(int(row.version_group_id))?.parent_id === null)
    .map((row) => ({
      id: int(row.id),
      slug: row.identifier,
      name:
        versionGroupOverrides.gameNames[row.identifier] ??
        required(versionNames.get(row.id), `Missing name for version ${row.identifier}`),
      version_group_id: int(row.version_group_id),
      sort_order: int(row.id),
      ...gameTraits(String(versionGroupById.get(int(row.version_group_id))?.slug)),
      supports_saves:
        versionGroupById.get(int(row.version_group_id))?.supports_saves === true &&
        !versionGroupOverrides.noSaveGames.includes(row.identifier),
    }));
  for (const extra of versionGroupOverrides.extraGames) {
    const versionGroup = required(
      versionGroups.find((group) => group.slug === extra.versionGroup),
      `Unknown version group ${extra.versionGroup}`,
    );
    games.push({
      id: extra.id,
      slug: extra.slug,
      name: extra.name,
      version_group_id: versionGroup.id,
      sort_order: extra.sortOrder,
      ...gameTraits(String(versionGroup.slug), extra.platform, extra.receivesTransfers),
      supports_saves: versionGroup.supports_saves && !versionGroupOverrides.noSaveGames.includes(extra.slug),
    });
  }

  const speciesNames = englishNames(data.pokemon_species_names, 'pokemon_species_id', 'name');
  const species = data.pokemon_species.map((row) => ({
    id: int(row.id),
    slug: row.identifier,
    name: required(speciesNames.get(row.id), `Missing name for species ${row.identifier}`),
    generation_id: int(row.generation_id),
    gender_rate: int(row.gender_rate),
    has_gender_differences: flag(row.has_gender_differences),
    is_legendary: flag(row.is_legendary),
    is_mythical: flag(row.is_mythical),
  }));
  const speciesById = new Map(species.map((entry) => [String(entry.id), entry]));

  const pokemonById = indexBy(data.pokemon, 'id');
  const formNames = new Map(
    data.pokemon_form_names
      .filter((row) => row.local_language_id === ENGLISH_LANGUAGE_ID)
      .map((row) => [row.pokemon_form_id, row]),
  );

  const speciesIdOfForm = (form: CsvRow) =>
    required(pokemonById.get(form.pokemon_id), `Unknown pokemon ${form.pokemon_id}`).species_id;

  const speciesWithFemaleForm = new Set(
    data.pokemon_forms.filter((form) => form.form_identifier === 'female').map(speciesIdOfForm),
  );
  const speciesNeedingFemaleForm = new Set(
    species
      .filter((entry) => entry.has_gender_differences && !speciesWithFemaleForm.has(String(entry.id)))
      .map((entry) => String(entry.id)),
  );

  const forms: SqlRow[] = [];
  const defaultFormBySpecies = new Map<string, SqlRow>();

  for (const row of data.pokemon_forms) {
    const pokemon = required(pokemonById.get(row.pokemon_id), `Unknown pokemon ${row.pokemon_id}`);
    const speciesId = pokemon.species_id;
    const speciesEntry = required(speciesById.get(speciesId), `Unknown species ${speciesId}`);
    const isSpeciesDefault = flag(pokemon.is_default) && flag(row.is_default);
    const hasOwnPokemon = !flag(pokemon.is_default);
    const classification = classifyForm(
      {
        slug: row.identifier,
        formSlug: row.form_identifier,
        isSpeciesDefault,
        hasOwnPokemon,
        isBattleOnly: flag(row.is_battle_only),
        isMega: flag(row.is_mega),
        speciesHasFemaleForm: speciesWithFemaleForm.has(speciesId) || speciesNeedingFemaleForm.has(speciesId),
      },
      formOverrides,
    );
    const names = formNames.get(row.id);
    const baseFormName =
      formOverrides.formNames?.[row.identifier] ?? (names?.form_name || (classification.gender === 'male' ? 'Male' : null));
    const regionalMale = classification.kind === 'regional' && classification.gender === 'male';
    const formName = regionalMale ? `${baseFormName} (Male)` : baseFormName;

    const form: SqlRow = {
      id: int(row.id),
      species_id: int(speciesId),
      slug: row.identifier,
      form_slug: row.form_identifier || null,
      name: names?.pokemon_name || speciesEntry.name,
      form_name: formName,
      kind: classification.kind,
      region_id: classification.regionSlug
        ? required(regionIdBySlug.get(classification.regionSlug), `Unknown region ${classification.regionSlug}`)
        : null,
      gender: classification.gender,
      is_default: isSpeciesDefault,
      is_storable: classification.isStorable,
      introduced_in_version_group_id: int(row.introduced_in_version_group_id),
      pokemon_id: int(row.pokemon_id),
      sprite_female: classification.kind === 'gender' && !hasOwnPokemon,
      shiny_available: !formOverrides.noShiny.includes(row.identifier),
      sort_order: int(row.order) * 10,
    };
    forms.push(form);
    if (isSpeciesDefault) defaultFormBySpecies.set(speciesId, form);
  }

  const genderDifferenceStart = required(
    versionGroupById.get(required(versionGroupIdBySlug.get(FIRST_GENDER_DIFFERENCE_VERSION_GROUP), 'diamond-pearl')),
    'diamond-pearl',
  );

  for (const speciesId of speciesNeedingFemaleForm) {
    const speciesEntry = required(speciesById.get(speciesId), speciesId);
    const defaultForm = required(defaultFormBySpecies.get(speciesId), `No default form for species ${speciesId}`);
    const introducedIn = required(
      versionGroupById.get(defaultForm.introduced_in_version_group_id as number),
      `Unknown version group for ${defaultForm.slug}`,
    );
    const introducedInId =
      introducedIn.sort_order < genderDifferenceStart.sort_order ? genderDifferenceStart.id : introducedIn.id;

    forms.push({
      id: GENERATED_FEMALE_FORM_ID_OFFSET + speciesEntry.id,
      species_id: speciesEntry.id,
      slug: `${speciesEntry.slug}-female`,
      form_slug: 'female',
      name: speciesEntry.name,
      form_name: 'Female',
      kind: 'gender',
      region_id: null,
      gender: 'female',
      is_default: false,
      is_storable: true,
      introduced_in_version_group_id: introducedInId,
      pokemon_id: defaultForm.pokemon_id,
      sprite_female: true,
      shiny_available: true,
      sort_order: (defaultForm.sort_order as number) + 5,
    });
  }

  for (const slug of formOverrides.femaleRegional) {
    const regional = required(
      forms.find((form) => form.slug === slug && form.kind === 'regional'),
      `Unknown regional form ${slug}`,
    );
    forms.push({
      ...regional,
      id: GENERATED_REGIONAL_FEMALE_FORM_ID_OFFSET + (regional.id as number),
      slug: `${slug}-female`,
      form_slug: `${regional.form_slug as string}-female`,
      form_name: `${String(regional.form_name).replace(/ \(Male\)$/, '')} (Female)`,
      kind: 'gender',
      gender: 'female',
      is_default: false,
      sprite_female: true,
      sort_order: (regional.sort_order as number) + 5,
    });
  }

  for (const entry of species) {
    if (!defaultFormBySpecies.has(String(entry.id))) throw new Error(`Species ${entry.slug} has no default form`);
  }

  forms.sort((a, b) => (a.sort_order as number) - (b.sort_order as number) || (a.id as number) - (b.id as number));

  return { regions, generations, versionGroups, games, species, forms };
}
