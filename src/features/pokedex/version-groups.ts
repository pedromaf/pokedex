import { type PokedataCommon } from '@/domain/pokedata';

const JAPANESE_GROUPS: Record<number, number> = { 28: 0.8, 29: 0.9 };

export function isJapaneseGroup(versionGroupId: number): boolean {
  return versionGroupId in JAPANESE_GROUPS;
}

export function versionGroupRank(versionGroupId: number): number {
  return JAPANESE_GROUPS[versionGroupId] ?? versionGroupId;
}

export function versionGroupNames(common: PokedataCommon): Map<number, string> {
  const names = new Map<number, string[]>();
  for (const id of Object.keys(common.versions)
    .map(Number)
    .sort((a, b) => a - b)) {
    const version = common.versions[id];
    names.set(version.versionGroupId, [...(names.get(version.versionGroupId) ?? []), version.name]);
  }
  return new Map([...names].map(([groupId, list]) => [groupId, list.join(' / ')]));
}
