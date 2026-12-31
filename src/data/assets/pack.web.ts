import { type AssetBucket, assetManifest } from './manifest';

export function packUri(bucket: AssetBucket, path: string): string {
  return `/pack/${bucket}/${path}?v=${assetManifest.version}`;
}

export async function readPackText(bucket: AssetBucket, path: string): Promise<string> {
  const response = await fetch(packUri(bucket, path));
  if (!response.ok) throw new Error(`Could not load ${bucket}/${path} (HTTP ${response.status})`);
  return response.text();
}
