import { type AssetBucket, type AssetManifest, publicAssetUrl, versionQuery } from './manifest';
import { localAssetUri } from './offline-pack';

export function assetUri(
  manifest: AssetManifest | undefined,
  bucket: AssetBucket,
  path: string | undefined,
): string | null {
  if (!path) return null;
  return localAssetUri(bucket, path) ?? publicAssetUrl(bucket, path) + versionQuery(manifest, bucket, path);
}
