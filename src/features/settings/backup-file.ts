import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export const backupFilesSupported = true;

const BACKUP_TYPE = 'application/json';

async function shareTextFile(name: string, text: string): Promise<void> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: BACKUP_TYPE, dialogTitle: name });
  }
}

export function saveTextFile(name: string, text: string): void {
  shareTextFile(name, text).catch(() => undefined);
}

export async function pickTextFile(): Promise<string | null> {
  try {
    const picked = await File.pickFileAsync({ mimeTypes: [BACKUP_TYPE, 'text/plain', '*/*'] });
    if (picked.canceled) return null;
    return await picked.result.text();
  } catch {
    return null;
  }
}
