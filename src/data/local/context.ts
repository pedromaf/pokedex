import { type Database } from './sql';

export type LocalContext = {
  db: Database;
  newId: () => string;
  now: () => string;
};

export const HOME_BOXES = 300;
export const BANK_BOXES = 100;
export const SLOTS_PER_BOX = 30;
export const DEFAULT_LIVING_DEX_KINDS = ['default', 'regional', 'gender', 'alternate', 'cosmetic'];
