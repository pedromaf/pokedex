import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Section } from '@/components/section';
import { Toggle } from '@/components/toggle';
import { type SaveDexSettings, useSaveDexSettings, useUpdateSaveDexSettings } from '@/data/save-dex-settings';
import { colors, fonts, spacing } from '@/theme';

const OPTIONS: (keyof SaveDexSettings)[] = ['otherGames', 'everyDex'];

export function SaveDexSection() {
  const { t } = useTranslation();
  const settings = useSaveDexSettings();
  const update = useUpdateSaveDexSettings();
  const current = settings.data;

  return (
    <Section
      title={t('settings.saveDex.title')}
      icon="book-open-variant"
      description={t('settings.saveDex.intro')}>
      <View style={styles.list}>
        {OPTIONS.map((option) => (
          <View key={option} style={styles.row}>
            <View style={styles.grow}>
              <Text style={styles.label}>{t(`settings.saveDex.${option}.label`)}</Text>
              <Text style={styles.hint}>{t(`settings.saveDex.${option}.hint`)}</Text>
            </View>
            <Toggle
              testID={`save-dex-${option}`}
              accessibilityLabel={t(`settings.saveDex.${option}.label`)}
              disabled={!current}
              value={current?.[option] ?? false}
              onValueChange={(value) => update.mutate({ [option]: value })}
              color={colors.caught}
            />
          </View>
        ))}
      </View>
      {update.isError ? <Text style={styles.error}>{t('common.saveError')}</Text> : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  grow: {
    flex: 1,
    gap: 2,
  },
  label: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
  },
  hint: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  error: {
    color: colors.accent,
    fontFamily: fonts.medium,
  },
});
