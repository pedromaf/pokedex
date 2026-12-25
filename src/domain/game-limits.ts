export const NICKNAME_MAX_LENGTH = 12;
export const TRAINER_NAME_MAX_LENGTH = 12;
export const TRAINER_ID_MAX_LENGTH = 6;
export const SAVE_NAME_MAX_LENGTH = 40;

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}
