import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export const cacheRoot = join(import.meta.dirname, '..', '..', '.cache');

async function fetchWithRetry(url: string, attempts = 5): Promise<string> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
  throw lastError;
}

export async function cachedText(cachePath: string, url: string): Promise<string> {
  const path = join(cacheRoot, cachePath);
  if (!existsSync(path)) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, await fetchWithRetry(url));
  }
  return readFile(path, 'utf8');
}
