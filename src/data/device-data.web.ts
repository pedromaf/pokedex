export const deviceDataSupported = false;

export type DeviceCopy = { uri: string; folder: string; savedAt: string | null; failed: boolean };

export function deviceCopy(): DeviceCopy | null {
  return null;
}

export function subscribeDeviceCopy(_listener: () => void): () => void {
  return () => {};
}

export async function saveDeviceCopy(): Promise<void> {}

export async function chooseCopyFolder(): Promise<boolean> {
  return false;
}

export function stopDeviceCopy(): void {}

export async function eraseDeviceData(): Promise<void> {}
