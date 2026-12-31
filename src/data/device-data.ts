import './local-storage';

import { Directory, File } from 'expo-file-system';

import { exportBackup } from './local/backup';
import { eraseUserData } from './local/bootstrap';
import { onLocalChange } from './local/changes';
import { localContext } from './local/open-native';

export const deviceDataSupported = true;

export type DeviceCopy = { uri: string; folder: string; savedAt: string | null; failed: boolean };

const COPY_KEY = 'pokedex.deviceCopy';
const COPY_NAME = 'pokedex-backup.json';
const COPY_DELAY_MS = 3000;

function readStored(): DeviceCopy | null {
  try {
    const raw = localStorage.getItem(COPY_KEY);
    return raw ? (JSON.parse(raw) as DeviceCopy) : null;
  } catch {
    return null;
  }
}

let current = readStored();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

function update(next: DeviceCopy | null): void {
  current = next;
  if (next) localStorage.setItem(COPY_KEY, JSON.stringify(next));
  else localStorage.removeItem(COPY_KEY);
  for (const listener of listeners) listener();
}

export function deviceCopy(): DeviceCopy | null {
  return current;
}

export function subscribeDeviceCopy(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function folderName(uri: string): string {
  const path = decodeURIComponent(uri).split('/tree/').pop() ?? uri;
  return (
    path
      .replace(/^primary:/, '')
      .split(/[:/]/)
      .filter(Boolean)
      .pop() ?? path
  );
}

async function writeCopy(target: DeviceCopy): Promise<void> {
  const backup = await exportBackup(await localContext());
  const directory = new Directory(target.uri);
  for (const item of directory.list()) {
    if (item instanceof File && item.name === COPY_NAME) item.delete();
  }
  await directory.createFile(COPY_NAME, 'application/json').write(JSON.stringify(backup));
}

export async function saveDeviceCopy(): Promise<void> {
  const target = current;
  if (!target) return;
  try {
    await writeCopy(target);
    if (current?.uri === target.uri) update({ ...target, savedAt: new Date().toISOString(), failed: false });
  } catch {
    if (current?.uri === target.uri) update({ ...target, failed: true });
  }
}

function scheduleCopy(): void {
  if (!current) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void saveDeviceCopy();
  }, COPY_DELAY_MS);
}

onLocalChange(scheduleCopy);

export async function chooseCopyFolder(): Promise<boolean> {
  let directory: Directory;
  try {
    directory = await Directory.pickDirectoryAsync();
  } catch {
    return false;
  }
  update({ uri: directory.uri, folder: folderName(directory.uri), savedAt: null, failed: false });
  await saveDeviceCopy();
  return true;
}

export function stopDeviceCopy(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  update(null);
}

export async function eraseDeviceData(): Promise<void> {
  stopDeviceCopy();
  await eraseUserData(await localContext());
}
