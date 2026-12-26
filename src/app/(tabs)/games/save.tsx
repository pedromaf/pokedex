import { router, useLocalSearchParams } from 'expo-router';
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
import { pokemonInStorage, useOwnedPokemon, useStorages } from '@/data/storage';
import { findGroupByGame } from '@/domain/catalog';
import { type DexSource, DexView } from '@/features/dex/dex-view';
import { SaveModal } from '@/features/saves/save-modal';
import { colors, spacing } from '@/theme';

const MEGA_DEX_GROUP = 'legends-za';

type DexSelection = number | 'mega';

export default function SaveScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const catalog = useCatalog();
  const saves = useSaves();
  const [selection, setSelection] = useState<DexSelection | null>(null);
  const [editing, setEditing] = useState(false);
  const storages = useStorages();
  const owned = useOwnedPokemon();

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
  const saveStorage = storages.data?.find((storage) => storage.save?.id === save.id);
  const boxedCount = saveStorage && owned.data ? pokemonInStorage(saveStorage, owned.data).length : 0;
  const dexes = group.pokedexes;
  const hasMegaDex = group.slug === MEGA_DEX_GROUP;
  const current = selection === 'mega' && !hasMegaDex ? dexes[0].id : (selection ?? dexes[0].id);
  const source: DexSource = current === 'mega' ? { kind: 'mega' } : { kind: 'dex', pokedexIds: [current] };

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
              onPress={() => router.navigate({ pathname: '/games/boxes', params: { id: save.id } })}
              testID="save-open-boxes"
            />
          ) : null}
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setEditing(true)}
            testID="save-edit">
            <Text style={styles.edit}>{t('saveForm.edit')}</Text>
          </Pressable>
        </View>
      }>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipRow}
        contentContainerStyle={styles.dexes}>
        <Text style={styles.dexLabel}>{t('dex.selectorLabel')}</Text>
        {dexes.map((dex) => (
          <Chip
            key={dex.id}
            label={dex.name}
            selected={current === dex.id}
            onPress={() => setSelection(dex.id)}
            testID={`dex-tab-${dex.slug}`}
          />
        ))}
        {hasMegaDex ? (
          <Chip
            label={t('dex.mega.chip')}
            selected={current === 'mega'}
            onPress={() => setSelection('mega')}
            testID="dex-tab-mega"
          />
        ) : null}
      </ScrollView>
      <DexView key={current} saveId={save.id} source={source} />
      <SaveModal
        game={editing && game ? game : null}
        save={save}
        boxedCount={boxedCount}
        onClose={() => setEditing(false)}
        onDeleted={() => router.dismissTo('/games')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexGrow: 0,
    flexShrink: 0,
  },
  dexes: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  dexLabel: {
    color: colors.textMuted,
    fontWeight: '600',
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
