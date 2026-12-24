import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type LivingDexMode, type OptionalFormKind } from '@/domain/living-dex';

import { type Database } from './database.types';
import { supabase } from './supabase';

type FormKind = Database['public']['Enums']['form_kind'];

export type LivingDexSettings = Record<LivingDexMode, readonly FormKind[]>;

export const DEFAULT_LIVING_DEX_KINDS: readonly FormKind[] = [
  'default',
  'regional',
  'gender',
  'alternate',
  'cosmetic',
];

const settingsKey = ['living-dex-settings'] as const;

async function fetchSettings(): Promise<LivingDexSettings> {
  const { data, error } = await supabase
    .from('living_dex_settings')
    .select('normal_kinds, shiny_kinds')
    .maybeSingle();
  if (error) throw error;
  return {
    normal: data?.normal_kinds ?? DEFAULT_LIVING_DEX_KINDS,
    shiny: data?.shiny_kinds ?? DEFAULT_LIVING_DEX_KINDS,
  };
}

export function useLivingDexSettings() {
  return useQuery({ queryKey: settingsKey, queryFn: fetchSettings });
}

export function toggleKind(kinds: readonly FormKind[], kind: OptionalFormKind): FormKind[] {
  return kinds.includes(kind) ? kinds.filter((value) => value !== kind) : [...kinds, kind];
}

export function useUpdateLivingDexSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ mode, kinds }: { mode: LivingDexMode; kinds: FormKind[] }) => {
      const update = mode === 'normal' ? { normal_kinds: kinds } : { shiny_kinds: kinds };
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('living_dex_settings')
        .update(update)
        .eq('user_id', auth.user?.id ?? '');
      if (error) throw error;
    },
    onMutate: async ({ mode, kinds }) => {
      await queryClient.cancelQueries({ queryKey: settingsKey });
      const previous = queryClient.getQueryData<LivingDexSettings>(settingsKey);
      if (previous) queryClient.setQueryData<LivingDexSettings>(settingsKey, { ...previous, [mode]: kinds });
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(settingsKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: settingsKey }),
  });
}
