import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { type CatalogGame, type CatalogGroup } from '@/domain/catalog';
import { gameRegion } from '@/domain/game-regions';
import { GameCover } from '@/features/assets/game-cover';
import { colors, fonts, radius, spacing } from '@/theme';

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
  const coverWidth = width - spacing.sm * 2;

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
          <GameCover slug={game.slug} name={game.name} size={coverWidth} radius={radius.lg - 4} />
          {full ? null : hovered ? (
            <View style={[styles.corner, styles.newSave]}>
              <MaterialCommunityIcons name="plus" size={16} color={colors.text} />
              <Text style={styles.newSaveLabel}>{t('games.newSave')}</Text>
            </View>
          ) : (
            <View style={[styles.corner, styles.add]}>
              <MaterialCommunityIcons name="plus" size={18} color={colors.text} />
            </View>
          )}
        </View>
        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={1} testID={`game-name-${game.slug}`}>
            {game.name}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.meta} numberOfLines={1}>
              {t(`games.platformsShort.${game.platform}`)} · {gameRegion(group)}
            </Text>
            {savesCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{t('games.savesCount', { count: savesCount })}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: {
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  hovered: {
    borderColor: colors.input,
    boxShadow: '0 12px 32px -16px rgba(0, 0, 0, 0.7)',
    transform: [{ translateY: -4 }],
  },
  full: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.7,
  },
  add: {
    width: 32,
    backgroundColor: colors.scrim,
  },
  corner: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newSave: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.scrim,
  },
  newSaveLabel: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 12,
  },
  info: {
    gap: 2,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  name: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  meta: {
    flexShrink: 1,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.pill,
    backgroundColor: colors.caughtTint,
  },
  badgeText: {
    color: colors.caught,
    fontFamily: fonts.semibold,
    fontSize: 11,
  },
});
