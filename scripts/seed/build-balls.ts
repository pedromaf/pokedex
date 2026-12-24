import { type CsvRow } from './csv.ts';
import { ENGLISH_LANGUAGE_ID } from './pokeapi.ts';
import { type SqlRow } from './sql.ts';

const STANDARD_BALLS = '34';
const SPECIAL_BALLS = '33';
const APRICORN_BALLS = '39';
const HISUIAN_PREFIX = 'la';
const LEADING_BALLS = ['poke-ball', 'great-ball', 'ultra-ball', 'master-ball'];

function categoryRank(item: CsvRow): number {
  if (item.identifier.startsWith(HISUIAN_PREFIX)) return 3;
  if (item.category_id === APRICORN_BALLS) return 2;
  if (item.category_id === SPECIAL_BALLS) return 1;
  return 0;
}

function leadingRank(slug: string): number {
  const index = LEADING_BALLS.indexOf(slug);
  return index === -1 ? LEADING_BALLS.length : index;
}

export function buildBalls(items: CsvRow[], itemNames: CsvRow[]): SqlRow[] {
  const names = new Map(
    itemNames.filter((row) => row.local_language_id === ENGLISH_LANGUAGE_ID).map((row) => [row.item_id, row.name]),
  );
  const categories = new Set([STANDARD_BALLS, SPECIAL_BALLS, APRICORN_BALLS]);

  return items
    .filter((item) => categories.has(item.category_id))
    .sort(
      (a, b) =>
        categoryRank(a) - categoryRank(b) ||
        leadingRank(a.identifier) - leadingRank(b.identifier) ||
        Number(a.id) - Number(b.id),
    )
    .map((item, index) => {
      const name = names.get(item.id);
      if (!name) throw new Error(`Ball ${item.identifier} has no English name`);
      return {
        id: Number(item.id),
        slug: item.identifier,
        name,
        is_hisuian: item.identifier.startsWith(HISUIAN_PREFIX),
        sort_order: (index + 1) * 10,
      };
    });
}
