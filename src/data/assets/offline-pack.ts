import { Directory, File, Paths } from 'expo-file-system';

import {
  type AssetBucket,
  type AssetManifest,
  filesToDownload,
  MANIFEST_PATH,
  publicAssetUrl,
  splitManifestFileKey,
} from './manifest';

export const offlinePackSupported = true;

const root = new Directory(Paths.document, 'pokedex-assets');
const manifestFile = new File(root, MANIFEST_PATH);
const CONCURRENCY = 6;
const ATTEMPTS = 4;
const RETRY_DELAY_MS = 800;

export type OfflinePackProgress = { done: number; total: number };

export function localAssetUri(bucket: AssetBucket, path: string): string | null {
  const file = new File(root, bucket, path);
  return file.exists ? file.uri : null;
}

export async function readLocalAssetText(bucket: AssetBucket, path: string): Promise<string | null> {
  const file = new File(root, bucket, path);
  return file.exists ? file.text() : null;
}

export function readLocalManifest(): AssetManifest | null {
  if (!manifestFile.exists) return null;
  try {
    return JSON.parse(manifestFile.textSync()) as AssetManifest;
  } catch {
    return null;
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function downloadWithRetry(url: string, destination: File): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await File.downloadFileAsync(url, destination, { idempotent: true });
      return;
    } catch (error) {
      if (attempt >= ATTEMPTS) throw error;
      await wait(RETRY_DELAY_MS * attempt);
    }
  }
}

export async function downloadOfflinePack(
  remote: AssetManifest,
  onProgress: (progress: OfflinePackProgress) => void,
): Promise<void> {
  const local = readLocalManifest();
  const keys = filesToDownload(remote, local);
  const total = keys.length;
  let done = 0;
  let next = 0;
  onProgress({ done, total });

  root.create({ intermediates: true, idempotent: true });

  const worker = async () => {
    while (next < keys.length) {
      const { bucket, path } = splitManifestFileKey(keys[next++]);
      const destination = new File(root, bucket, path);
      if (!local && destination.exists) {
        done++;
        onProgress({ done, total });
        continue;
      }
      destination.parentDirectory.create({ intermediates: true, idempotent: true });
      await downloadWithRetry(publicAssetUrl(bucket, path), destination);
      done++;
      onProgress({ done, total });
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, total) }, worker));

  manifestFile.create({ intermediates: true, overwrite: true });
  await manifestFile.write(JSON.stringify(remote));
}

export function deleteOfflinePack(): void {
  if (root.exists) root.delete();
}
