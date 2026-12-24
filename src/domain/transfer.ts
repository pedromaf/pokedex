export type StorageKind = 'home' | 'bank';

export type MoveBlock = 'home_to_bank' | 'form_not_in_bank' | 'origin_not_in_bank' | 'slot_occupied';

export type PlacementFacts = {
  formBankCompatible: boolean;
  originBankCompatible: boolean | null;
  reachedHome: boolean;
  currentKind: StorageKind | null;
};

export function placementBlock(pokemon: PlacementFacts, target: StorageKind): MoveBlock | null {
  if (target === 'home') return null;
  if (pokemon.reachedHome || pokemon.currentKind === 'home') return 'home_to_bank';
  if (!pokemon.formBankCompatible) return 'form_not_in_bank';
  if (pokemon.originBankCompatible === false) return 'origin_not_in_bank';
  return null;
}

export function moveBlock(
  moving: PlacementFacts,
  target: StorageKind,
  occupant: PlacementFacts | null,
): MoveBlock | null {
  const block = placementBlock(moving, target);
  if (block) return block;
  if (!occupant) return null;
  if (moving.currentKind === null) return 'slot_occupied';
  return placementBlock({ ...occupant, currentKind: target }, moving.currentKind);
}

export function isOneWayTransfer(from: StorageKind | null, to: StorageKind): boolean {
  return from === 'bank' && to === 'home';
}

const knownBlocks: readonly MoveBlock[] = ['home_to_bank', 'form_not_in_bank', 'origin_not_in_bank', 'slot_occupied'];

export function moveBlockFromHint(hint: string | null | undefined): MoveBlock | null {
  return knownBlocks.find((block) => block === hint) ?? null;
}
