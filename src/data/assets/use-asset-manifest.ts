import { useQuery } from '@tanstack/react-query';

import { type AssetManifest, fetchRemoteManifest } from './manifest';
import { readLocalManifest } from './offline-pack';

export const assetManifestQueryKey = ['asset-manifest'] as const;

async function loadManifest(): Promise<AssetManifest> {
  try {
    return await fetchRemoteManifest();
  } catch (error) {
    const local = readLocalManifest();
    if (local) return local;
    throw error;
  }
}

export function useAssetManifest() {
  return useQuery({
    queryKey: assetManifestQueryKey,
    queryFn: loadManifest,
    staleTime: 1000 * 60 * 60,
    initialData: () => readLocalManifest() ?? undefined,
  });
}
