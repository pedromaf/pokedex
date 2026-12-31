export function defaultServerUrl(): string {
  return process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
}

export function serverUrl(): string {
  return defaultServerUrl();
}

export function normalizeServerUrl(value: string): string | null {
  return value.trim() || null;
}

export function setServerUrl(_url: string | null): void {}
