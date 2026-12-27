export const NICKNAME_MAX_LENGTH = 12;
export const TRAINER_NAME_MAX_LENGTH = 12;
export const LEGACY_TRAINER_NAME_MAX_LENGTH = 7;
const LAST_LEGACY_NAME_GENERATION = 5;
export const TRAINER_ID_MAX_LENGTH = 6;
export const MAX_SAVES_PER_GAME = 5;

export function trainerNameMaxLength(generationId: number | null | undefined): number {
  return generationId != null && generationId <= LAST_LEGACY_NAME_GENERATION
    ? LEGACY_TRAINER_NAME_MAX_LENGTH
    : TRAINER_NAME_MAX_LENGTH;
}

export function saveName(trainerName: string, trainerId: string): string {
  return `${trainerName} (${trainerId})`;
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export const MAX_LEVEL = 100;

export function levelInput(value: string): string {
  const digits = digitsOnly(value).replace(/^0+/, '');
  return digits !== '' && Number(digits) > MAX_LEVEL ? String(MAX_LEVEL) : digits;
}

export function parseLevel(value: string): number | null {
  const level = Number(levelInput(value));
  return level >= 1 ? level : null;
}
