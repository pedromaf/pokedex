import type { LivingDexSettings, SaveDexSettings } from '../backend/api';
import type { FormKind } from '../reference';
import { type LocalContext } from './context';
import { everyDexOn, mergeSaveDexes } from './save-dex';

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

export async function readSaveDexSettings(context: LocalContext): Promise<SaveDexSettings | null> {
  const row = await context.db.first<{ save_dex_other_games: number; save_dex_every_dex: number }>(
    'SELECT save_dex_other_games, save_dex_every_dex FROM living_dex_settings WHERE id = 1',
  );
  return row ? { otherGames: row.save_dex_other_games === 1, everyDex: row.save_dex_every_dex === 1 } : null;
}

export async function updateSaveDexSettings(
  context: LocalContext,
  patch: Partial<SaveDexSettings>,
): Promise<void> {
  await context.db.transaction(async (tx) => {
    const merge = patch.everyDex === true && !(await everyDexOn(tx));
    await tx.run(
      `UPDATE living_dex_settings SET save_dex_other_games = coalesce(?, save_dex_other_games),
         save_dex_every_dex = coalesce(?, save_dex_every_dex), updated_at = ? WHERE id = 1`,
      [flag(patch.otherGames), flag(patch.everyDex), context.now()],
    );
    if (merge) await mergeSaveDexes(tx, context.now());
  });
}

function flag(value: boolean | undefined): number | null {
  return value === undefined ? null : value ? 1 : 0;
}
