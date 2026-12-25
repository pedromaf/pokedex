export function progressPercent(done: number, total: number): number {
  if (total <= 0 || done <= 0) return 0;
  const ratio = Math.min(1, done / total);
  return ratio < 0.1 ? Math.floor(ratio * 1000) / 10 : Math.floor(ratio * 100);
}

export function formatPercent(done: number, total: number, locale: string): string {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const percent = progressPercent(done, total);
  if (percent === 0 && done > 0 && total > 0) return `<${format.format(0.1)}%`;
  return `${format.format(percent)}%`;
}
