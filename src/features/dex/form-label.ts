import { type TFunction } from 'i18next';

import { type Form } from '@/data/reference';

export function formLabel(form: Form, t: TFunction): string {
  if (form.gender === 'female' && form.kind === 'gender') return t('dex.forms.female');
  if (form.gender === 'male' && form.kind === 'default') return t('dex.forms.male');
  return form.formName ?? t('dex.forms.default');
}
