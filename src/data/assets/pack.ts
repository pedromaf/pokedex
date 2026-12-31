import { File } from 'expo-file-system';

import { type AssetBucket } from './manifest';

export function packUri(bucket: AssetBucket, path: string): string {
  return `file:///android_asset/pack/${bucket}/${path}`;
}

export function readPackText(bucket: AssetBucket, path: string): Promise<string> {
  return new File(`asset:///pack/${bucket}/${path}`).text();
}
