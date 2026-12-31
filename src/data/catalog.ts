import { useQuery } from '@tanstack/react-query';

import { buildCatalog, type CatalogGroup } from '@/domain/catalog';

import { selectReferenceRows } from './backend/reference-rows';
import { type Tables } from './database.types';

const VERSION_GROUP_COLUMNS = [
  'id',
  'slug',
  'name',
  'generation_id',
  'sort_order',
  'supports_saves',
] as const;
const GAME_COLUMNS = [
  'id',
  'slug',
  'name',
  'version_group_id',
  'sort_order',
  'platform',
  'box_count',
  'slots_per_box',
  'receives_transfers',
  'supports_saves',
] as const;
const POKEDEX_COLUMNS = [
  'id',
  'slug',
  'name',
  'version_group_id',
  'dlc_version_group_id',
  'sort_order',
] as const;

async function fetchCatalog(): Promise<CatalogGroup[]> {
  const [versionGroups, games, pokedexes] = await Promise.all([
    selectReferenceRows<Pick<Tables<'version_groups'>, (typeof VERSION_GROUP_COLUMNS)[number]>>(
      'version_groups',
      VERSION_GROUP_COLUMNS,
    ),
    selectReferenceRows<Pick<Tables<'games'>, (typeof GAME_COLUMNS)[number]>>('games', GAME_COLUMNS),
    selectReferenceRows<Pick<Tables<'pokedexes'>, (typeof POKEDEX_COLUMNS)[number]>>(
      'pokedexes',
      POKEDEX_COLUMNS,
    ),
  ]);

  return buildCatalog(
    versionGroups.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      generationId: row.generation_id,
      sortOrder: row.sort_order,
      supportsSaves: row.supports_saves,
    })),
    games.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      versionGroupId: row.version_group_id,
      sortOrder: row.sort_order,
      platform: row.platform,
      boxCount: row.box_count,
      slotsPerBox: row.slots_per_box,
      receivesTransfers: row.receives_transfers,
      supportsSaves: row.supports_saves,
    })),
    pokedexes.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      versionGroupId: row.version_group_id,
      dlcVersionGroupId: row.dlc_version_group_id,
      sortOrder: row.sort_order,
    })),
  );
}

export function useCatalog() {
  return useQuery({
    queryKey: ['catalog'],
    queryFn: fetchCatalog,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}
