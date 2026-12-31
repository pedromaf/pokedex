import { useQuery } from '@tanstack/react-query';

import { type PokedataCommon, type PokedataSpecies } from '@/domain/pokedata';

import { assetManifest } from './assets/manifest';
import { readPackText } from './assets/pack';

const { pokedata } = assetManifest;

async function loadJson<T>(path: string): Promise<T> {
  return JSON.parse(await readPackText('sprites', path)) as T;
}

export function usePokedataCommon() {
  return useQuery({
    queryKey: ['pokedata', 'common', pokedata.source],
    queryFn: () => loadJson<PokedataCommon>(pokedata.common),
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

export function usePokedataSpecies(speciesId: number | null) {
  return useQuery({
    queryKey: ['pokedata', 'species', pokedata.source, speciesId],
    queryFn: () => loadJson<PokedataSpecies>(pokedata.species.replace('{id}', String(speciesId))),
    enabled: speciesId !== null,
    staleTime: Infinity,
  });
}
