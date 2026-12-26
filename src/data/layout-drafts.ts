import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type DraftPlacement } from '@/domain/sandbox';

import { type Json, type Tables } from './database.types';
import { saveProgressPrefix } from './saves';
import { pokemonKey, storagesKey } from './storage';
import { supabase } from './supabase';

export type LayoutDraft = {
  id: string;
  storageId: string;
  name: string;
  baseLayoutVersion: number;
  boxOrder: string[];
  placements: DraftPlacement[];
  updatedAt: string;
};

export type ApplyResult = 'applied' | 'conflict';

const draftsKey = ['layout-drafts'] as const;
const draftColumns = 'id, storage_id, name, base_layout_version, box_order, placements, updated_at';

function isPlacement(value: Json): value is DraftPlacement {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return typeof value.id === 'string' && typeof value.box === 'string' && typeof value.slot === 'number';
}

function toDraft(
  row: Pick<
    Tables<'layout_drafts'>,
    'id' | 'storage_id' | 'name' | 'base_layout_version' | 'box_order' | 'placements' | 'updated_at'
  >,
): LayoutDraft {
  return {
    id: row.id,
    storageId: row.storage_id,
    name: row.name,
    baseLayoutVersion: row.base_layout_version,
    boxOrder: row.box_order,
    placements: Array.isArray(row.placements) ? row.placements.filter(isPlacement) : [],
    updatedAt: row.updated_at,
  };
}

async function fetchDrafts(): Promise<LayoutDraft[]> {
  const { data, error } = await supabase.from('layout_drafts').select(draftColumns).order('created_at');
  if (error) throw error;
  return data.map(toDraft);
}

export function useLayoutDrafts() {
  return useQuery({ queryKey: draftsKey, queryFn: fetchDrafts });
}

export function useCreateDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'drafts' },
    mutationFn: async ({ storageId, name }: { storageId: string; name: string }) => {
      const { data, error } = await supabase
        .rpc('create_layout_draft', { target_storage_id: storageId, draft_name: name })
        .single();
      if (error) throw error;
      return toDraft(data);
    },
    onSuccess: (created) =>
      queryClient.setQueryData<LayoutDraft[]>(draftsKey, (current) => [...(current ?? []), created]),
  });
}

type DraftChange = Partial<Pick<LayoutDraft, 'name' | 'boxOrder' | 'placements'>> & { id: string };

export function useUpdateDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'drafts' },
    mutationFn: async ({ id, name, boxOrder, placements }: DraftChange) => {
      const { error } = await supabase
        .from('layout_drafts')
        .update({ name, box_order: boxOrder, placements })
        .eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, ...change }: DraftChange) => {
      await queryClient.cancelQueries({ queryKey: draftsKey });
      const previous = queryClient.getQueryData<LayoutDraft[]>(draftsKey);
      const defined = Object.fromEntries(Object.entries(change).filter(([, value]) => value !== undefined));
      queryClient.setQueryData<LayoutDraft[]>(draftsKey, (current) =>
        current?.map((draft) => (draft.id === id ? { ...draft, ...defined } : draft)),
      );
      return { previous };
    },
    onError: (_error, _change, context) => queryClient.setQueryData(draftsKey, context?.previous),
  });
}

export function useDeleteDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'drafts' },
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('layout_drafts').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: draftsKey });
      const previous = queryClient.getQueryData<LayoutDraft[]>(draftsKey);
      queryClient.setQueryData<LayoutDraft[]>(draftsKey, (current) =>
        current?.filter((draft) => draft.id !== id),
      );
      return { previous };
    },
    onError: (_error, _id, context) => queryClient.setQueryData(draftsKey, context?.previous),
  });
}

export function useApplyDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'drafts' },
    mutationFn: async ({ id, force }: { id: string; force: boolean }): Promise<ApplyResult> => {
      const { data, error } = await supabase.rpc('apply_layout_draft', { draft_id: id, force });
      if (error) throw error;
      return data === 'applied' ? 'applied' : 'conflict';
    },
    onSuccess: async (result) => {
      if (result !== 'applied') return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: draftsKey }),
        queryClient.invalidateQueries({ queryKey: pokemonKey }),
        queryClient.invalidateQueries({ queryKey: storagesKey }),
        queryClient.invalidateQueries({ queryKey: saveProgressPrefix }),
      ]);
    },
  });
}
