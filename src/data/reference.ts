import { useQuery } from '@tanstack/react-query';

import { type DexNumbers, type OriginPokedex, type OriginVersionGroup } from '@/domain/origin';

import { selectReferenceRows } from './backend/reference-rows';
import { type Enums, type Tables } from './database.types';

const ALPHA_VERSION_GROUPS = new Set(['legends-arceus', 'legends-za', 'mega-dimension']);

export type FormKind = Enums<'form_kind'>;
export type FormGender = Enums<'form_gender'>;

export type Species = {
  id: number;
  slug: string;
  name: string;
  generationId: number;
  genderRate: number;
};

export type Form = {
  id: number;
  speciesId: number;
  slug: string;
  name: string;
  formName: string | null;
  kind: FormKind;
  gender: FormGender | null;
  isDefault: boolean;
  isStorable: boolean;
  shinyAvailable: boolean;
  bankCompatible: boolean;
  sortOrder: number;
};

export type Game = {
  id: number;
  slug: string;
  name: string;
  versionGroupId: number;
  versionGroupSlug: string;
  generationId: number;
  bankCompatible: boolean;
  offeredAsOrigin: boolean;
  sortOrder: number;
};

export type Ball = {
  id: number;
  slug: string;
  name: string;
  isHisuian: boolean;
};

export type ReferenceData = {
  species: ReadonlyMap<number, Species>;
  forms: ReadonlyMap<number, Form>;
  games: readonly Game[];
  balls: readonly Ball[];
  versionGroups: ReadonlyMap<number, OriginVersionGroup>;
  pokedexes: readonly OriginPokedex[];
  dexNumbers: DexNumbers;
  alphaSpecies: ReadonlySet<number>;
  gigantamaxSpecies: ReadonlySet<number>;
  formGroups: ReadonlyMap<number, ReadonlySet<number>>;
  gameFormGroups: ReadonlyMap<number, ReadonlySet<number>>;
  gameGroups: ReadonlySet<number>;
  dexedGroups: ReadonlySet<number>;
  gameBalls: ReadonlyMap<number, ReadonlySet<number>>;
  substituteBalls: ReadonlyMap<number, number>;
  formOrder: (formId: number) => number;
};

type Row<T extends Parameters<typeof selectReferenceRows>[0], K extends keyof Tables<T>> = Pick<Tables<T>, K>;

