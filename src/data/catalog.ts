import { useQuery } from '@tanstack/react-query';

import { buildCatalog, type CatalogGroup } from '@/domain/catalog';

import { supabase } from './supabase';

async function fetchCatalog(): Promise<CatalogGroup[]> {
  const [versionGroups, games, pokedexes] = await Promise.all([
    supabase.from('version_groups').select('id, slug, name, generation_id, sort_order, supports_saves'),
    supabase
      .from('games')
      .select(
        'id, slug, name, version_group_id, sort_order, platform, box_count, slots_per_box, receives_transfers, supports_saves',
      ),
    supabase.from('pokedexes').select('id, slug, name, version_group_id, dlc_version_group_id, sort_order'),
  ]);
  for (const result of [versionGroups, games, pokedexes]) {
    if (result.error) throw result.error;
  }

  return buildCatalog(
    (versionGroups.data ?? []).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      generationId: row.generation_id,
      sortOrder: row.sort_order,
      supportsSaves: row.supports_saves,
    })),
    (games.data ?? []).map((row) => ({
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
    (pokedexes.data ?? []).map((row) => ({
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
