import { damageFactor, type PokedataCommon, type PokedataSpecies } from '../../domain/pokedata';
import { versionGroupRank } from './version-groups';

const ATTACK_TYPE_LIMIT = 18;
const STEPS_PER_EGG_CYCLE = 257;

export type StatRange = { min: number; max: number };

export function statRange(index: number, base: number): StatRange {
  if (index === 0) {
    if (base === 1) return { min: 1, max: 1 };
    return { min: 2 * base + 110, max: 2 * base + 204 };
  }
  return { min: Math.floor((2 * base + 5) * 0.9), max: Math.floor((2 * base + 99) * 1.1) };
}

export function eggSteps(cycles: number): number {
  return cycles * STEPS_PER_EGG_CYCLE;
}

export type DefenseEntry = { typeId: number; slug: string; factor: number };

export type DefenseGroups = {
  weak: DefenseEntry[];
  resist: DefenseEntry[];
  immune: DefenseEntry[];
  normal: DefenseEntry[];
};

export function defenseGroups(common: PokedataCommon, defendTypes: readonly number[]): DefenseGroups {
  const groups: DefenseGroups = { weak: [], resist: [], immune: [], normal: [] };
  const attackTypes = Object.entries(common.types)
    .map(([id, type]) => ({ typeId: Number(id), slug: type.slug }))
    .filter((type) => type.typeId <= ATTACK_TYPE_LIMIT)
    .sort((a, b) => a.typeId - b.typeId);
  for (const type of attackTypes) {
    const entry = { ...type, factor: damageFactor(common, type.typeId, defendTypes) };
    if (entry.factor === 0) groups.immune.push(entry);
    else if (entry.factor > 1) groups.weak.push(entry);
    else if (entry.factor < 1) groups.resist.push(entry);
    else groups.normal.push(entry);
  }
  groups.weak.sort((a, b) => b.factor - a.factor);
  groups.resist.sort((a, b) => a.factor - b.factor);
  return groups;
}

export type EntryText = { text: string; versionIds: number[] };

export type EntryGeneration = { generationId: number; entries: EntryText[] };

export function entryGenerations(
  flavor: PokedataSpecies['flavor'],
  common: PokedataCommon,
): EntryGeneration[] {
  const rank = (versionId: number) => versionGroupRank(common.versions[versionId]?.versionGroupId ?? 0);
  const ordered = [...flavor].sort(([a], [b]) => rank(b) - rank(a) || a - b);
  const generations: EntryGeneration[] = [];
  for (const [versionId, text] of ordered) {
    const generationId = common.versions[versionId]?.generationId ?? 0;
    let generation = generations.find((entry) => entry.generationId === generationId);
    if (!generation) {
      generation = { generationId, entries: [] };
      generations.push(generation);
    }
    const existing = generation.entries.find((entry) => entry.text === text);
    if (existing) existing.versionIds.push(versionId);
    else generation.entries.push({ text, versionIds: [versionId] });
  }
  return generations;
}
