import { useQuery } from '@tanstack/react-query';

import { type PokedataCommon, type PokedataSpecies } from '@/domain/pokedata';

import { type AssetManifest, publicAssetUrl, versionQuery } from './assets/manifest';
import { readLocalAssetText } from './assets/offline-pack';
import { useAssetManifest } from './assets/use-asset-manifest';

async function loadJson<T>(manifest: AssetManifest | undefined, path: string): Promise<T> {
  const local = await readLocalAssetText('sprites', path);
  if (local !== null) return JSON.parse(local) as T;
  const response = await fetch(publicAssetUrl('sprites', path) + versionQuery(manifest, 'sprites', path));
  if (!response.ok) throw new Error(`Could not load ${path} (HTTP ${response.status})`);
  return (await response.json()) as T;
}

export function usePokedataCommon() {
  const { data: manifest } = useAssetManifest();
  const info = manifest?.pokedata;
  return useQuery({
    queryKey: ['pokedata', 'common', info?.source],
    queryFn: () => loadJson<PokedataCommon>(manifest, info!.common),
    enabled: info !== undefined,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

export function usePokedataSpecies(speciesId: number | null) {
  const { data: manifest } = useAssetManifest();
  const info = manifest?.pokedata;
  return useQuery({
    queryKey: ['pokedata', 'species', info?.source, speciesId],
    queryFn: () => loadJson<PokedataSpecies>(manifest, info!.species.replace('{id}', String(speciesId))),
    enabled: info !== undefined && speciesId !== null,
    staleTime: Infinity,
  });
}
