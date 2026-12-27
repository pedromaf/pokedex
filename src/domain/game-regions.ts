type RegionGroup = { slug: string; generationId: number };

const GENERATION_REGIONS: Record<number, string> = {
  1: 'Kanto',
  2: 'Johto',
  3: 'Hoenn',
  4: 'Sinnoh',
  5: 'Unova',
  6: 'Kalos',
  7: 'Alola',
  8: 'Galar',
  9: 'Paldea',
};

const GROUP_REGIONS: Record<string, string> = {
  'firered-leafgreen': 'Kanto',
  'heartgold-soulsilver': 'Johto',
  'omega-ruby-alpha-sapphire': 'Hoenn',
  'lets-go-pikachu-lets-go-eevee': 'Kanto',
  'brilliant-diamond-shining-pearl': 'Sinnoh',
  'legends-arceus': 'Hisui',
  'legends-za': 'Kalos',
};

export function generationRegion(generationId: number): string {
  return GENERATION_REGIONS[generationId] ?? '';
}

export function gameRegion(group: RegionGroup): string {
  return GROUP_REGIONS[group.slug] ?? generationRegion(group.generationId);
}
