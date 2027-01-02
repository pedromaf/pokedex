import type { Backend } from '../backend/api';
import { exportBackup, importBackup } from './backup';
import { type LocalContext } from './context';
import { listHomeRegistrations, removeHomeRegistrations } from './home-registry';
import { applyDraft, createDraft, listDrafts, removeDraft, updateDraft } from './drafts';
import {
  readLivingDexSettings,
  readSaveDexSettings,
  updateLivingDexSettings,
  updateSaveDexSettings,
} from './living-dex';
import { createSave, listSaves, readProgress, removeSave, setProgress, touchSave, updateSave } from './saves';
import {
  createPokemon,
  firstFreeSlot,
  insertPokemonRecords,
  listPokemon,
  listStorages,
  moveGroup,
  movePokemon,
  removePokemon,
  renameBox,
  setBoxOrder,
  setPositions,
  updatePokemon,
} from './storage';
import { cancelSession, commitSession, currentSession, startSession, updateSession } from './transfer';

export function createLocalBackend(open: () => Promise<LocalContext>): Backend {
  const run =
    <A extends unknown[], R>(work: (context: LocalContext, ...args: A) => Promise<R>) =>
    async (...args: A) =>
      work(await open(), ...args);

  return {
    storage: {
      list: run(listStorages),
      pokemon: run(listPokemon),
      move: run(movePokemon),
      moveGroup: run(moveGroup),
      setPositions: run(setPositions),
      create: run(createPokemon),
      insert: run(insertPokemonRecords),
      update: run(updatePokemon),
      remove: run(removePokemon),
      renameBox: run(renameBox),
      setBoxOrder: run(setBoxOrder),
      firstFreeSlot: run(firstFreeSlot),
    },
    saves: {
      list: run(listSaves),
      touch: run(touchSave),
      create: run(createSave),
      update: run(updateSave),
      remove: run(removeSave),
      progress: run(readProgress),
      setProgress: run(setProgress),
    },
    homeRegistry: { list: run(listHomeRegistrations), remove: run(removeHomeRegistrations) },
    livingDex: { settings: run(readLivingDexSettings), update: run(updateLivingDexSettings) },
    saveDex: { settings: run(readSaveDexSettings), update: run(updateSaveDexSettings) },
    drafts: {
      list: run(listDrafts),
      create: run(createDraft),
      update: run(updateDraft),
      remove: run(removeDraft),
      apply: run(applyDraft),
    },
    transfer: {
      current: run(currentSession),
      start: run(startSession),
      update: run(updateSession),
      commit: run(commitSession),
      cancel: run(cancelSession),
    },
    backup: { exportBackup: run(exportBackup), importBackup: run(importBackup) },
  };
}
