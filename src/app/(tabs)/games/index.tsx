import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { type Save, useSaves } from '@/data/saves';
import { type CatalogGroup } from '@/domain/catalog';
import { colors, radius, spacing } from '@/theme';

export default function GamesScreen() {
  const { t } = useTranslation();
  const catalog = useCatalog();
  const saves = useSaves();

  if (catalog.error || saves.error) return <Screen title={t('tabs.games')}><EmptyState message={t('common.loadError')} /></Screen>;
  if (!catalog.data || !saves.data) return <Screen title={t('tabs.games')}><EmptyState message={t('common.loading')} /></Screen>;

  const savesByGame = saves.data;

  return (
    <Screen title={t('tabs.games')}>
      <FlatList
        data={catalog.data}
        keyExtractor={(group) => String(group.id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <GroupCard
            group={item}
            saves={savesByGame.filter((save) => item.games.some((game) => game.id === save.gameId))}
          />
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
        <Link key={save.id} href={{ pathname: '/games/save', params: { id: save.id } }} asChild>
          <Pressable
            accessibilityRole="link"
            style={({ pressed }) => [styles.save, pressed && styles.pressed]}
            testID={`save-${save.id}`}>
            <Text style={styles.saveName}>{save.name}</Text>
            <Text style={styles.saveGame}>{gameName(save.gameId)}</Text>
          </Pressable>
        </Link>
      ))}
      <Button
        label={t('games.newSave')}
        variant="secondary"
        onPress={() => router.push({ pathname: '/games/new', params: { group: String(group.id) } })}
        testID={`new-save-${group.slug}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
