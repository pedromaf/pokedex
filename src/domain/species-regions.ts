import { generationRegion } from './game-regions';

type RegionSpecies = { id: number; generationId: number };

export type RegionSection<T extends RegionSpecies> = {
  region: string;
  generationId: number;
  species: T[];
};

const HISUI_FIRST = 899;
const HISUI_LAST = 905;
const HISUI_GENERATION = 8;

export function speciesRegion(species: RegionSpecies): string {
  if (species.id >= HISUI_FIRST && species.id <= HISUI_LAST) return 'Hisui';
  return generationRegion(species.generationId);
}

export function generationRegions(generationId: number): string[] {
  const main = generationRegion(generationId);
  return generationId === HISUI_GENERATION ? [main, 'Hisui'] : [main];
}

export function groupByRegion<T extends RegionSpecies>(species: T[]): RegionSection<T>[] {
  const sections: RegionSection<T>[] = [];
  const byRegion = new Map<string, RegionSection<T>>();
  for (const entry of [...species].sort((a, b) => a.id - b.id)) {
    const region = speciesRegion(entry);
    let section = byRegion.get(region);
    if (!section) {
      section = { region, generationId: entry.generationId, species: [] };
      byRegion.set(region, section);
      sections.push(section);
    }
    section.species.push(entry);
  }
  return sections;
}
