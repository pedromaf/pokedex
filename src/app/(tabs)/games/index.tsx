import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Screen } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { type Save, useSaves } from '@/data/saves';
import { type CatalogGame, type CatalogGroup } from '@/domain/catalog';
import { MAX_SAVES_PER_GAME } from '@/domain/game-limits';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { useHover } from '@/components/use-hover';
import { GameCover } from '@/features/assets/game-cover';
import { useSaveSummary } from '@/features/dex/use-save-summary';
import { SaveModal } from '@/features/saves/save-modal';
import { colors, radius, spacing, useLayout } from '@/theme';

const CARD_MIN_WIDTH = 340;

export default function GamesScreen() {
  const { t } = useTranslation();
  const catalog = useCatalog();
  const saves = useSaves();
  const { desktop, contentWidth } = useLayout();
  const [creating, setCreating] = useState<CatalogGame | null>(null);
  const columns = desktop
    ? Math.max(1, Math.floor((contentWidth + spacing.lg) / (CARD_MIN_WIDTH + spacing.lg)))
    : 1;

  if (catalog.error || saves.error)
    return (
      <Screen title={t('tabs.games')}>
        <LoadError />
      </Screen>
    );
  if (!catalog.data || !saves.data)
    return (
      <Screen title={t('tabs.games')}>
        <LoadingState />
      </Screen>
    );

  const savesByGame = saves.data;
  const gap = desktop ? spacing.lg : spacing.md;
  const cardWidth = columns > 1 ? (contentWidth - gap * (columns - 1)) / columns : undefined;
  const shown = (game: CatalogGame) =>
    game.supportsSaves || savesByGame.some((save) => save.gameId === game.id);
  const groups = catalog.data.filter((group) => group.games.some(shown));
  const generations = [...new Set(groups.map((group) => group.generationId))];

  return (
    <Screen title={t('tabs.games')}>
      <ScrollView contentContainerStyle={styles.list}>
        {generations.map((generation) => (
          <View key={generation} style={styles.section} testID={`games-generation-${generation}`}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {t('games.generation', { number: GENERATION_NUMERALS[generation - 1] ?? generation })}
            </Text>
            <View style={[styles.grid, { gap }]}>
              {groups
                .filter((group) => group.generationId === generation)
                .flatMap((group) => group.games.filter(shown).map((game) => ({ group, game })))
                .map(({ group, game }) => (
                  <View key={game.id} style={cardWidth ? { width: cardWidth } : styles.fullWidth}>
                    <GameCard
                      group={group}
                      game={game}
                      saves={savesByGame.filter((save) => save.gameId === game.id)}
                      onNewSave={setCreating}
                    />
                  </View>
                ))}
            </View>
          </View>
        ))}
      </ScrollView>
      <SaveModal
        game={creating}
        onClose={() => setCreating(null)}
        onCreated={(id) => {
          setCreating(null);
          router.push({ pathname: '/games/save', params: { id } });
        }}
      />
    </Screen>
  );
}

type GameCardProps = {
  group: CatalogGroup;
  game: CatalogGame;
  saves: Save[];
  onNewSave: (game: CatalogGame) => void;
};

function GameCard({ group, game, saves, onNewSave }: GameCardProps) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const covers = <GameCover slug={game.slug} name={game.name} size={desktop ? 72 : 60} />;
  const full = saves.length >= MAX_SAVES_PER_GAME;
  const newSave = (
    <Button
      label={full ? t('games.saveLimit', { max: MAX_SAVES_PER_GAME }) : t('games.newSave')}
      variant="secondary"
      disabled={full}
      onPress={() => onNewSave(game)}
      testID={`new-save-${game.slug}`}
    />
  );
  const header = (
    <View style={[styles.cardHeader, styles.headerText]}>
      <Text style={styles.platform}>{t(`games.platforms.${game.platform}`)}</Text>
      <Text style={styles.groupName}>{game.name}</Text>
      <Text style={styles.dexes}>{group.pokedexes.map((dex) => dex.name).join(' · ')}</Text>
    </View>
  );

  if (saves.length === 0) {
    return (
      <View style={[styles.card, styles.cardCompact]} testID={`game-${game.slug}`}>
        {covers}
        <View style={styles.compactText}>
          {header}
          <Text style={styles.noSaves}>{t('games.noSaves')}</Text>
          <View style={styles.inlineAction}>{newSave}</View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card} testID={`game-${game.slug}`}>
      <View style={styles.cardTop}>
        {covers}
        {header}
      </View>
      {saves.map((save) => (
        <SaveRow key={save.id} save={save} group={group} />
      ))}
      <View style={styles.spacer} />
      {newSave}
    </View>
  );
}

function SaveRow({ save, group }: { save: Save; group: CatalogGroup }) {
  const { hovered, hoverProps } = useHover();
  const summary = useSaveSummary(save, group);
  const caught = summary?.caught;
  const ratio = caught && caught.total > 0 ? caught.done / caught.total : 0;

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/games/save', params: { id: save.id } })}
      {...hoverProps}
      style={({ pressed }) => [styles.save, hovered && styles.saveHovered, pressed && styles.pressed]}
      testID={`save-${save.id}`}>
      <View style={styles.saveBody}>
        <View style={styles.saveHeader}>
          <Text style={styles.saveName} numberOfLines={1}>
            {save.name}
          </Text>
          {caught ? (
            <Text style={styles.saveCount}>
              {caught.done}/{caught.total}
            </Text>
          ) : null}
        </View>
        {save.trainerName ? (
          <Text style={styles.saveGame} numberOfLines={1}>
            {save.trainerName}
          </Text>
        ) : null}
        <View style={styles.saveTrack}>
          <View style={[styles.saveFill, { width: `${ratio * 100}%` }]} />
        </View>
      </View>
      <Text style={[styles.chevron, hovered && styles.chevronHovered]}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  fullWidth: {
    width: '100%',
  },
  spacer: {
    flexGrow: 1,
  },
  saveHovered: {
    borderColor: colors.textMuted,
  },
  list: {
    gap: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    flexGrow: 1,
  },
  cardHeader: {
    gap: 2,
  },
  headerText: {
    flex: 1,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  inlineAction: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  cardCompact: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  compactText: {
    flex: 1,
    gap: spacing.xs,
  },
  groupName: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  platform: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  dexes: {
    color: colors.textMuted,
    fontSize: 13,
  },
  noSaves: {
    color: colors.textMuted,
    fontSize: 13,
  },
  save: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  saveBody: {
    flex: 1,
    gap: 2,
  },
  saveHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  saveName: {
    flex: 1,
    color: colors.text,
    fontWeight: '600',
  },
  saveCount: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  saveGame: {
    color: colors.textMuted,
    fontSize: 13,
  },
  saveTrack: {
    height: 4,
    marginTop: spacing.xs,
    borderRadius: 2,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  saveFill: {
    height: '100%',
    backgroundColor: colors.caught,
  },
  chevron: {
    color: colors.textMuted,
    fontSize: 22,
  },
  chevronHovered: {
    color: colors.text,
  },
});
