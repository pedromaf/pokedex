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
  sortOrder: number;
};

export type ReferenceData = {
  species: ReadonlyMap<number, Species>;
  forms: ReadonlyMap<number, Form>;
  formOrder: (formId: number) => number;
};

async function fetchReferenceData(): Promise<ReferenceData> {
  const [speciesRows, formRows] = await Promise.all([
    fetchAll((from, to) =>
      supabase.from('species').select('id, slug, name, generation_id, gender_rate').order('id').range(from, to),
    ),
    fetchAll((from, to) =>
      supabase
        .from('forms')
        .select('id, species_id, slug, name, form_name, kind, gender, is_default, is_storable, sort_order')
        .order('id')
        .range(from, to),
    ),
  ]);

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
        sortOrder: row.sort_order,
      },
    ]),
  );

  return {
    species,
    forms,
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
