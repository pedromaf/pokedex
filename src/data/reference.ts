import { useQuery } from '@tanstack/react-query';

import { type Enums } from './database.types';
import { fetchAll } from './fetch-all';
import { supabase } from './supabase';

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
  generationId: number;
  bankCompatible: boolean;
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
  formOrder: (formId: number) => number;
};

async function fetchReferenceData(): Promise<ReferenceData> {
  const [speciesRows, formRows, versionGroupRows, gameRows, ballRows] = await Promise.all([
    fetchAll((from, to) =>
      supabase.from('species').select('id, slug, name, generation_id, gender_rate').order('id').range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from('forms')
        .select(
          'id, species_id, slug, name, form_name, kind, gender, is_default, is_storable, shiny_available, introduced_in_version_group_id, sort_order',
        )
        .order('id')
        .range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from('version_groups').select('id, generation_id, bank_compatible').order('id').range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from('games').select('id, slug, name, version_group_id, sort_order').order('id').range(from, to),
    ),
    fetchAll((from, to) =>
      supabase.from('balls').select('id, slug, name, is_hisuian, sort_order').order('sort_order').range(from, to),
    ),
  ]);

  const versionGroups = new Map(versionGroupRows.map((row) => [row.id, row]));

  const species = new Map<number, Species>(
    speciesRows.map((row) => [
      row.id,
      { id: row.id, slug: row.slug, name: row.name, generationId: row.generation_id, genderRate: row.gender_rate },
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
        generationId: versionGroup?.generation_id ?? 0,
        bankCompatible: versionGroup?.bank_compatible ?? false,
        sortOrder: row.sort_order,
      };
    })
    .sort((a, b) => a.generationId - b.generationId || a.sortOrder - b.sortOrder || a.id - b.id);

  const balls = ballRows.map((row) => ({ id: row.id, slug: row.slug, name: row.name, isHisuian: row.is_hisuian }));

  return {
    species,
    forms,
    games,
    balls,
    formOrder: (formId) => forms.get(formId)?.sortOrder ?? Number.MAX_SAFE_INTEGER,
  };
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
