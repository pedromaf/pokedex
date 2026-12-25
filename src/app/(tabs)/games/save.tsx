import { Link, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Screen } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { useSaves } from '@/data/saves';
import { findGroupByGame } from '@/domain/catalog';
import { connectionOfPlatform } from '@/domain/transfer';
import { storageHref } from '@/features/boxes/storage-nav';
import { DexView } from '@/features/dex/dex-view';
import { colors, spacing } from '@/theme';

type DexSelection = number | 'combined';

export default function SaveScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const catalog = useCatalog();
  const saves = useSaves();
  const [selection, setSelection] = useState<DexSelection | null>(null);

  const save = saves.data?.find((candidate) => candidate.id === id);
  const group = save && catalog.data ? findGroupByGame(catalog.data, save.gameId) : undefined;

  if (!save || !group) {
    const loading = saves.isLoading || catalog.isLoading;
    return (
      <Screen backTo="/games">
        {saves.isError || catalog.isError ? (
          <LoadError />
        ) : loading ? (
          <LoadingState />
        ) : (
          <EmptyState
            message={t('saveForm.missing')}
            action={{
              label: t('saveForm.backToGames'),
              onPress: () => router.replace('/games'),
              testID: 'save-missing-back',
            }}
          />
        )}
      </Screen>
    );
  }

  const game = group.games.find((candidate) => candidate.id === save.gameId);
  const dexes = group.pokedexes;
  const current = selection ?? dexes[0].id;
  const pokedexIds = current === 'combined' ? dexes.map((dex) => dex.id) : [current];

  return (
    <Screen
      title={save.name}
      subtitle={game?.name}
      backTo="/games"
      actions={
        <View style={styles.actions}>
          {game ? (
            <Button
              label={t('saveForm.openBoxes')}
              variant="secondary"
              onPress={() =>
                router.navigate({
                  pathname: storageHref(connectionOfPlatform(game.platform)),
                  params: { save: save.id },
                })
              }
              testID="save-open-boxes"
            />
          ) : null}
          <Link href={{ pathname: '/games/edit', params: { id: save.id } }} asChild>
            <Pressable accessibilityRole="link" hitSlop={8} testID="save-edit">
              <Text style={styles.edit}>{t('saveForm.edit')}</Text>
            </Pressable>
          </Link>
        </View>
      }>
      {dexes.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipRow}
          contentContainerStyle={styles.dexes}>
          {dexes.map((dex) => (
            <Chip
              key={dex.id}
              label={dex.name}
              selected={current === dex.id}
              onPress={() => setSelection(dex.id)}
              testID={`dex-tab-${dex.slug}`}
            />
          ))}
          <Chip
            label={t('dex.combined')}
            selected={current === 'combined'}
            onPress={() => setSelection('combined')}
            testID="dex-tab-combined"
          />
        </ScrollView>
      ) : null}
      <DexView key={String(current)} saveId={save.id} pokedexIds={pokedexIds} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexGrow: 0,
    flexShrink: 0,
  },
  dexes: {
    gap: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  edit: {
    color: colors.textMuted,
    fontWeight: '600',
  },
});
