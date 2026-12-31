import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Section } from '@/components/section';
import { SegmentedControl } from '@/components/segmented-control';
import { Toggle } from '@/components/toggle';
import { type CryStyle, setPreferences, usePreferences } from '@/data/preferences';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { colors, fonts, spacing } from '@/theme';

const PREVIEW_FORM_ID = 25;

export function AssetsSection() {
  const { t } = useTranslation();
  const preferences = usePreferences();
  const [shiny, setShiny] = useState(false);
  const cry = useCry(PREVIEW_FORM_ID);

  return (
    <Section title={t('settings.assets.title')} icon="volume-high">
      <View style={styles.preview}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('settings.assets.playCry')}
          onPress={cry.play}
          disabled={!cry.available}>
          <PokemonSprite formId={PREVIEW_FORM_ID} shiny={shiny} size={96} />
        </Pressable>
        <View style={styles.previewText}>
          <Text style={styles.hint}>{t('settings.assets.previewHint')}</Text>
          <View style={styles.row}>
            <Text style={styles.label}>{t('settings.assets.shiny')}</Text>
            <Toggle
              value={shiny}
              onValueChange={setShiny}
              color={colors.shiny}
              accessibilityLabel={t('settings.assets.shiny')}
            />
          </View>
        </View>
      </View>

      <View style={styles.block}>
        <Text style={styles.label}>{t('settings.assets.cryStyle')}</Text>
        <SegmentedControl<CryStyle>
          value={preferences.cryStyle}
          onChange={(cryStyle) => setPreferences({ cryStyle })}
          options={[
            { value: 'latest', label: t('settings.assets.cryLatest') },
            { value: 'legacy', label: t('settings.assets.cryLegacy') },
          ]}
        />
      </View>

      <View style={styles.row}>
        <Text style={[styles.label, styles.grow]}>{t('settings.assets.playCryOnOpen')}</Text>
        <Toggle
          value={preferences.playCryOnOpen}
          accessibilityLabel={t('settings.assets.playCryOnOpen')}
          onValueChange={(playCryOnOpen) => setPreferences({ playCryOnOpen })}
        />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  previewText: {
    flex: 1,
    gap: spacing.sm,
  },
  block: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  grow: {
    flex: 1,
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
});
