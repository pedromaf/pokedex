import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { useHover } from '@/components/use-hover';
import { type Save } from '@/data/saves';
import { type CatalogGame, type CatalogGroup } from '@/domain/catalog';
import { gameRegion } from '@/domain/game-regions';
import { CoverBackdrop, GameCover } from '@/features/assets/game-cover';
import { useSaveSummary } from '@/features/dex/use-save-summary';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';

type SaveCardProps = {
  save: Save;
  group: CatalogGroup;
  game: CatalogGame;
  connectedTo: string | null;
};

function openSave(id: string) {
  router.push({ pathname: '/games/save', params: { id } });
}

function useProgress(save: Save, group: CatalogGroup) {
  const caught = useSaveSummary(save, group)?.caught;
  const ratio = caught && caught.total > 0 ? caught.done / caught.total : 0;
  return { caught, ratio };
}

export function SaveHero({ save, group, game, connectedTo }: SaveCardProps) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const { caught, ratio } = useProgress(save, group);
  const coverWidth = desktop ? 160 : 112;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${save.name}, ${game.name}`}
      onPress={() => openSave(save.id)}
      style={[styles.hero, desktop && styles.heroDesktop]}
      testID={`save-${save.id}`}>
      <CoverBackdrop slug={game.slug} opacity={0.5} />
      <View style={styles.heroShade} pointerEvents="none" />
      <GameCover slug={game.slug} name={game.name} size={coverWidth} radius={radius.lg - 4} />
      <View style={styles.heroBody}>
        <Text style={styles.eyebrow}>{t('games.continuePlaying')}</Text>
        <Text style={[styles.heroName, desktop && styles.heroNameDesktop]} numberOfLines={1}>
          {save.trainerName}
        </Text>
        <Text style={styles.heroMeta} numberOfLines={1}>
          {[game.name, gameRegion(group), t('games.trainerId', { id: save.trainerId })].join(' · ')}
        </Text>
        <View style={styles.heroStats}>
          <Text style={[styles.percent, desktop && styles.percentDesktop]}>{Math.round(ratio * 100)}%</Text>
          {caught ? (
            <Text style={styles.heroCount}>
              {t('games.caughtOf', { done: caught.done, total: caught.total })}
            </Text>
          ) : null}
        </View>
        <View style={[styles.track, styles.heroTrack]}>
          <View style={[styles.fill, styles.heroFill, { width: `${ratio * 100}%` }]} />
        </View>
        {connectedTo ? <Connected save={save} storage={connectedTo} /> : null}
        <View style={styles.heroActions}>
          <Button
            label={t('games.continue')}
            icon="play-outline"
            onPress={() => openSave(save.id)}
            testID="games-continue"
          />
        </View>
      </View>
    </Pressable>
  );
}

export function SaveCard({ save, group, game, connectedTo }: SaveCardProps) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const { caught, ratio } = useProgress(save, group);

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${save.name}, ${game.name}`}
      onPress={() => openSave(save.id)}
      {...hoverProps}
      style={({ pressed }) => [styles.card, hovered && styles.hovered, pressed && styles.pressed]}
      testID={`save-${save.id}`}>
      <GameCover slug={game.slug} name={game.name} size={64} radius={radius.md + 4} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {save.trainerName}
          </Text>
          <Text style={styles.trainerId}>{t('games.trainerId', { id: save.trainerId })}</Text>
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {game.name} · {gameRegion(group)}
        </Text>
        <View style={styles.progressRow}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
          </View>
          <Text style={styles.status}>
            {caught && caught.done > 0 ? `${caught.done} / ${caught.total}` : t('games.notStarted')}
          </Text>
        </View>
        {connectedTo ? <Connected save={save} storage={connectedTo} /> : null}
      </View>
      <MaterialCommunityIcons
        name="chevron-right"
        size={20}
        color={hovered ? colors.text : colors.textMuted}
      />
    </Pressable>
  );
}

function Connected({ save, storage }: { save: Save; storage: string }) {
  const { t } = useTranslation();

  return (
    <View style={styles.connected} testID={`save-connected-${save.id}`}>
      <MaterialCommunityIcons name="link-variant" size={14} color={colors.accent} />
      <Text style={styles.connectedLabel} numberOfLines={1}>
        {t('games.connected', { storage })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  heroDesktop: {
    gap: spacing.xl,
    padding: spacing.xl,
  },
  heroShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(22, 24, 32, 0.4)',
  },
  heroBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  eyebrow: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  heroName: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 22,
    letterSpacing: -0.3,
  },
  heroNameDesktop: {
    fontSize: 30,
  },
  heroMeta: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  heroStats: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.md,
    maxWidth: 576,
  },
  percent: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 28,
  },
  percentDesktop: {
    fontSize: 36,
  },
  heroCount: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  heroTrack: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    height: 8,
    maxWidth: 576,
    marginTop: spacing.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroFill: {
    backgroundColor: colors.accent,
  },
  heroActions: {
    marginTop: spacing.lg,
    alignItems: 'flex-start',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  hovered: {
    backgroundColor: colors.surfaceRaised,
  },
  pressed: {
    opacity: 0.7,
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  name: {
    flexShrink: 1,
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 16,
  },
  trainerId: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  meta: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.caught,
  },
  status: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  connected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  connectedLabel: {
    color: colors.accent,
    fontFamily: fonts.semibold,
    fontSize: 12,
  },
});
