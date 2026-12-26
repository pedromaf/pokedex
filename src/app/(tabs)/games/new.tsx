import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { LoadError } from '@/components/load-error';
import { LoadingState } from '@/components/loading-state';
import { Screen } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { errorHint } from '@/data/storage';
import { useCreateSave, useSaves } from '@/data/saves';
import { MAX_SAVES_PER_GAME } from '@/domain/game-limits';
import { type CatalogGroup, saveGames } from '@/domain/catalog';
import { GameCover } from '@/features/assets/game-cover';
import { SaveForm } from '@/features/saves/save-form';
import { colors, radius, spacing } from '@/theme';

export default function NewSaveScreen() {
  const { t } = useTranslation();
  const { group: groupParam, game: gameParam } = useLocalSearchParams<{ group?: string; game?: string }>();
  const catalog = useCatalog();
  const createSave = useCreateSave();
  const saves = useSaves();
  const isFull = (gameId: number) =>
    (saves.data ?? []).filter((save) => save.gameId === gameId).length >= MAX_SAVES_PER_GAME;
  const group = catalog.data?.find((candidate) => String(candidate.id) === groupParam);
  const game = group ? saveGames(group).find((candidate) => String(candidate.id) === gameParam) : undefined;

  return (
    <Screen title={t('saveForm.titleNew')} subtitle={game?.name ?? group?.name} backTo="/games" size="narrow">
      {group ? (
        <SaveForm
          key={game?.id ?? 'group'}
          games={saveGames(group)}
          initial={game ? { gameId: game.id } : undefined}
          submitLabel={t('saveForm.create')}
          submitting={createSave.isPending}
          error={
            createSave.error
              ? errorHint(createSave.error) === 'save_limit'
                ? t('games.saveLimitReached', { max: MAX_SAVES_PER_GAME })
                : t('common.saveError')
              : null
          }
          onSubmit={(input) =>
            createSave.mutate(input, {
              onSuccess: (id) => router.replace({ pathname: '/games/save', params: { id } }),
            })
          }
        />
      ) : catalog.data ? (
        <GamePicker
          groups={catalog.data}
          isFull={isFull}
          onPick={(picked, gameId) => router.setParams({ group: String(picked.id), game: String(gameId) })}
        />
      ) : catalog.isError ? (
        <LoadError />
      ) : (
        <LoadingState />
      )}
    </Screen>
  );
}

function GamePicker({
  groups,
  isFull,
  onPick,
}: {
  groups: CatalogGroup[];
  isFull: (gameId: number) => boolean;
  onPick: (group: CatalogGroup, gameId: number) => void;
}) {
  const { t } = useTranslation();

  return (
    <ScrollView contentContainerStyle={styles.list}>
      <Text style={styles.hint}>{t('saveForm.pickGame')}</Text>
      {groups.flatMap((group) =>
        saveGames(group)
          .filter((game) => !isFull(game.id))
          .map((game) => (
            <Pressable
              key={game.id}
              accessibilityRole="button"
              onPress={() => onPick(group, game.id)}
              testID={`pick-game-${game.slug}`}
              style={({ pressed, hovered }) => [
                styles.row,
                hovered && styles.rowHover,
                pressed && styles.rowPressed,
              ]}>
              <GameCover slug={game.slug} name={game.name} size={40} />
              <View style={styles.rowText}>
                <Text style={styles.name}>{game.name}</Text>
                <Text style={styles.platform}>{t(`games.platforms.${game.platform}`)}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          )),
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 14,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowHover: {
    borderColor: colors.textMuted,
  },
  rowPressed: {
    opacity: 0.7,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  platform: {
    color: colors.textMuted,
    fontSize: 12,
  },
  name: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  chevron: {
    color: colors.textMuted,
    fontSize: 20,
  },
});
