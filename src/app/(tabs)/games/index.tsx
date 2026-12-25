import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Screen } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { type Save, useSaves } from '@/data/saves';
import { type CatalogGroup } from '@/domain/catalog';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { useHover } from '@/components/use-hover';
import { GameCovers } from '@/features/assets/game-cover';
import { useSaveSummary } from '@/features/dex/use-save-summary';
import { colors, radius, spacing, useLayout } from '@/theme';

const CARD_MIN_WIDTH = 340;

export default function GamesScreen() {
  const { t } = useTranslation();
  const catalog = useCatalog();
  const saves = useSaves();
  const { desktop, contentWidth } = useLayout();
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
  const generations = [...new Set(catalog.data.map((group) => group.generationId))];

  return (
    <Screen title={t('tabs.games')}>
      <ScrollView contentContainerStyle={styles.list}>
        {generations.map((generation) => (
          <View key={generation} style={styles.section} testID={`games-generation-${generation}`}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {t('games.generation', { number: GENERATION_NUMERALS[generation - 1] ?? generation })}
            </Text>
            <View style={[styles.grid, { gap }]}>
              {catalog.data
                .filter((group) => group.generationId === generation)
                .map((group) => (
                  <View key={group.id} style={cardWidth ? { width: cardWidth } : styles.fullWidth}>
                    <GroupCard
                      group={group}
                      saves={savesByGame.filter((save) =>
                        group.games.some((game) => game.id === save.gameId),
                      )}
                    />
                  </View>
                ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

function GroupCard({ group, saves }: { group: CatalogGroup; saves: Save[] }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const covers = <GameCovers games={group.games} size={desktop ? 72 : 60} />;
  const gameName = (gameId: number) => group.games.find((game) => game.id === gameId)?.name ?? '';
  const newSave = (
    <Button
      label={t('games.newSave')}
      variant="secondary"
      onPress={() => router.push({ pathname: '/games/new', params: { group: String(group.id) } })}
      testID={`new-save-${group.slug}`}
    />
  );
  const header = (
    <View style={[styles.cardHeader, styles.headerText]}>
      <Text style={styles.groupName}>{group.name}</Text>
      <Text style={styles.dexes}>{group.pokedexes.map((dex) => dex.name).join(' · ')}</Text>
    </View>
  );

  if (saves.length === 0) {
    return (
      <View style={[styles.card, styles.cardCompact]} testID={`group-${group.slug}`}>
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
    <View style={styles.card} testID={`group-${group.slug}`}>
      <View style={styles.cardTop}>
        {covers}
        {header}
      </View>
      {saves.map((save) => (
        <SaveRow key={save.id} save={save} group={group} gameName={gameName(save.gameId)} />
      ))}
      <View style={styles.spacer} />
      {newSave}
    </View>
  );
}

function SaveRow({ save, group, gameName }: { save: Save; group: CatalogGroup; gameName: string }) {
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
        <Text style={styles.saveGame} numberOfLines={1}>
          {save.trainerName ? `${gameName} · ${save.trainerName}` : gameName}
        </Text>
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
