const SERVER_URL_KEY = 'pokedex.serverUrl';

export function defaultServerUrl(): string {
  return process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
}

function storedServerUrl(): string | null {
  return typeof localStorage === 'undefined' ? null : localStorage.getItem(SERVER_URL_KEY);
}

export function serverUrl(): string {
  return storedServerUrl() || defaultServerUrl();
}

export function normalizeServerUrl(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const url = new URL(withScheme);
    return url.hostname ? `${url.protocol}//${url.host}` : null;
  } catch {
    return null;
  }
}

export function setServerUrl(url: string | null): void {
  if (typeof localStorage === 'undefined') return;
  if (url === null || url === defaultServerUrl()) localStorage.removeItem(SERVER_URL_KEY);
  else localStorage.setItem(SERVER_URL_KEY, url);
}
