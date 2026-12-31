import type { LivingDexSettings } from '../backend/api';
import type { FormKind } from '../reference';
import { type LocalContext } from './context';

export async function readLivingDexSettings(context: LocalContext): Promise<LivingDexSettings | null> {
  const row = await context.db.first<{ normal_kinds: string; shiny_kinds: string }>(
    'SELECT normal_kinds, shiny_kinds FROM living_dex_settings WHERE id = 1',
  );
  return row
    ? { normal: JSON.parse(row.normal_kinds) as FormKind[], shiny: JSON.parse(row.shiny_kinds) as FormKind[] }
    : null;
}

export async function updateLivingDexSettings(
  context: LocalContext,
  mode: 'normal' | 'shiny',
  kinds: FormKind[],
): Promise<void> {
  const column = mode === 'normal' ? 'normal_kinds' : 'shiny_kinds';
  await context.db.run(`UPDATE living_dex_settings SET ${column} = ?, updated_at = ? WHERE id = 1`, [
    JSON.stringify(kinds),
    context.now(),
  ]);
}
