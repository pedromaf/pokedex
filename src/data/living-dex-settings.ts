import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type LivingDexMode, type OptionalFormKind } from '@/domain/living-dex';

import { backend } from './backend';
import { type Database } from './database.types';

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
  const data = await backend.livingDex.settings();
  return {
    normal: data?.normal ?? DEFAULT_LIVING_DEX_KINDS,
    shiny: data?.shiny ?? DEFAULT_LIVING_DEX_KINDS,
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
    mutationFn: ({ mode, kinds }: { mode: LivingDexMode; kinds: FormKind[] }) =>
      backend.livingDex.update(mode, kinds),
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