async function fetchReferenceData(): Promise<ReferenceData> {
  const [
    speciesRows,
    formRows,
    versionGroupRows,
    gameRows,
    ballRows,
    pokedexRows,
    entryRows,
    formGroupRows,
    gameFormGroupRows,
    gameBallRows,
  ] = await Promise.all([
    selectReferenceRows<Row<'species', 'id' | 'slug' | 'name' | 'generation_id' | 'gender_rate'>>(
      'species',
      ['id', 'slug', 'name', 'generation_id', 'gender_rate'],
      { order: ['id'] },
    ),
    selectReferenceRows<
      Row<
        'forms',
        | 'id'
        | 'species_id'
        | 'slug'
        | 'name'
        | 'form_name'
        | 'kind'
        | 'gender'
        | 'is_default'
        | 'is_storable'
        | 'shiny_available'
        | 'introduced_in_version_group_id'
        | 'sort_order'
      >
    >(
      'forms',
      [
        'id',
        'species_id',
        'slug',
        'name',
        'form_name',
        'kind',
        'gender',
        'is_default',
        'is_storable',
        'shiny_available',
        'introduced_in_version_group_id',
        'sort_order',
      ],
      { order: ['id'] },
    ),
    selectReferenceRows<
      Row<
        'version_groups',
        | 'id'
        | 'slug'
        | 'name'
        | 'short_name'
        | 'generation_id'
        | 'bank_compatible'
        | 'substitute_ball_id'
        | 'supports_saves'
      >
    >(
      'version_groups',
      [
        'id',
        'slug',
        'name',
        'short_name',
        'generation_id',
        'bank_compatible',
        'substitute_ball_id',
        'supports_saves',
      ],
      { order: ['id'] },
    ),
    selectReferenceRows<
      Row<'games', 'id' | 'slug' | 'name' | 'version_group_id' | 'sort_order' | 'platform' | 'supports_saves'>
    >('games', ['id', 'slug', 'name', 'version_group_id', 'sort_order', 'platform', 'supports_saves'], {
      order: ['id'],
    }),
    selectReferenceRows<Row<'balls', 'id' | 'slug' | 'name' | 'is_hisuian' | 'sort_order'>>(
      'balls',
      ['id', 'slug', 'name', 'is_hisuian', 'sort_order'],
      { order: ['sort_order'] },
    ),
    selectReferenceRows<
      Row<
        'pokedexes',
        'id' | 'slug' | 'name' | 'short_name' | 'version_group_id' | 'dlc_version_group_id' | 'sort_order'
      >
    >(
      'pokedexes',
      ['id', 'slug', 'name', 'short_name', 'version_group_id', 'dlc_version_group_id', 'sort_order'],
      {
        order: ['id'],
      },
    ),
    selectReferenceRows<Row<'pokedex_entries', 'pokedex_id' | 'species_id' | 'entry_number'>>(
      'pokedex_entries',
      ['pokedex_id', 'species_id', 'entry_number'],
      { order: ['pokedex_id', 'species_id'] },
    ),
    selectReferenceRows<Row<'form_version_groups', 'form_id' | 'version_group_ids'>>(
      'form_version_groups',
      ['form_id', 'version_group_ids'],
      { order: ['form_id'] },
    ),
    selectReferenceRows<Row<'form_game_groups', 'form_id' | 'version_group_ids'>>(
      'form_game_groups',
      ['form_id', 'version_group_ids'],
      { order: ['form_id'] },
    ),
    selectReferenceRows<Row<'game_balls', 'version_group_id' | 'ball_id'>>(
      'game_balls',
      ['version_group_id', 'ball_id'],
      { order: ['version_group_id', 'ball_id'] },
    ),
  ]);

  const gameBalls = new Map<number, Set<number>>();
  for (const row of gameBallRows) {
    const balls = gameBalls.get(row.version_group_id) ?? new Set<number>();
    balls.add(row.ball_id);
    gameBalls.set(row.version_group_id, balls);
  }

  const versionGroups = new Map(versionGroupRows.map((row) => [row.id, row]));

  const species = new Map<number, Species>(
    speciesRows.map((row) => [
      row.id,
      {
        id: row.id,
        slug: row.slug,
        name: row.name,
        generationId: row.generation_id,
        genderRate: row.gender_rate,
      },
    ]),
  );
  const forms = new Map<number, Form>(
    formRows.map((row) => [
      row.id,
      {
        id: row.id,
        speciesId: row.species_id,
        slug: row.slug,
        name: row.name,
        formName: row.form_name,
        kind: row.kind,
        gender: row.gender,
        isDefault: row.is_default,
        isStorable: row.is_storable,
        shinyAvailable: row.shiny_available,
        bankCompatible: versionGroups.get(row.introduced_in_version_group_id)?.bank_compatible ?? false,
        sortOrder: row.sort_order,
      },
    ]),
  );

  const games = gameRows
    .map((row) => {
      const versionGroup = versionGroups.get(row.version_group_id);
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        versionGroupId: row.version_group_id,
        versionGroupSlug: versionGroup?.slug ?? '',
        generationId: versionGroup?.generation_id ?? 0,
        bankCompatible:
          (versionGroup?.bank_compatible ?? false) && row.platform !== 'switch' && row.platform !== 'mobile',
        offeredAsOrigin: row.supports_saves || !(versionGroup?.supports_saves ?? false),
        sortOrder: row.sort_order,
      };
    })
    .sort((a, b) => a.generationId - b.generationId || a.sortOrder - b.sortOrder || a.id - b.id);

  const balls = ballRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    isHisuian: row.is_hisuian,
  }));

  const dexNumbers = new Map<number, Map<number, number>>();
  for (const row of entryRows) {
    const numbers = dexNumbers.get(row.pokedex_id) ?? new Map<number, number>();
    numbers.set(row.species_id, row.entry_number);
    dexNumbers.set(row.pokedex_id, numbers);
  }

  const alphaDexes = new Set(
    pokedexRows
      .filter((row) => ALPHA_VERSION_GROUPS.has(versionGroups.get(row.version_group_id)?.slug ?? ''))
      .map((row) => row.id),
  );
  const alphaSpecies = new Set(
    entryRows.filter((row) => alphaDexes.has(row.pokedex_id)).map((row) => row.species_id),
  );

  return {
    species,
    forms,
    games,
    balls,
    versionGroups: new Map(
      versionGroupRows.map((row) => [
        row.id,
        { id: row.id, name: row.name, shortName: row.short_name ?? row.name },
      ]),
    ),
    pokedexes: pokedexRows.map((row) => ({
      id: row.id,
      name: row.name,
      shortName: row.short_name ?? row.name,
      versionGroupId: row.version_group_id,
      isDlc: row.dlc_version_group_id !== null,
      isNational: row.slug.endsWith('-national'),
      sortOrder: row.sort_order,
    })),
    dexNumbers,
    alphaSpecies,
    formGroups: new Map(
      formGroupRows
        .filter((row) => row.form_id !== null)
        .map((row) => [row.form_id as number, new Set(row.version_group_ids ?? [])]),
    ),
    gameFormGroups: new Map(
      gameFormGroupRows
        .filter((row) => row.form_id !== null)
        .map((row) => [row.form_id as number, new Set(row.version_group_ids ?? [])]),
    ),
    gameGroups: new Set(gameFormGroupRows.flatMap((row) => row.version_group_ids ?? [])),
    dexedGroups: new Set(pokedexRows.map((row) => row.version_group_id)),
    gameBalls,
    substituteBalls: new Map(
      versionGroupRows.flatMap((row): [number, number][] =>
        row.substitute_ball_id === null ? [] : [[row.id, row.substitute_ball_id]],
      ),
    ),
    gigantamaxSpecies: new Set(
      formRows.filter((row) => row.kind === 'gigantamax').map((row) => row.species_id),
    ),
    formOrder: (formId) => forms.get(formId)?.sortOrder ?? Number.MAX_SAFE_INTEGER,
  };
}

export function formInGame(reference: ReferenceData, formId: number, versionGroupId: number): boolean {
  if (!reference.gameGroups.has(versionGroupId)) return true;
  return reference.gameFormGroups.get(formId)?.has(versionGroupId) ?? false;
}

export function useReferenceData() {
  return useQuery({
    queryKey: ['reference-data'],
    queryFn: fetchReferenceData,
    staleTime: Infinity,
    gcTime: Infinity,
    structuralSharing: false,
  });
}
