export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function matchesSearch(query: string, name: string, numbers: readonly number[]): boolean {
  const normalized = normalizeSearch(query);
  if (!normalized) return true;
  const number = /^#?\d+$/.test(normalized) ? Number(normalized.replace('#', '')) : null;
  if (number !== null) return numbers.includes(number);
  return normalizeSearch(name).includes(normalized);
}
