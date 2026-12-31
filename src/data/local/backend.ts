import type { Backend } from '../backend/api';
import { type LocalContext } from './context';
import { readLivingDexSettings, updateLivingDexSettings } from './living-dex';
import { createSave, listSaves, readProgress, removeSave, setProgress, touchSave, updateSave } from './saves';

function unavailable(): Promise<never> {
  return Promise.reject(new Error('On-device data is not available yet'));
}

export function createLocalBackend(open: () => Promise<LocalContext>): Backend {
  const run =
    <A extends unknown[], R>(work: (context: LocalContext, ...args: A) => Promise<R>) =>
    async (...args: A) =>
      work(await open(), ...args);

  return {
    storage: {
      list: unavailable,
      pokemon: unavailable,
      move: unavailable,
      moveGroup: unavailable,
      setPositions: unavailable,
      create: unavailable,
      insert: unavailable,
      update: unavailable,
      remove: unavailable,
      renameBox: unavailable,
      setBoxOrder: unavailable,
      firstFreeSlot: unavailable,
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
    livingDex: { settings: run(readLivingDexSettings), update: run(updateLivingDexSettings) },
    drafts: {
      list: unavailable,
      create: unavailable,
      update: unavailable,
      remove: unavailable,
      apply: unavailable,
    },
    transfer: {
      current: unavailable,
      start: unavailable,
      update: unavailable,
      commit: unavailable,
      cancel: unavailable,
    },
    backup: { exportBackup: unavailable, importBackup: unavailable },
  };
}
