import { rule } from './errors';
import { type Sql } from './sql';

export type GameInfo = {
  id: number;
  slug: string;
  name: string;
  versionGroupId: number;
  versionGroupSlug: string;
  generationId: number;
  platform: string;
  boxCount: number;
  slotsPerBox: number;
  receivesTransfers: boolean;
};

type GameRow = {
  id: number;
  slug: string;
  name: string;
  version_group_id: number;
  version_group_slug: string;
  generation_id: number;
  platform: string;
  box_count: number;
  slots_per_box: number;
  receives_transfers: number;
};

export async function gameInfo(sql: Sql, gameId: number): Promise<GameInfo> {
  const row = await sql.first<GameRow>(
    `SELECT g.id, g.slug, g.name, g.version_group_id, vg.slug AS version_group_slug, vg.generation_id,
            g.platform, g.box_count, g.slots_per_box, g.receives_transfers
     FROM ref.games g JOIN ref.version_groups vg ON vg.id = g.version_group_id
     WHERE g.id = ?`,
    [gameId],
  );
  if (!row) rule(`Unknown game ${gameId}`, null, '23503');
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    versionGroupId: row.version_group_id,
    versionGroupSlug: row.version_group_slug,
    generationId: row.generation_id,
    platform: row.platform,
    boxCount: row.box_count,
    slotsPerBox: row.slots_per_box,
    receivesTransfers: row.receives_transfers === 1,
  };
}
