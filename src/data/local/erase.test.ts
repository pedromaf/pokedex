import { describe, expect, it } from 'vitest';

import { eraseUserData } from './bootstrap';
import { renameBox } from './storage';
import { fixture } from './test-fixture';

describe('erasing the data on the device', () => {
  it('removes saves, Pokémon and box names and starts over with empty HOME and Bank', async () => {
    const f = await fixture();
    await f.saveOf('scarlet');
    await f.add(25, 'home', 0);
    await f.add(906, 'save:scarlet', 0);
    await renameBox(f.context, await f.box('home'), 'Favourites');

    await eraseUserData(f.context);

    const count = async (table: string) =>
      (await f.context.db.first<{ total: number }>(`SELECT count(*) AS total FROM ${table}`))?.total;
    expect(await count('saves')).toBe(0);
    expect(await count('owned_pokemon')).toBe(0);
    expect(await count('save_form_progress')).toBe(0);
    expect(await count('boxes WHERE name IS NOT NULL')).toBe(0);
    const storages = await f.context.db.all<{ kind: string }>('SELECT kind FROM storages ORDER BY kind');
    expect(storages.map((row) => row.kind)).toEqual(['bank', 'home']);
    expect(await count('boxes')).toBe(400);
    expect(await count('living_dex_settings')).toBe(1);
  });
});
