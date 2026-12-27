export type StorageKind = 'home' | 'bank' | 'save';

export type Connection = 'home' | 'bank';

export type StorageRef = {
  id: string;
  kind: StorageKind;
  connection: Connection | null;
  receives: boolean;
};

export type MoveBlock =
  | 'home_to_bank'
  | 'form_not_in_bank'
  | 'origin_not_in_bank'
  | 'slot_occupied'
  | 'save_to_save'
  | 'wrong_connection'
  | 'game_not_receiving'
  | 'form_not_in_game'
  | 'origin_not_in_game'
  | 'session_locked';

export type PlacementFacts = {
  formBankCompatible: boolean;
  originBankCompatible: boolean | null;
  reachedHome: boolean;
  current: StorageRef | null;
};

const HOME_PLATFORMS: ReadonlySet<string> = new Set(['switch', 'mobile']);

export function connectionOfPlatform(platform: string): Connection {
  return HOME_PLATFORMS.has(platform) ? 'home' : 'bank';
}

export function connectionOf(storage: StorageRef): Connection {
  return storage.kind === 'save' ? (storage.connection ?? 'home') : storage.kind;
}

export function placementBlock(pokemon: PlacementFacts, target: StorageRef): MoveBlock | null {
  const current = pokemon.current;
  if (current?.id === target.id) return null;

  if (target.kind === 'save') {
    if (current?.kind === 'save') return 'save_to_save';
    if (current) {
      if (current.kind !== target.connection) return 'wrong_connection';
      if (!target.receives) return 'game_not_receiving';
    }
    return null;
  }

  if (current?.kind === 'save' && current.connection !== target.kind) return 'wrong_connection';
  if (target.kind === 'home') return null;
  if (pokemon.reachedHome || current?.kind === 'home') return 'home_to_bank';
  if (!pokemon.formBankCompatible) return 'form_not_in_bank';
  if (pokemon.originBankCompatible === false) return 'origin_not_in_bank';
  return null;
}

export function moveBlock(
  moving: PlacementFacts,
  target: StorageRef,
  occupant: PlacementFacts | null,
): MoveBlock | null {
  const block = placementBlock(moving, target);
  if (block) return block;
  if (!occupant) return null;
  if (moving.current === null) return 'slot_occupied';
  return placementBlock({ ...occupant, current: target }, moving.current);
}

export const LETS_GO_GROUP = 'lets-go-pikachu-lets-go-eevee';

const LETS_GO_ORIGINS: ReadonlySet<string> = new Set([LETS_GO_GROUP, 'pokemon-go']);

export type GameEntryFacts = {
  formInGame: boolean;
  originGroup: string | null;
  fromStorage: boolean;
};

export function gameEntryBlock(targetGroup: string, entry: GameEntryFacts): MoveBlock | null {
  if (!entry.formInGame) return 'form_not_in_game';
  if (
    entry.fromStorage &&
    targetGroup === LETS_GO_GROUP &&
    entry.originGroup !== null &&
    !LETS_GO_ORIGINS.has(entry.originGroup)
  )
    return 'origin_not_in_game';
  return null;
}

export function isOneWayTransfer(from: StorageRef | null, to: StorageRef): boolean {
  if (!from || from.id === to.id) return false;
  if (from.kind === 'bank') return to.kind === 'home';
  return from.kind === 'save' && to.kind !== 'save' && !from.receives;
}

const knownBlocks: readonly MoveBlock[] = [
  'home_to_bank',
  'form_not_in_bank',
  'origin_not_in_bank',
  'slot_occupied',
  'save_to_save',
  'wrong_connection',
  'game_not_receiving',
  'form_not_in_game',
  'origin_not_in_game',
  'session_locked',
];

export function moveBlockFromHint(hint: string | null | undefined): MoveBlock | null {
  return knownBlocks.find((block) => block === hint) ?? null;
}
