import { type Ref, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { FilterMenu } from '@/components/filter-menu';
import { SearchField, type SearchFieldHandle } from '@/components/search-field';
import { type Save } from '@/data/saves';
import { type CatalogGame, type GamePlatform } from '@/domain/catalog';
import { MAX_SAVES_PER_GAME } from '@/domain/game-limits';
import {
  type CatalogEntry,
  catalogGenerations,
  catalogPlatforms,
  filterCatalog,
} from '@/domain/game-catalog';
import { gameRegion } from '@/domain/game-regions';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { colors, fonts, spacing, useLayout } from '@/theme';

import { GamePoster } from './game-poster';

const POSTER_MIN_WIDTH = 170;
const MOBILE_COLUMNS = 2;
const SEARCH_WIDTH = 384;

type GameCatalogProps = {
  entries: CatalogEntry[];
  saves: Save[];
  onPick: (game: CatalogGame) => void;
  onFull: () => void;
  searchRef?: Ref<SearchFieldHandle>;
};

export function GameCatalog({ entries, saves, onPick, onFull, searchRef }: GameCatalogProps) {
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
  const numeral = (id: number) => GENERATION_NUMERALS[id - 1] ?? String(id);
  const sections = catalogGenerations(visible).map((id) => {
    const sectionEntries = visible.filter(({ group }) => group.generationId === id);
    return {
      id,
      entries: sectionEntries,
      regions: [...new Set(sectionEntries.map(({ group }) => gameRegion(group)))],
    };
  });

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

  const filters = (
    <>
      <View style={desktop ? null : styles.menuMobile}>
        <FilterMenu
          label={t('games.filterGeneration')}
          allLabel={t('games.allGenerations')}
          value={generation}
          options={catalogGenerations(entries)
            .reverse()
            .map((id) => ({ value: id, label: t('games.generation', { number: numeral(id) }) }))}
          onChange={setGeneration}
          testID="games-generation"
        />
      </View>
      <View style={desktop ? null : styles.menuMobile}>
        <FilterMenu
          label={t('games.filterPlatform')}
          allLabel={t('games.allPlatforms')}
          value={platform}
          options={catalogPlatforms(entries).map((id) => ({ value: id, label: t(`games.platforms.${id}`) }))}
          onChange={setPlatform}
          testID="games-platform"
        />
      </View>
    </>
  );
  const count = (
    <Text style={styles.count} testID="games-count">
      {t('games.gamesCount', { count: visible.length })}
    </Text>
  );

  return (
    <View style={styles.catalog} testID="games-catalog">
      <Text style={styles.title} accessibilityRole="header">
        {t('games.catalog')}
      </Text>
      <View style={styles.toolbar}>
        {desktop ? (
          <View style={styles.toolbarRow}>
            <View style={styles.search}>
              <Search query={query} onChange={setQuery} searchRef={searchRef} />
            </View>
            {filters}
            <View style={styles.spacer} />
            {count}
          </View>
        ) : (
          <>
            <Search query={query} onChange={setQuery} searchRef={searchRef} />
            <View style={styles.toolbarRow}>{filters}</View>
            <View style={styles.countMobile}>{count}</View>
          </>
        )}
      </View>
      <View style={styles.divider} />
      {visible.length === 0 ? <EmptyState message={t('games.emptyFilter')} /> : null}
      {sections.map((section) => (
        <View key={section.id} style={styles.section} testID={`games-generation-${section.id}`}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('games.generation', { number: numeral(section.id) })}</Text>
            <Text style={styles.sectionRegions} numberOfLines={1}>
              {section.regions.join(' · ')}
            </Text>
            <View style={styles.sectionLine} />
            <Text style={styles.sectionCount}>
              {t('games.gamesCount', { count: section.entries.length })}
            </Text>
          </View>
          <View style={[styles.grid, { gap }]}>{section.entries.map(poster)}</View>
        </View>
      ))}
    </View>
  );
}

type SearchProps = {
  query: string;
  onChange: (value: string) => void;
  searchRef?: Ref<SearchFieldHandle>;
};

function Search({ query, onChange, searchRef }: SearchProps) {
  const { t } = useTranslation();

  return (
    <SearchField
      value={query}
      onChangeText={onChange}
      placeholder={t('games.searchGames')}
      clearLabel={t('common.clear')}
      testID="games-search"
      ref={searchRef}
    />
  );
}

const styles = StyleSheet.create({
  catalog: {
    gap: spacing.lg,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 18,
  },
  toolbar: {
    gap: spacing.sm,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  search: {
    width: SEARCH_WIDTH,
  },
  menuMobile: {
    flex: 1,
  },
  spacer: {
    flex: 1,
  },
  count: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  countMobile: {
    alignItems: 'flex-end',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 14,
  },
  sectionRegions: {
    flexShrink: 1,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  sectionLine: {
    flex: 1,
    height: 1,
    minWidth: spacing.lg,
    backgroundColor: colors.border,
  },
  sectionCount: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
