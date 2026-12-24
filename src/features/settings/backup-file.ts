export const backupFilesSupported = false;

export const saveTextFile: (name: string, text: string) => void = () => undefined;

export const pickTextFile: () => Promise<string | null> = () => Promise.resolve(null);
