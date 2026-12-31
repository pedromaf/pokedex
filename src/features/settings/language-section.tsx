import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { Section } from '@/components/section';
import { SegmentedControl } from '@/components/segmented-control';
import { type LanguagePreference, setPreferences, usePreferences } from '@/data/preferences';
import i18n, { resolveLanguage } from '@/i18n';
import { colors, fonts } from '@/theme';

const options: LanguagePreference[] = ['system', 'pt-BR', 'en'];

export function LanguageSection() {
  const { t } = useTranslation();
  const { language } = usePreferences();

  function change(next: LanguagePreference) {
    setPreferences({ language: next });
    void i18n.changeLanguage(resolveLanguage(next));
  }

  return (
    <Section title={t('settings.language.title')} icon="translate">
      <SegmentedControl<LanguagePreference>
        options={options.map((value) => ({
          value,
          label: t(`settings.language.options.${value}`),
          testID: `language-${value}`,
        }))}
        value={language}
        onChange={change}
      />
      <Text style={styles.hint}>{t('settings.language.hint')}</Text>
    </Section>
  );
}

const styles = StyleSheet.create({
  hint: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
});
