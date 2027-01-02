import { type FormProgress, type ProgressMap } from '@/domain/dex';
import { type GroupPlacement } from '@/domain/group-move';
import { type SlotRef } from '@/domain/layout';
import { type Connection, type StorageRef } from '@/domain/transfer';
import { type BoxRenames, type SessionMove } from '@/domain/transfer-session';
import { type DraftPlacement } from '@/domain/sandbox';

import { type FormGender, type FormKind } from '../reference';

export type Box = {
  id: string;
  position: number;
  defaultNumber: number;
  name: string | null;
};

export type StorageSave = {
  id: string;
  name: string;
  gameId: number;
  gameSlug: string;
  gameName: string;
  trainerName: string;
  trainerId: string;
};

export type Storage = StorageRef & {
  slotsPerBox: number;
  layoutVersion: number;
  boxes: Box[];
  save: StorageSave | null;
};

export type OwnedPokemon = {
  id: string;
  formId: number;
  gender: FormGender | null;
  isShiny: boolean;
  level: number | null;
  isAlpha: boolean;
  hasGigantamax: boolean;
  ballId: number | null;
  originGameId: number | null;
  originPokedexId: number | null;
  originDexNational: boolean;
  otName: string | null;
  otId: string | null;
  nickname: string | null;
  notes: string | null;
  countsForLivingDex: boolean;
  reachedHome: boolean;
  boxId: string | null;
  slot: number | null;
};

export type PokemonDetails = Omit<OwnedPokemon, 'id' | 'reachedHome' | 'boxId' | 'slot'>;

export type CreatePokemonInput = Partial<PokemonDetails> & { formId: number; target: SlotRef | null };

export type PositionChange = { id: string; box: string | null; slot: number | null };

export type Save = {
  id: string;
  gameId: number;
  name: string;
  trainerName: string;
  trainerId: string;
  createdAt: string;
  lastOpenedAt: string;
};

export type SaveInput = { gameId: number; trainerName: string; trainerId: string };

export type ProgressList = 'dex' | 'mega';

export type ProgressChange = { formId: number; progress: FormProgress | null };

export type LivingDexSettings = Record<'normal' | 'shiny', readonly FormKind[]>;

export type SaveDexSettings = { otherGames: boolean; everyDex: boolean };

export type LayoutDraft = {
  id: string;
  storageId: string;
  name: string;
  baseLayoutVersion: number;
  boxOrder: string[];
  placements: DraftPlacement[];
  updatedAt: string;
};

export type DraftChange = Partial<Pick<LayoutDraft, 'name' | 'boxOrder' | 'placements'>> & { id: string };

export type ApplyResult = 'applied' | 'conflict';

export type TransferSession = {
  saveId: string;
  storageId: string;
  moves: SessionMove[];
  renames: BoxRenames;
  revision: number;
};

export type BackupSummary = { saves: number; pokemon: number };

export type HomeRegistration = {
  id: string;
  formId: number;
  isShiny: boolean;
  originGameId: number | null;
  originPokedexId: number | null;
  originDexNational: boolean;
};

export type Backend = {
  storage: {
    list(): Promise<Storage[]>;
    pokemon(): Promise<OwnedPokemon[]>;
    move(pokemonId: string, target: SlotRef | null): Promise<void>;
    moveGroup(boxId: string, placements: GroupPlacement[]): Promise<void>;
    setPositions(positions: PositionChange[]): Promise<void>;
    create(input: CreatePokemonInput): Promise<OwnedPokemon>;
    insert(records: OwnedPokemon[]): Promise<void>;
    update(id: string, details: Partial<PokemonDetails>): Promise<void>;
    remove(ids: string[]): Promise<void>;
    renameBox(boxId: string, name: string | null): Promise<void>;
    setBoxOrder(storageId: string, boxIds: string[]): Promise<void>;
    firstFreeSlot(kind: Connection): Promise<SlotRef | null>;
  };
  saves: {
    list(): Promise<Save[]>;
    touch(id: string, openedAt: string): Promise<void>;
    create(input: SaveInput): Promise<string>;
    update(id: string, input: Omit<SaveInput, 'gameId'>): Promise<void>;
    remove(id: string): Promise<void>;
    progress(saveId: string, list: ProgressList, pokedexId: number | null): Promise<ProgressMap>;
    setProgress(
      saveId: string,
      list: ProgressList,
      pokedexId: number | null,
      changes: ProgressChange[],
    ): Promise<void>;
  };
  homeRegistry: {
    list(): Promise<HomeRegistration[]>;
    remove(ids: string[]): Promise<void>;
  };
  livingDex: {
    settings(): Promise<LivingDexSettings | null>;
    update(mode: 'normal' | 'shiny', kinds: FormKind[]): Promise<void>;
  };
  saveDex: {
    settings(): Promise<SaveDexSettings | null>;
    update(patch: Partial<SaveDexSettings>): Promise<void>;
  };
  drafts: {
    list(): Promise<LayoutDraft[]>;
    create(storageId: string, name: string): Promise<LayoutDraft>;
    update(change: DraftChange): Promise<void>;
    remove(id: string): Promise<void>;
    apply(id: string, force: boolean): Promise<ApplyResult>;
  };
  transfer: {
    current(): Promise<TransferSession | null>;
    start(saveId: string, kind: Connection): Promise<TransferSession>;
    update(moves: SessionMove[], renames: BoxRenames, revision: number): Promise<void>;
    commit(revision: number): Promise<void>;
    cancel(): Promise<void>;
  };
  backup: {
    exportBackup(): Promise<unknown>;
    importBackup(backup: unknown): Promise<BackupSummary>;
  };
};
