import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Section } from '@/components/section';
import { SegmentedControl } from '@/components/segmented-control';
import { Toggle } from '@/components/toggle';
import { fetchRemoteManifest } from '@/data/assets/manifest';
import {
  deleteOfflinePack,
  downloadOfflinePack,
  offlinePackSupported,
  type OfflinePackProgress,
  readLocalManifest,
} from '@/data/assets/offline-pack';
import { type CryStyle, setPreferences, usePreferences } from '@/data/preferences';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { colors, fonts, spacing } from '@/theme';

const PREVIEW_FORM_ID = 25;

function OfflinePack() {
  const { t } = useTranslation();
  const [progress, setProgress] = useState<OfflinePackProgress | null>(null);
  const [status, setStatus] = useState<'idle' | 'downloading' | 'error'>('idle');
  const [installedAt, setInstalledAt] = useState(() => readLocalManifest()?.generatedAt ?? null);

  const download = async () => {
    setStatus('downloading');
    try {
      const manifest = await fetchRemoteManifest();
      await downloadOfflinePack(manifest, setProgress);
      setInstalledAt(manifest.generatedAt);
      setStatus('idle');
    } catch {
      setStatus('error');
    } finally {
      setProgress(null);
    }
  };

  const remove = () => {
    deleteOfflinePack();
    setInstalledAt(null);
  };

  return (
    <View style={styles.block}>
      <Text style={styles.label}>{t('settings.assets.offlineTitle')}</Text>
      <Text style={styles.hint}>
        {installedAt
          ? t('settings.assets.offlineInstalled', { date: new Date(installedAt).toLocaleDateString() })
          : t('settings.assets.offlineNotInstalled')}
      </Text>
      {progress ? <Text style={styles.hint}>{t('settings.assets.offlineProgress', progress)}</Text> : null}
      {status === 'error' ? <Text style={styles.error}>{t('settings.assets.offlineError')}</Text> : null}
      <View style={styles.row}>
        <Button
          label={installedAt ? t('settings.assets.offlineUpdate') : t('settings.assets.offlineDownload')}
          onPress={download}
          disabled={status === 'downloading'}
        />
        {installedAt ? (
          <Button label={t('settings.assets.offlineDelete')} onPress={remove} variant="secondary" />
        ) : null}
      </View>
    </View>
  );
}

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

      {offlinePackSupported ? (
        <OfflinePack />
      ) : (
        <Text style={styles.hint}>{t('settings.assets.offlineWebOnly')}</Text>
      )}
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
  error: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
});
