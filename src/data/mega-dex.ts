import { useQuery } from '@tanstack/react-query';

import { type DexEntry } from '@/domain/dex';

import { supabase } from './supabase';

export type MegaDex = {
  entries: DexEntry[];
  stones: ReadonlyMap<number, string | null>;
};

async function fetchMegaDex(): Promise<MegaDex> {
  const { data, error } = await supabase
    .from('mega_dex_entries')
    .select('sort_order, form_id, stone_slug')
    .order('sort_order');
  if (error) throw error;
  return {
    entries: data.map((row) => ({
      speciesId: row.form_id,
      entryNumber: row.sort_order,
      formIds: [row.form_id],
    })),
    stones: new Map(data.map((row) => [row.form_id, row.stone_slug])),
  };
}

export function useMegaDex(enabled: boolean) {
  return useQuery({ queryKey: ['mega-dex'], queryFn: fetchMegaDex, staleTime: Infinity, enabled });
}
