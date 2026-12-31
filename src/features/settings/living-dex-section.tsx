import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Section } from '@/components/section';
import { Toggle } from '@/components/toggle';
import { ShinyIcon } from '@/components/shiny-icon';
import { toggleKind, useLivingDexSettings, useUpdateLivingDexSettings } from '@/data/living-dex-settings';
import { type LivingDexMode, OPTIONAL_FORM_KINDS } from '@/domain/living-dex';
import { colors, fonts, spacing } from '@/theme';

const modes: LivingDexMode[] = ['normal', 'shiny'];

export function LivingDexSection() {
  const { t } = useTranslation();
  const settings = useLivingDexSettings();
  const update = useUpdateLivingDexSettings();
  const current = settings.data;

  return (
    <Section
      title={t('settings.livingDex.title')}
      icon="pokeball"
      description={t('settings.livingDex.intro')}>
      <View style={styles.table}>
        <View style={styles.headerRow}>
          <View style={styles.grow} />
          {modes.map((mode) => (
            <View key={mode} style={[styles.column, styles.columnHeader]}>
              {mode === 'shiny' ? <ShinyIcon size={12} /> : null}
              <Text style={[styles.columnTitle, mode === 'shiny' && styles.shiny]}>
                {t(`settings.livingDex.${mode}`)}
              </Text>
            </View>
          ))}
        </View>
        {OPTIONAL_FORM_KINDS.map((kind) => (
          <View key={kind} style={styles.row}>
            <View style={styles.grow}>
              <Text style={styles.label}>{t(`settings.livingDex.kinds.${kind}`)}</Text>
              <Text style={styles.hint}>{t(`settings.livingDex.examples.${kind}`)}</Text>
            </View>
            {modes.map((mode) => (
              <View key={mode} style={styles.column}>
                <Toggle
                  testID={`living-kind-${mode}-${kind}`}
                  accessibilityLabel={`${t(`settings.livingDex.kinds.${kind}`)}, ${t(`settings.livingDex.${mode}`)}`}
                  disabled={!current}
                  value={current?.[mode].includes(kind) ?? false}
                  onValueChange={() =>
                    current && update.mutate({ mode, kinds: toggleKind(current[mode], kind) })
                  }
                  color={mode === 'shiny' ? colors.shiny : colors.caught}
                />
              </View>
            ))}
          </View>
        ))}
      </View>
      {update.isError ? <Text style={styles.error}>{t('common.saveError')}</Text> : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  columnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  table: {
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  grow: {
    flex: 1,
    gap: 2,
  },
  column: {
    width: 72,
    alignItems: 'center',
  },
  columnTitle: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 12,
    textAlign: 'center',
  },
  shiny: {
    color: colors.shiny,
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
