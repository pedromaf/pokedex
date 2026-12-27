import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { type CatalogGame, type CatalogGroup } from '@/domain/catalog';
import { gameRegion } from '@/domain/game-regions';
import { GameCover } from '@/features/assets/game-cover';
import { colors, radius, spacing } from '@/theme';

const NAME_LINE_HEIGHT = 18;

type GamePosterProps = {
  group: CatalogGroup;
  game: CatalogGame;
  width: number;
  savesCount: number;
  full: boolean;
  onPress: () => void;
};

export function GamePoster({ group, game, width, savesCount, full, onPress }: GamePosterProps) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const coverSize = width - spacing.sm * 2;

  return (
    <View style={{ width }} testID={`game-${game.slug}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('games.newSaveFor', { game: game.name })}
        onPress={onPress}
        {...hoverProps}
        style={({ pressed }) => [
          styles.poster,
          hovered && styles.hovered,
          full && styles.full,
          pressed && styles.pressed,
        ]}
        testID={`new-save-${game.slug}`}>
        <View>
          <GameCover slug={game.slug} name={game.name} size={coverSize} />
          {savesCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{t('games.savesCount', { count: savesCount })}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.name} numberOfLines={2}>
          {game.name}
        </Text>
        <Text style={styles.platform} numberOfLines={1}>
          {t(`games.platformsShort.${game.platform}`)}
        </Text>
        <Text style={styles.region} numberOfLines={1}>
          {gameRegion(group)}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: {
    gap: 2,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  hovered: {
    borderColor: colors.textMuted,
  },
  full: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.7,
  },
  badge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(14, 16, 20, 0.85)',
  },
  badgeText: {
    color: colors.caught,
    fontSize: 11,
    fontWeight: '700',
  },
  name: {
    marginTop: spacing.xs,
    height: NAME_LINE_HEIGHT * 2,
    color: colors.text,
    fontSize: 14,
    lineHeight: NAME_LINE_HEIGHT,
    fontWeight: '700',
  },
  platform: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  region: {
    color: colors.textMuted,
    fontSize: 12,
  },
});
