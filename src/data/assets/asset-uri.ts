import { type AssetBucket, publicAssetUrl } from './manifest';
import { localAssetUri } from './offline-pack';

export function assetUri(bucket: AssetBucket, path: string | undefined): string | null {
  if (!path) return null;
  return localAssetUri(bucket, path) ?? publicAssetUrl(bucket, path);
}
