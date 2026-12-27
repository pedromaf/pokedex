export const NICKNAME_MAX_LENGTH = 12;
export const TRAINER_NAME_MAX_LENGTH = 12;
export const LEGACY_TRAINER_NAME_MAX_LENGTH = 7;
const LAST_LEGACY_NAME_GENERATION = 5;
export const TRAINER_ID_MAX_LENGTH = 6;
export const LEGACY_TRAINER_ID_MAX_LENGTH = 5;
export const LEGACY_TRAINER_ID_MAX = 65535;
const LAST_LEGACY_ID_GENERATION = 6;
export const MAX_SAVES_PER_GAME = 5;

export function trainerNameMaxLength(generationId: number | null | undefined): number {
  return generationId != null && generationId <= LAST_LEGACY_NAME_GENERATION
    ? LEGACY_TRAINER_NAME_MAX_LENGTH
    : TRAINER_NAME_MAX_LENGTH;
}

function legacyId(generationId: number | null | undefined): boolean {
  return generationId != null && generationId <= LAST_LEGACY_ID_GENERATION;
}

export function trainerIdMaxLength(generationId: number | null | undefined): number {
  return legacyId(generationId) ? LEGACY_TRAINER_ID_MAX_LENGTH : TRAINER_ID_MAX_LENGTH;
}

export function trainerIdFits(trainerId: string, generationId: number | null | undefined): boolean {
  if (trainerId === '') return true;
  if (trainerId.length > trainerIdMaxLength(generationId)) return false;
  return !legacyId(generationId) || Number(trainerId) <= LEGACY_TRAINER_ID_MAX;
}

export function saveName(trainerName: string, trainerId: string): string {
  return `${trainerName} (${trainerId})`;
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export const MAX_LEVEL = 100;
export const DEFAULT_LEVEL = 50;

export function levelInput(value: string): string {
  const digits = digitsOnly(value).replace(/^0+/, '');
  return digits !== '' && Number(digits) > MAX_LEVEL ? String(MAX_LEVEL) : digits;
}

export function parseLevel(value: string): number | null {
  const level = Number(levelInput(value));
  return level >= 1 ? level : null;
}
