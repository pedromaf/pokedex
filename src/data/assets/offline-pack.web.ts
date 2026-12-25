import { type AssetBucket, type AssetManifest } from './manifest';

export const offlinePackSupported = false;

export type OfflinePackProgress = { done: number; total: number };

export function localAssetUri(_bucket: AssetBucket, _path: string): string | null {
  return null;
}

export async function readLocalAssetText(_bucket: AssetBucket, _path: string): Promise<string | null> {
  return null;
}

export function readLocalManifest(): AssetManifest | null {
  return null;
}

export async function downloadOfflinePack(
  _remote: AssetManifest,
  _onProgress: (progress: OfflinePackProgress) => void,
): Promise<void> {
  throw new Error('The offline pack is only available in the mobile app');
}

export function deleteOfflinePack(): void {}
