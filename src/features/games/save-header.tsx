import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { type Save } from '@/data/saves';
import { type CatalogGame, type CatalogGroup } from '@/domain/catalog';
import { gameRegion } from '@/domain/game-regions';
import { CoverBackdrop, GameCover } from '@/features/assets/game-cover';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';

type SaveHeaderProps = {
  save: Save;
  group: CatalogGroup;
  game: CatalogGame | undefined;
  connectedTo: string | null;
  onOpenBoxes: () => void;
  onEdit: () => void;
};

export function SaveHeader({ save, group, game, connectedTo, onOpenBoxes, onEdit }: SaveHeaderProps) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const eyebrow = [game?.name, gameRegion(group)].filter(Boolean).join(' · ');

  return (
    <View style={[styles.hero, desktop && styles.heroDesktop]} testID="save-hero">
      {game ? <CoverBackdrop slug={game.slug} opacity={0.45} /> : null}
      <View style={styles.shade} />
      <View style={styles.main}>
        {game ? (
          <GameCover slug={game.slug} name={game.name} size={desktop ? 128 : 88} radius={radius.lg - 4} />
        ) : null}
        <View style={styles.body}>
          <Text style={styles.eyebrow} numberOfLines={1}>
            {eyebrow}
          </Text>
          <Text style={[styles.name, desktop && styles.nameDesktop]} numberOfLines={2}>
            {save.trainerName || save.name}
          </Text>
          <View style={styles.metaRow}>
            {save.trainerId ? (
              <Text style={styles.meta}>{t('games.trainerId', { id: save.trainerId })}</Text>
            ) : null}
            {connectedTo ? (
              <View style={styles.connected} testID={`save-connected-${save.id}`}>
                <MaterialCommunityIcons name="link-variant" size={14} color={colors.accent} />
                <Text style={styles.connectedLabel} numberOfLines={1}>
                  {t('games.connected', { storage: connectedTo })}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
      <View style={[styles.actions, desktop && styles.actionsDesktop]}>
        {game ? (
          <View style={!desktop && styles.action}>
            <Button
              label={t('saveForm.openBoxes')}
              icon="package-variant-closed"
              onPress={onOpenBoxes}
              block={!desktop}
              testID="save-open-boxes"
            />
          </View>
        ) : null}
        <View style={!desktop && styles.action}>
          <Button
            label={t('saveForm.edit')}
            icon="pencil-outline"
            variant="secondary"
            onPress={onEdit}
            block={!desktop}
            testID="save-edit"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  heroDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.xl,
  },
  shade: {
    ...StyleSheet.absoluteFill,
    pointerEvents: 'none',
    backgroundColor: 'rgba(22, 24, 32, 0.45)',
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minWidth: 0,
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  eyebrow: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  name: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 26,
    letterSpacing: -0.3,
  },
  nameDesktop: {
    fontSize: 38,
    letterSpacing: -0.6,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.md,
    rowGap: spacing.xs,
  },
  meta: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  connected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  connectedLabel: {
    color: colors.accent,
    fontFamily: fonts.semibold,
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionsDesktop: {
    alignItems: 'center',
  },
  action: {
    flex: 1,
  },
});
