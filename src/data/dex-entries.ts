import { useQueries, type UseQueryResult } from '@tanstack/react-query';
import { useMemo } from 'react';

import { combineDexEntries, type DexEntry, type EntryFormRow, groupFormsBySpecies } from '@/domain/dex';

import { selectReferenceRows } from './backend/reference-rows';
import { useReferenceData } from './reference';

async function fetchEntryRows(pokedexId: number): Promise<EntryFormRow[]> {
  const [entries, entryForms] = await Promise.all([
    selectReferenceRows<{ species_id: number; entry_number: number }>(
      'pokedex_entries',
      ['species_id', 'entry_number'],
      { eq: { pokedex_id: pokedexId }, order: ['entry_number'] },
    ),
    selectReferenceRows<{ species_id: number; form_id: number }>(
      'pokedex_entry_forms',
      ['species_id', 'form_id'],
      {
        eq: { pokedex_id: pokedexId },
        order: ['species_id', 'form_id'],
      },
    ),
  ]);
  const numbers = new Map(entries.map((row) => [row.species_id, row.entry_number]));
  return entryForms.map((row) => ({
    speciesId: row.species_id,
    formId: row.form_id,
    entryNumber: numbers.get(row.species_id) ?? 0,
  }));
}

function combineRows(results: UseQueryResult<EntryFormRow[]>[]) {
  return {
    rows: results.every((result) => result.data !== undefined)
      ? results.map((result) => result.data ?? [])
      : undefined,
    error: results.find((result) => result.error)?.error ?? null,
  };
}

export function useDexEntries(pokedexIds: readonly number[]) {
  const reference = useReferenceData();
  const { rows, error: rowsError } = useQueries({
    queries: pokedexIds.map((pokedexId) => ({
      queryKey: ['dex-entries', pokedexId],
      queryFn: () => fetchEntryRows(pokedexId),
      staleTime: Infinity,
    })),
    combine: combineRows,
  });

  const formOrder = reference.data?.formOrder;
  const entries = useMemo<DexEntry[] | undefined>(() => {
    if (!rows || !formOrder) return undefined;
    const dexes = rows.map((dexRows) => groupFormsBySpecies(dexRows, formOrder));
    return dexes.length === 1 ? dexes[0] : combineDexEntries(dexes, formOrder);
  }, [rows, formOrder]);

  const error = reference.error ?? rowsError;
  return { entries, error, isLoading: entries === undefined && !error };
}
