import { type TFunction } from 'i18next';

import { type Box } from '@/data/storage';

export function boxName(box: Box, t: TFunction): string {
  return box.name?.trim() || t('boxes.boxName', { number: box.defaultNumber });
}
