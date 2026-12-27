import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type {
  DamageClass,
  PokedataCommon,
  PokedataEncounter,
  PokedataEvolutionCondition,
  PokedataEvolutionNode,
  PokedataPokemon,
  PokedataSpecies,
} from '../../src/domain/pokedata.ts';
import { type CsvRow, parseCsv } from '../seed/csv.ts';
import { cachedText } from '../seed/download.ts';
import { ENGLISH_LANGUAGE_ID, POKEAPI_COMMIT } from '../seed/pokeapi.ts';

const tables = [
  'pokemon',
  'pokemon_species',
  'pokemon_species_names',
  'pokemon_stats',
  'pokemon_types',
  'types',
  'type_names',
  'type_efficacy',
  'pokemon_abilities',
  'ability_names',
  'ability_prose',
  'pokemon_evolution',
  'pokemon_forms',
  'regions',
  'evolution_triggers',
  'pokemon_species_flavor_text',
  'pokemon_moves',
  'moves',
  'move_names',
  'move_damage_classes',
  'machines',
  'items',
  'item_names',
  'encounters',
  'encounter_slots',
  'encounter_method_prose',
  'encounter_condition_value_prose',
  'encounter_condition_value_map',
  'location_areas',
  'location_area_prose',
  'location_names',
  'pokemon_egg_groups',
  'egg_group_prose',
  'growth_rate_prose',
  'versions',
  'version_names',
  'version_groups',
] as const;

type Table = (typeof tables)[number];
type Data = Record<Table, CsvRow[]>;

async function loadTables(): Promise<Data> {
  const entries = [];
  for (const table of tables) {
    const text = await cachedText(
      `pokeapi/${POKEAPI_COMMIT}/${table}.csv`,
      `https://raw.githubusercontent.com/PokeAPI/pokeapi/${POKEAPI_COMMIT}/data/v2/csv/${table}.csv`,
    );
    entries.push([table, parseCsv(text)] as const);
  }
  return withoutExcludedGames(Object.fromEntries(entries) as Data);
}

async function withoutExcludedGames(data: Data): Promise<Data> {
  const overrides = JSON.parse(
    await readFile(join(import.meta.dirname, '..', '..', 'data', 'overrides', 'version-groups.json'), 'utf8'),
  ) as { excluded: string[] };
  const groups = new Set(
    data.version_groups.filter((row) => overrides.excluded.includes(row.identifier)).map((row) => row.id),
  );
  const versions = new Set(data.versions.filter((row) => groups.has(row.version_group_id)).map((row) => row.id));
  const kept = (row: CsvRow) =>
    !(row.version_group_id !== undefined && groups.has(row.version_group_id)) &&
    !(row.version_id !== undefined && versions.has(row.version_id));
  return Object.fromEntries(
    Object.entries(data).map(([table, rows]) => [table, table === 'version_groups' ? rows : rows.filter(kept)]),
  ) as Data;
}

const english = (row: CsvRow) => row.local_language_id === ENGLISH_LANGUAGE_ID;
const numberOrNull = (value: string) => (value === '' ? null : Number(value));

function englishNames(rows: CsvRow[], idColumn: string, nameColumn = 'name'): Map<number, string> {
  return new Map(rows.filter(english).map((row) => [Number(row[idColumn]), row[nameColumn]]));
}

function groupRows<K>(rows: CsvRow[], key: (row: CsvRow) => K): Map<K, CsvRow[]> {
  const groups = new Map<K, CsvRow[]>();
  for (const row of rows) {
    const value = key(row);
    const list = groups.get(value);
    if (list) list.push(row);
    else groups.set(value, [row]);
  }
  return groups;
}

