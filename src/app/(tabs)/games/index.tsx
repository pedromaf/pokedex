import { router } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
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
import { MAX_SAVES_PER_GAME } from '@/domain/game-limits';
import { sortSavesByRecent } from '@/domain/save-order';
import { GameCatalog } from '@/features/games/game-catalog';
import { SaveCard } from '@/features/games/save-card';
import { SaveModal } from '@/features/saves/save-modal';
import { colors, spacing, useLayout } from '@/theme';

const SAVE_CARD_MIN_WIDTH = 340;

export default function GamesScreen() {
  const { t } = useTranslation();
  const catalog = useCatalog();
  const saves = useSaves();
  const storages = useStorages();
  const session = useTransferSession({ watch: true });
  const { desktop, contentWidth } = useLayout();
  const [creating, setCreating] = useState<CatalogGame | null>(null);
  const notice = useNotice();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const catalogTop = useRef(0);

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
  const entries = catalogEntries(groups, new Set(saves.data.map((save) => save.gameId)));

  return (
    <Screen
      title={t('tabs.games')}
      actions={
        <Button
          label={t('games.newSave')}
          variant="secondary"
          onPress={() => scroll.current?.scrollTo({ y: catalogTop.current, animated: true })}
          testID="games-new-save"
        />
      }>
      <ScrollView ref={scroll} contentContainerStyle={styles.list}>
        <View style={styles.section} testID="games-my-saves">
          <Text style={styles.title} accessibilityRole="header">
            {t('games.mySaves')}
          </Text>
          {mine.length === 0 ? (
            <Text style={styles.empty} testID="games-no-saves">
              {t('games.emptySaves')}
            </Text>
          ) : (
            <View style={[styles.grid, { gap }]}>
              {mine.map(({ save, group, game }) => (
                <View key={save.id} style={{ width: cardWidth }}>
                  <SaveCard
                    save={save}
                    group={group}
                    game={game}
                    connectedTo={session.data?.saveId === save.id ? connectedTo : null}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
        <View onLayout={(event) => (catalogTop.current = event.nativeEvent.layout.y)}>
          <GameCatalog
            entries={entries}
            saves={saves.data}
            onPick={setCreating}
            onFull={() => notice.show(t('games.saveLimitReached', { max: MAX_SAVES_PER_GAME }))}
          />
        </View>
      </ScrollView>
      <Notice message={notice.message} />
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

const styles = StyleSheet.create({
  list: {
    gap: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  section: {
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  empty: {
    color: colors.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
