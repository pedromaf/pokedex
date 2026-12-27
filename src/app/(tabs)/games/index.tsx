import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Notice, useNotice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { useSaves } from '@/data/saves';
import { useStorages } from '@/data/storage';
import { useTransferSession } from '@/data/transfer-session';
import { type CatalogGame, findGroupByGame } from '@/domain/catalog';
import { catalogEntries } from '@/domain/game-catalog';
import { gameRegion } from '@/domain/game-regions';
import { MAX_SAVES_PER_GAME } from '@/domain/game-limits';
import { sortSavesByRecent } from '@/domain/save-order';
import { AddSaveCard } from '@/features/games/add-save-card';
import { GameCatalog } from '@/features/games/game-catalog';
import { GameCover } from '@/features/assets/game-cover';
import { SaveCard, SaveHero } from '@/features/games/save-card';
import { SaveModal } from '@/features/saves/save-modal';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';

const SAVE_CARD_MIN_WIDTH = 420;

export default function GamesScreen() {
  const { t } = useTranslation();
  const catalog = useCatalog();
  const saves = useSaves();
  const storages = useStorages();
  const session = useTransferSession({ watch: true });
  const { desktop, contentWidth } = useLayout();
  const [creating, setCreating] = useState<CatalogGame | null>(null);
  const notice = useNotice();
  const [choosing, setChoosing] = useState(false);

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

  const groups = catalog.data;
  const gap = desktop ? spacing.lg : spacing.md;
  const columns = desktop ? Math.max(1, Math.floor((contentWidth + gap) / (SAVE_CARD_MIN_WIDTH + gap))) : 1;
  const cardWidth = (contentWidth - gap * (columns - 1)) / columns;
  const sessionStorage = storages.data?.find((storage) => storage.id === session.data?.storageId);
  const connectedTo = sessionStorage ? t(sessionStorage.kind === 'bank' ? 'boxes.bank' : 'boxes.home') : null;
  const mine = sortSavesByRecent(saves.data).flatMap((save) => {
    const group = findGroupByGame(groups, save.gameId);
    const game = group?.games.find((candidate) => candidate.id === save.gameId);
    return group && game ? [{ save, group, game }] : [];
  });
  const [latest, ...others] = mine;
  const connected = (saveId: string) => (session.data?.saveId === saveId ? connectedTo : null);
  const entries = catalogEntries(groups, new Set(saves.data.map((save) => save.gameId)));
  const savesPerGame = (gameId: number) => saves.data.filter((save) => save.gameId === gameId).length;
  const choices = entries
    .filter(({ game }) => savesPerGame(game.id) < MAX_SAVES_PER_GAME)
    .map(({ group, game }) => ({
      value: game.id,
      id: game.id,
      name: game.name,
      label: game.name,
      detail: `${t(`games.platformsShort.${game.platform}`)} · ${gameRegion(group)}`,
      icon: <GameCover slug={game.slug} name={game.name} size={28} />,
    }));

  return (
    <Screen
      title={t('tabs.games')}
      subtitle={t('games.subtitle')}
      scroll
      overlay={<Notice message={notice.message} />}>
      <View style={styles.list}>
        <View style={styles.section} testID="games-my-saves">
          <View style={styles.titleRow}>
            <Text style={styles.title} accessibilityRole="header">
              {t('games.mySaves')}
            </Text>
            {mine.length > 0 ? (
              <View style={styles.countPill}>
                <Text style={styles.countText}>{mine.length}</Text>
              </View>
            ) : null}
          </View>
          {latest ? (
            <SaveHero {...latest} connectedTo={connected(latest.save.id)} />
          ) : (
            <Text style={styles.empty} testID="games-no-saves">
              {t('games.emptySaves')}
            </Text>
          )}
          <View style={[styles.grid, { gap }]}>
            {others.map(({ save, group, game }) => (
              <View key={save.id} style={{ width: cardWidth }}>
                <SaveCard save={save} group={group} game={game} connectedTo={connected(save.id)} />
              </View>
            ))}
            <View style={{ width: cardWidth }}>
              <AddSaveCard onPress={() => setChoosing(true)} />
            </View>
          </View>
        </View>
        <GameCatalog
          entries={entries}
          saves={saves.data}
          onPick={setCreating}
          onFull={() => notice.show(t('games.saveLimitReached', { max: MAX_SAVES_PER_GAME }))}
        />
      </View>
      <SaveModal
        game={creating}
        choices={choosing ? choices : undefined}
        onClose={() => {
          setCreating(null);
          setChoosing(false);
        }}
        onCreated={(id) => {
          setCreating(null);
          setChoosing(false);
          router.push({ pathname: '/games/save', params: { id } });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.xxl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  section: {
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 18,
  },
  countPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  countText: {
    color: colors.textMuted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  empty: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
