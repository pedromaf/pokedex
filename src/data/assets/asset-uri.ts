import { type AssetBucket } from './manifest';
import { packUri } from './pack';

export function assetUri(bucket: AssetBucket, path: string | undefined): string | null {
  return path ? packUri(bucket, path) : null;
}
