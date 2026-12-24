import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { type Save, useSaves } from '@/data/saves';
import { type CatalogGroup } from '@/domain/catalog';
import { useHover } from '@/components/use-hover';
import { colors, radius, spacing, useLayout } from '@/theme';

const CARD_MIN_WIDTH = 340;

export default function GamesScreen() {
  const { t } = useTranslation();
  const catalog = useCatalog();
  const saves = useSaves();
  const { desktop, contentWidth } = useLayout();
  const columns = desktop ? Math.max(1, Math.floor((contentWidth + spacing.lg) / (CARD_MIN_WIDTH + spacing.lg))) : 1;

  if (catalog.error || saves.error) return <Screen title={t('tabs.games')}><EmptyState message={t('common.loadError')} /></Screen>;
  if (!catalog.data || !saves.data) return <Screen title={t('tabs.games')}><EmptyState message={t('common.loading')} /></Screen>;

  const savesByGame = saves.data;

  return (
    <Screen title={t('tabs.games')}>
      <FlatList
        key={columns}
        data={catalog.data}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        keyExtractor={(group) => String(group.id)}
        contentContainerStyle={[styles.list, desktop && styles.listDesktop]}
        renderItem={({ item }) => (
          <View style={columns > 1 ? { width: (contentWidth - spacing.lg * (columns - 1)) / columns } : undefined}>
            <GroupCard
              group={item}
              saves={savesByGame.filter((save) => item.games.some((game) => game.id === save.gameId))}
            />
          </View>
        )}
      />
    </Screen>
  );
}

function GroupCard({ group, saves }: { group: CatalogGroup; saves: Save[] }) {
  const { t } = useTranslation();
  const gameName = (gameId: number) => group.games.find((game) => game.id === gameId)?.name ?? '';

  return (
    <View style={styles.card} testID={`group-${group.slug}`}>
      <View style={styles.cardHeader}>
        <Text style={styles.groupName}>{group.name}</Text>
        <Text style={styles.dexes}>{group.pokedexes.map((dex) => dex.name).join(' · ')}</Text>
      </View>
      {saves.length === 0 ? <Text style={styles.noSaves}>{t('games.noSaves')}</Text> : null}
      {saves.map((save) => (
        <SaveLink key={save.id} save={save} gameName={gameName(save.gameId)} />
      ))}
      <View style={styles.spacer} />
      <Button
        label={t('games.newSave')}
        variant="secondary"
        onPress={() => router.push({ pathname: '/games/new', params: { group: String(group.id) } })}
        testID={`new-save-${group.slug}`}
      />
    </View>
  );
}

function SaveLink({ save, gameName }: { save: Save; gameName: string }) {
  const { hovered, hoverProps } = useHover();

  return (
    <Link href={{ pathname: '/games/save', params: { id: save.id } }} asChild>
      <Pressable
        accessibilityRole="link"
        {...hoverProps}
        style={({ pressed }) => [styles.save, hovered && styles.saveHovered, pressed && styles.pressed]}
        testID={`save-${save.id}`}>
        <Text style={styles.saveName}>{save.name}</Text>
        <Text style={styles.saveGame}>{gameName}</Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.lg,
  },
  listDesktop: {
    gap: spacing.lg,
  },
  spacer: {
    flexGrow: 1,
  },
  saveHovered: {
    borderColor: colors.textMuted,
  },
  list: {
    gap: spacing.md,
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
    justifyContent: 'space-between',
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
  saveName: {
    color: colors.text,
    fontWeight: '600',
  },
  saveGame: {
    color: colors.textMuted,
  },
});