function cleanText(text: string): string {
  return text
    .replace(/[\f\n\r­]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildCommon(data: Data): PokedataCommon {
  const typeNames = englishNames(data.type_names, 'type_id');
  const types: PokedataCommon['types'] = {};
  for (const row of data.types) {
    const id = Number(row.id);
    if (id > 10000) continue;
    types[id] = { slug: row.identifier, name: typeNames.get(id) ?? row.identifier };
  }

  const efficacy: PokedataCommon['efficacy'] = {};
  for (const row of data.type_efficacy) {
    const attack = Number(row.damage_type_id);
    (efficacy[attack] ??= {})[Number(row.target_type_id)] = Number(row.damage_factor);
  }

  const moveNames = englishNames(data.move_names, 'move_id');
  const damageClasses = new Map(
    data.move_damage_classes.map((row) => [row.id, row.identifier as DamageClass]),
  );
  const moves: PokedataCommon['moves'] = {};
  for (const row of data.moves) {
    const id = Number(row.id);
    if (id > 10000) continue;
    moves[id] = [
      moveNames.get(id) ?? row.identifier,
      Number(row.type_id),
      damageClasses.get(row.damage_class_id) ?? 'status',
      numberOrNull(row.power),
      numberOrNull(row.pp),
      numberOrNull(row.accuracy),
    ];
  }

  const abilityNames = englishNames(data.ability_names, 'ability_id');
  const abilityEffects = englishNames(data.ability_prose, 'ability_id', 'short_effect');
  const abilities: PokedataCommon['abilities'] = {};
  for (const [id, name] of abilityNames) {
    abilities[id] = { name, effect: cleanText(abilityEffects.get(id) ?? '') };
  }

  const versionNames = englishNames(data.version_names, 'version_id');
  const groupGenerations = new Map(data.version_groups.map((row) => [Number(row.id), Number(row.generation_id)]));
  const versions: PokedataCommon['versions'] = {};
  for (const row of data.versions) {
    const id = Number(row.id);
    versions[id] = {
      name: versionNames.get(id) ?? row.identifier,
      versionGroupId: Number(row.version_group_id),
      generationId: groupGenerations.get(Number(row.version_group_id)) ?? 0,
    };
  }

  const itemIdentifiers = new Map(data.items.map((row) => [row.id, row.identifier]));
  const machines: PokedataCommon['machines'] = {};
  for (const row of data.machines) {
    const label = (itemIdentifiers.get(row.item_id) ?? '').toUpperCase();
    if (!/^(TM|HM|TR)\d+$/.test(label)) continue;
    (machines[Number(row.version_group_id)] ??= {})[Number(row.move_id)] = label;
  }

  return {
    source: POKEAPI_COMMIT,
    types,
    efficacy,
    moves,
    abilities,
    versions,
    machines,
    catchable: buildCatchable(data, versions),
    speciesTypes: {},
    varieties: {},
  };
}

function evolutionConditions(rows: CsvRow[], data: Data, names: NameMaps): PokedataEvolutionCondition[] {
  const triggers = new Map(data.evolution_triggers.map((row) => [row.id, row.identifier]));
  const variety = (formId: string) => {
    const pokemonId = names.formPokemon.get(Number(formId));
    return pokemonId !== undefined && !names.defaultPokemon.has(pokemonId) ? pokemonId : null;
  };
  const seen = new Set<string>();
  const conditions: PokedataEvolutionCondition[] = [];
  for (const row of rows) {
    const condition: PokedataEvolutionCondition = {
      trigger: triggers.get(row.evolution_trigger_id) ?? 'other',
    };
    const set = <K extends keyof PokedataEvolutionCondition>(
      key: K,
      value: PokedataEvolutionCondition[K] | null,
    ) => {
      if (value !== null && value !== undefined && value !== '') condition[key] = value;
    };
    set('minLevel', numberOrNull(row.minimum_level));
    set('item', row.trigger_item_id ? (names.items.get(Number(row.trigger_item_id)) ?? null) : null);
    set('heldItem', row.held_item_id ? (names.items.get(Number(row.held_item_id)) ?? null) : null);
    set('timeOfDay', row.time_of_day || null);
    set('knownMove', row.known_move_id ? (names.moves.get(Number(row.known_move_id)) ?? null) : null);
    set('knownMoveType', numberOrNull(row.known_move_type_id));
    set('minHappiness', numberOrNull(row.minimum_happiness));
    set('minBeauty', numberOrNull(row.minimum_beauty));
    set('minAffection', numberOrNull(row.minimum_affection));
    set('location', row.location_id ? (names.locations.get(Number(row.location_id)) ?? null) : null);
    set('gender', row.gender_id === '1' ? 'female' : row.gender_id === '2' ? 'male' : null);
    set('needsRain', row.needs_overworld_rain === '1' ? true : null);
    set('upsideDown', row.turn_upside_down === '1' ? true : null);
    set('tradeSpecies', numberOrNull(row.trade_species_id));
    set('partySpecies', numberOrNull(row.party_species_id));
    set('partyType', numberOrNull(row.party_type_id));
    set('relativeStats', numberOrNull(row.relative_physical_stats));
    set('usedMove', row.used_move_id ? (names.moves.get(Number(row.used_move_id)) ?? null) : null);
    set('minMoveCount', numberOrNull(row.minimum_move_count));
    set('minSteps', numberOrNull(row.minimum_steps));
    set('minDamageTaken', numberOrNull(row.minimum_damage_taken));
    set('fromPokemon', row.required_pokemon_form_id ? variety(row.required_pokemon_form_id) : null);
    set('toPokemon', row.evolved_pokemon_form_id ? variety(row.evolved_pokemon_form_id) : null);
    set('region', row.region_id ? (names.regions.get(Number(row.region_id)) ?? null) : null);
    const key = JSON.stringify(condition);
    if (seen.has(key)) continue;
    seen.add(key);
    conditions.push(condition);
  }
  return conditions;
}

type NameMaps = {
  items: Map<number, string>;
  moves: Map<number, string>;
  locations: Map<number, string>;
  regions: Map<number, string>;
  formPokemon: Map<number, number>;
  defaultPokemon: Set<number>;
};

function buildEvolutionTrees(data: Data, names: NameMaps): Map<number, PokedataEvolutionNode> {
  const evolutionRows = groupRows(data.pokemon_evolution, (row) => Number(row.evolved_species_id));
  const children = new Map<number, number[]>();
  const chainOf = new Map<number, number>();
  const roots = new Map<number, number>();
  for (const row of data.pokemon_species) {
    const id = Number(row.id);
    chainOf.set(id, Number(row.evolution_chain_id));
    const parent = numberOrNull(row.evolves_from_species_id);
    if (parent === null) roots.set(Number(row.evolution_chain_id), id);
    else children.set(parent, [...(children.get(parent) ?? []), id]);
  }
  const order = new Map(data.pokemon_species.map((row) => [Number(row.id), Number(row.order)]));

  const node = (speciesId: number): PokedataEvolutionNode => ({
    speciesId,
    conditions: evolutionConditions(evolutionRows.get(speciesId) ?? [], data, names),
    evolvesTo: (children.get(speciesId) ?? [])
      .sort((a, b) => (order.get(a) ?? a) - (order.get(b) ?? b))
      .map(node),
  });

  const trees = new Map<number, PokedataEvolutionNode>();
  for (const [speciesId, chainId] of chainOf) {
    const root = roots.get(chainId);
    if (root === undefined) continue;
    if (!trees.has(root)) trees.set(root, node(root));
    trees.set(speciesId, trees.get(root)!);
  }
  return trees;
}

function buildCatchable(data: Data, versions: PokedataCommon['versions']): PokedataCommon['catchable'] {
  const speciesOfPokemon = new Map(data.pokemon.map((row) => [Number(row.id), Number(row.species_id)]));
  const chainOf = new Map(
    data.pokemon_species.map((row) => [Number(row.id), Number(row.evolution_chain_id)]),
  );
  const family = new Map<number, number[]>();
  for (const [speciesId, chainId] of chainOf)
    family.set(chainId, [...(family.get(chainId) ?? []), speciesId]);
  const byGroup = new Map<number, Set<number>>();
  for (const row of data.encounters) {
    const group = versions[Number(row.version_id)]?.versionGroupId;
    const speciesId = speciesOfPokemon.get(Number(row.pokemon_id));
    if (group === undefined || speciesId === undefined) continue;
    const set = byGroup.get(group) ?? new Set<number>();
    byGroup.set(group, set);
    for (const member of family.get(chainOf.get(speciesId) ?? -1) ?? [speciesId]) set.add(member);
  }
  return Object.fromEntries(
    [...byGroup].sort(([a], [b]) => a - b).map(([group, set]) => [group, [...set].sort((a, b) => a - b)]),
  );
}

function buildEncounters(data: Data): Map<number, Record<number, PokedataEncounter[]>> {
  const slots = new Map(data.encounter_slots.map((row) => [row.id, row]));
  const methods = englishNames(data.encounter_method_prose, 'encounter_method_id');
  const conditionNames = englishNames(data.encounter_condition_value_prose, 'encounter_condition_value_id');
  const conditionsByEncounter = groupRows(data.encounter_condition_value_map, (row) => row.encounter_id);
  const areaNames = englishNames(data.location_area_prose, 'location_area_id');
  const locationNames = englishNames(data.location_names, 'location_id');
  const areas = new Map(
    data.location_areas.map((row) => {
      const location = locationNames.get(Number(row.location_id)) ?? '';
      const area = areaNames.get(Number(row.id));
      return [row.id, area || location || row.identifier];
    }),
  );

  type Bucket = {
    location: string;
    method: string;
    conditions: string;
    min: number;
    max: number;
    chance: number;
  };
  const byPokemon = new Map<number, Map<number, Map<string, Bucket>>>();
  for (const row of data.encounters) {
    const slot = slots.get(row.encounter_slot_id);
    const location = areas.get(row.location_area_id) ?? '';
    const method = slot ? (methods.get(Number(slot.encounter_method_id)) ?? '') : '';
    const conditions = (conditionsByEncounter.get(row.id) ?? [])
      .map((entry) => conditionNames.get(Number(entry.encounter_condition_value_id)) ?? '')
      .filter(Boolean)
      .sort()
      .join(', ');
    const key = `${location}|${method}|${conditions}`;
    const pokemonId = Number(row.pokemon_id);
    const versionId = Number(row.version_id);
    const versions = byPokemon.get(pokemonId) ?? new Map<number, Map<string, Bucket>>();
    byPokemon.set(pokemonId, versions);
    const buckets = versions.get(versionId) ?? new Map<string, Bucket>();
    versions.set(versionId, buckets);
    const bucket = buckets.get(key) ?? { location, method, conditions, min: Infinity, max: 0, chance: 0 };
    bucket.min = Math.min(bucket.min, Number(row.min_level));
    bucket.max = Math.max(bucket.max, Number(row.max_level));
    bucket.chance += Number(slot?.rarity ?? 0);
    buckets.set(key, bucket);
  }

  const result = new Map<number, Record<number, PokedataEncounter[]>>();
  for (const [pokemonId, versions] of byPokemon) {
    const record: Record<number, PokedataEncounter[]> = {};
    for (const [versionId, buckets] of versions) {
      record[versionId] = [...buckets.values()]
        .sort((a, b) => a.location.localeCompare(b.location) || a.method.localeCompare(b.method))
        .map((bucket) => [
          bucket.location,
          bucket.method,
          bucket.min,
          bucket.max,
          bucket.chance,
          bucket.conditions,
        ]);
    }
    result.set(pokemonId, record);
  }
  return result;
}

export type Pokedata = { common: PokedataCommon; species: PokedataSpecies[] };

export async function buildPokedata(): Promise<Pokedata> {
  const data = await loadTables();
  const common = buildCommon(data);

  const names: NameMaps = {
    items: englishNames(data.item_names, 'item_id'),
    moves: englishNames(data.move_names, 'move_id'),
    locations: englishNames(data.location_names, 'location_id'),
    regions: new Map(
      data.regions.map((row) => [Number(row.id), row.identifier[0].toUpperCase() + row.identifier.slice(1)]),
    ),
    formPokemon: new Map(data.pokemon_forms.map((row) => [Number(row.id), Number(row.pokemon_id)])),
    defaultPokemon: new Set(data.pokemon.filter((row) => row.is_default === '1').map((row) => Number(row.id))),
  };
  const evolution = buildEvolutionTrees(data, names);
  const encounters = buildEncounters(data);
  const genus = englishNames(data.pokemon_species_names, 'pokemon_species_id', 'genus');
  const eggGroupNames = englishNames(data.egg_group_prose, 'egg_group_id');
  const eggGroups = groupRows(data.pokemon_egg_groups, (row) => Number(row.species_id));
  const growthRates = englishNames(data.growth_rate_prose, 'growth_rate_id');
  const flavor = groupRows(
    data.pokemon_species_flavor_text.filter((row) => row.language_id === ENGLISH_LANGUAGE_ID),
    (row) => Number(row.species_id),
  );
  const stats = groupRows(data.pokemon_stats, (row) => Number(row.pokemon_id));
  const types = groupRows(data.pokemon_types, (row) => Number(row.pokemon_id));
  const abilities = groupRows(data.pokemon_abilities, (row) => Number(row.pokemon_id));
  const moves = groupRows(data.pokemon_moves, (row) => Number(row.pokemon_id));
  const pokemonBySpecies = groupRows(data.pokemon, (row) => Number(row.species_id));

  const pokemonEntry = (row: CsvRow): PokedataPokemon => {
    const id = Number(row.id);
    const statRows = (stats.get(id) ?? []).sort((a, b) => Number(a.stat_id) - Number(b.stat_id));
    const learnsets: PokedataPokemon['moves'] = {};
    for (const move of (moves.get(id) ?? []).sort(
      (a, b) =>
        Number(a.pokemon_move_method_id) - Number(b.pokemon_move_method_id) ||
        Number(a.level) - Number(b.level) ||
        Number(a.order || 0) - Number(b.order || 0),
    )) {
      (learnsets[Number(move.version_group_id)] ??= []).push([
        Number(move.move_id),
        Number(move.pokemon_move_method_id),
        Number(move.level),
      ]);
    }
    return {
      id,
      slug: row.identifier,
      isDefault: row.is_default === '1',
      types: (types.get(id) ?? [])
        .sort((a, b) => Number(a.slot) - Number(b.slot))
        .map((type) => Number(type.type_id)),
      stats: statRows.map((stat) => Number(stat.base_stat)),
      effort: statRows.map((stat) => Number(stat.effort)),
      abilities: (abilities.get(id) ?? [])
        .sort((a, b) => Number(a.slot) - Number(b.slot))
        .map((ability) => [Number(ability.ability_id), ability.is_hidden === '1']),
      height: Number(row.height),
      weight: Number(row.weight),
      baseExperience: numberOrNull(row.base_experience),
      moves: learnsets,
      encounters: encounters.get(id) ?? {},
    };
  };

  const species = data.pokemon_species.map((row): PokedataSpecies => {
    const id = Number(row.id);
    return {
      id,
      genus: genus.get(id) || null,
      captureRate: Number(row.capture_rate),
      baseHappiness: numberOrNull(row.base_happiness),
      hatchCounter: numberOrNull(row.hatch_counter),
      genderRate: Number(row.gender_rate),
      growthRate: growthRates.get(Number(row.growth_rate_id)) ?? null,
      eggGroups: (eggGroups.get(id) ?? []).map(
        (group) => eggGroupNames.get(Number(group.egg_group_id)) ?? '',
      ),
      flavor: (flavor.get(id) ?? [])
        .sort((a, b) => Number(a.version_id) - Number(b.version_id))
        .map((entry) => [Number(entry.version_id), cleanText(entry.flavor_text)]),
      evolution: evolution.get(id) ?? null,
      pokemon: (pokemonBySpecies.get(id) ?? [])
        .sort((a, b) => Number(b.is_default) - Number(a.is_default) || Number(a.id) - Number(b.id))
        .map(pokemonEntry),
    };
  });

  for (const entry of species) {
    common.speciesTypes[entry.id] = entry.pokemon[0]?.types ?? [];
    for (const pokemon of entry.pokemon)
      if (!pokemon.isDefault) common.varieties[pokemon.id] = { slug: pokemon.slug, types: pokemon.types };
  }

  return { common, species };
}
