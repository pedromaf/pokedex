import { type SqlRow } from './sql.ts';

export type MegaDexConfig = {
  entries: { form: string; stone: string | null }[];
};

export function buildMegaDex(config: MegaDexConfig, forms: SqlRow[]): SqlRow[] {
  const formsBySlug = new Map(forms.map((form) => [String(form.slug), form]));
  const seen = new Set<string>();
  return config.entries.map((entry, index) => {
    const form = formsBySlug.get(entry.form);
    if (!form) throw new Error(`Mega dex form ${entry.form} does not exist`);
    if (form.kind !== 'mega') throw new Error(`Mega dex form ${entry.form} is not a Mega Evolution`);
    if (seen.has(entry.form)) throw new Error(`Mega dex form ${entry.form} is listed twice`);
    seen.add(entry.form);
    return { sort_order: index + 1, form_id: form.id, stone_slug: entry.stone };
  });
}
