import { readSupabaseEnv } from '../supabase-env';

export type AssetBucket = 'sprites' | 'cries';

export type FormAssets = {
  sprite?: string;
  shiny?: string;
  cry?: string;
  cryLegacy?: string;
};

export type AssetManifest = {
  generatedAt: string;
  sources: { sprites: string; cries: string };
  forms: Record<string, FormAssets>;
  balls?: Record<string, string>;
  megaStones?: Record<string, string>;
  covers?: Record<string, string>;
  marks?: Record<string, string>;
  pokedata?: { common: string; species: string; source: string };
  files: Record<string, string>;
};

export const MANIFEST_PATH = 'manifest.json';

export function publicAssetUrl(bucket: AssetBucket, path: string): string {
  return `${readSupabaseEnv().url}/storage/v1/object/public/${bucket}/${path}`;
}

export async function fetchRemoteManifest(): Promise<AssetManifest> {
  const response = await fetch(`${publicAssetUrl('sprites', MANIFEST_PATH)}?t=${Date.now()}`);
  if (!response.ok) throw new Error(`Could not load the asset manifest (HTTP ${response.status})`);
  return (await response.json()) as AssetManifest;
}

export function manifestFileKey(bucket: AssetBucket, path: string): string {
  return `${bucket}/${path}`;
}

export function versionQuery(manifest: AssetManifest | undefined, bucket: AssetBucket, path: string): string {
  const hash = manifest?.files[manifestFileKey(bucket, path)];
  return hash ? `?v=${hash.slice(0, 16)}` : '';
}

export function splitManifestFileKey(key: string): { bucket: AssetBucket; path: string } {
  const separator = key.indexOf('/');
  const bucket = key.slice(0, separator);
  if (bucket !== 'sprites' && bucket !== 'cries') throw new Error(`Unknown asset bucket in ${key}`);
  return { bucket, path: key.slice(separator + 1) };
}

export function filesToDownload(remote: AssetManifest, local: AssetManifest | null): string[] {
  return Object.entries(remote.files)
    .filter(([key, hash]) => local?.files[key] !== hash)
    .map(([key]) => key);
}
