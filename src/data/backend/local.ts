import { type Backend } from './api';

function unavailable(): Promise<never> {
  return Promise.reject(new Error('On-device data is not available yet'));
}

export const localBackend: Backend = {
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
    list: unavailable,
    touch: unavailable,
    create: unavailable,
    update: unavailable,
    remove: unavailable,
    progress: unavailable,
    setProgress: unavailable,
  },
  livingDex: { settings: unavailable, update: unavailable },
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
