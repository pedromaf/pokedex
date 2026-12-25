import { type TFunction } from 'i18next';

import { genderGlyph } from '@/components/gender-symbol';
import { type Form } from '@/data/reference';

export function formLabel(form: Form, t: TFunction): string {
  if (form.gender === 'female' && form.kind === 'gender')
    return `${genderGlyph('female')} ${t('dex.forms.female')}`;
  if (form.gender === 'male' && form.kind === 'default')
    return `${genderGlyph('male')} ${t('dex.forms.male')}`;
  return form.formName ?? t('dex.forms.default');
}
