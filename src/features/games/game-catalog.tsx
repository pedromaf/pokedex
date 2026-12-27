import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { SearchField } from '@/components/search-field';
import { type Save } from '@/data/saves';
import { type CatalogGame, type GamePlatform } from '@/domain/catalog';
import { MAX_SAVES_PER_GAME } from '@/domain/game-limits';
import {
  type CatalogEntry,
  catalogGenerations,
  catalogPlatforms,
  filterCatalog,
} from '@/domain/game-catalog';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { colors, spacing, useLayout } from '@/theme';

import { GamePoster } from './game-poster';

const POSTER_MIN_WIDTH = 140;
const MOBILE_COLUMNS = 3;

type GameCatalogProps = {
  entries: CatalogEntry[];
  saves: Save[];
  onPick: (game: CatalogGame) => void;
  onFull: () => void;
};

export function GameCatalog({ entries, saves, onPick, onFull }: GameCatalogProps) {
  const { t } = useTranslation();
  const { desktop, contentWidth } = useLayout();
  const [query, setQuery] = useState('');
  const [generation, setGeneration] = useState<number | null>(null);
  const [platform, setPlatform] = useState<GamePlatform | null>(null);

  const gap = desktop ? spacing.md : spacing.sm;
  const columns = desktop
    ? Math.max(1, Math.floor((contentWidth + gap) / (POSTER_MIN_WIDTH + gap)))
    : MOBILE_COLUMNS;
  const width = Math.floor((contentWidth - gap * (columns - 1)) / columns);
  const visible = filterCatalog(entries, { query, generation, platform });
  const sections =
    generation === null
      ? catalogGenerations(visible).map((id) => ({
          id,
          entries: visible.filter(({ group }) => group.generationId === id),
        }))
      : [{ id: generation, entries: visible }];
  const numeral = (id: number) => GENERATION_NUMERALS[id - 1] ?? String(id);

  const poster = ({ group, game }: CatalogEntry) => {
    const count = saves.filter((save) => save.gameId === game.id).length;
    const full = count >= MAX_SAVES_PER_GAME;
    return (
      <GamePoster
        key={game.id}
        group={group}
        game={game}
        width={width}
        savesCount={count}
        full={full}
        onPress={() => (full ? onFull() : onPick(game))}
      />
    );
  };

  return (
    <View style={styles.catalog} testID="games-catalog">
      <View style={[styles.header, desktop && styles.headerDesktop]}>
        <Text style={styles.title} accessibilityRole="header">
          {t('games.catalog')}
        </Text>
        <View style={desktop ? styles.search : null}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={t('games.searchGames')}
            clearLabel={t('common.clear')}
            testID="games-search"
          />
        </View>
      </View>
      <FilterRow label={t('games.filterGeneration')}>
        <Chip
          label={t('games.all')}
          selected={generation === null}
          onPress={() => setGeneration(null)}
          testID="games-generation-all"
        />
        {catalogGenerations(entries).map((id) => (
          <Chip
            key={id}
            label={numeral(id)}
            selected={generation === id}
            onPress={() => setGeneration(generation === id ? null : id)}
            testID={`games-generation-filter-${id}`}
          />
        ))}
      </FilterRow>
      <FilterRow label={t('games.filterPlatform')}>
        <Chip
          label={t('games.all')}
          selected={platform === null}
          onPress={() => setPlatform(null)}
          testID="games-platform-all"
        />
        {catalogPlatforms(entries).map((id) => (
          <Chip
            key={id}
            label={t(`games.platformsShort.${id}`)}
            selected={platform === id}
            onPress={() => setPlatform(platform === id ? null : id)}
            testID={`games-platform-${id}`}
          />
        ))}
      </FilterRow>
      {visible.length === 0 ? <EmptyState message={t('games.emptyFilter')} /> : null}
      {sections.map((section) => (
        <View key={section.id} style={styles.section} testID={`games-generation-${section.id}`}>
          {generation === null ? (
            <Text style={styles.sectionTitle}>{t('games.generation', { number: numeral(section.id) })}</Text>
          ) : null}
          <View style={[styles.grid, { gap }]}>{section.entries.map(poster)}</View>
        </View>
      ))}
    </View>
  );
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.filterRow}
      contentContainerStyle={styles.filters}>
      <Text style={styles.filterLabel}>{label}</Text>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  catalog: {
    gap: spacing.md,
  },
  header: {
    gap: spacing.sm,
  },
  headerDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  search: {
    width: 320,
  },
  filterRow: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filters: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  filterLabel: {
    minWidth: 84,
    color: colors.textMuted,
    fontWeight: '600',
  },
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
});
