import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { type Save } from '@/data/saves';
import { type CatalogGame, type CatalogGroup } from '@/domain/catalog';
import { gameRegion } from '@/domain/game-regions';
import { GameCover } from '@/features/assets/game-cover';
import { useSaveSummary } from '@/features/dex/use-save-summary';
import { colors, radius, spacing } from '@/theme';

type SaveCardProps = {
  save: Save;
  group: CatalogGroup;
  game: CatalogGame;
  connectedTo: string | null;
};

export function SaveCard({ save, group, game, connectedTo }: SaveCardProps) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const summary = useSaveSummary(save, group);
  const caught = summary?.caught;
  const ratio = caught && caught.total > 0 ? caught.done / caught.total : 0;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${save.name}, ${game.name}`}
      onPress={() => router.push({ pathname: '/games/save', params: { id: save.id } })}
      {...hoverProps}
      style={({ pressed }) => [styles.card, hovered && styles.hovered, pressed && styles.pressed]}
      testID={`save-${save.id}`}>
      <GameCover slug={game.slug} name={game.name} size={64} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {save.name}
          </Text>
          {caught ? (
            <Text style={styles.count}>
              {caught.done}/{caught.total}
            </Text>
          ) : null}
        </View>
        <Text style={styles.game} numberOfLines={1}>
          {game.name} · {t(`games.platforms.${game.platform}`)}
        </Text>
        <Text style={styles.region} numberOfLines={1}>
          {gameRegion(group)}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
        </View>
        {connectedTo ? (
          <Text style={styles.connected} numberOfLines={1} testID={`save-connected-${save.id}`}>
            {t('games.connected', { storage: connectedTo })}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.chevron, hovered && styles.chevronHovered]}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.md,
  },
  hovered: {
    borderColor: colors.textMuted,
  },
  pressed: {
    opacity: 0.7,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  name: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  count: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  game: {
    color: colors.text,
    fontSize: 13,
  },
  region: {
    color: colors.textMuted,
    fontSize: 12,
  },
  track: {
    height: 4,
    marginTop: spacing.xs,
    borderRadius: 2,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.caught,
  },
  connected: {
    marginTop: 2,
    color: colors.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  chevron: {
    color: colors.textMuted,
    fontSize: 22,
  },
  chevronHovered: {
    color: colors.text,
  },
});
