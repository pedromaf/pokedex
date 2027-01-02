import { router } from 'expo-router';
import { memo, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useBackToTop } from '@/components/back-to-top';
import { EmptyState } from '@/components/empty-state';
import { FilterMenu } from '@/components/filter-menu';
import { LoadError } from '@/components/load-error';
import { LoadingState } from '@/components/loading-state';
import { Screen, ScreenHeader } from '@/components/screen';
import { SearchField } from '@/components/search-field';
import { useHover } from '@/components/use-hover';
import { useReferenceData } from '@/data/reference';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { matchesSearch } from '@/domain/search';
import { generationRegions, groupByRegion } from '@/domain/species-regions';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';

const TILE_MIN_WIDTH = 112;
const TILE_MIN_WIDTH_DESKTOP = 140;
const SEARCH_WIDTH = 384;

type ListRow =
  | { kind: 'region'; key: string; region: string; generationId: number; count: number; first: boolean }
  | { kind: 'tiles'; key: string; species: { id: number; name: string }[] };

export function nationalLabel(speciesId: number): string {
  return `#${String(speciesId).padStart(4, '0')}`;
}

export function PokedexScreen() {
  const { t } = useTranslation();
  const { desktop, contentWidth, padding } = useLayout();
  const list = useRef<FlatList<ListRow>>(null);
  const backToTop = useBackToTop(list, !desktop);
  const reference = useReferenceData();
  const [query, setQuery] = useState('');
  const [generation, setGeneration] = useState<number | null>(null);
  const gap = desktop ? spacing.md : spacing.sm;
  const columns = Math.max(
    3,
    Math.floor((contentWidth + gap) / ((desktop ? TILE_MIN_WIDTH_DESKTOP : TILE_MIN_WIDTH) + gap)),
  );
  const tileWidth = (contentWidth - gap * (columns - 1)) / columns;

  const defaultForms = useMemo(() => {
    const map = new Map<number, number>();
    for (const form of reference.data?.forms.values() ?? []) {
      if (form.isDefault && !map.has(form.speciesId)) map.set(form.speciesId, form.id);
    }
    return map;
  }, [reference.data]);

  const visible = useMemo(
    () =>
      [...(reference.data?.species.values() ?? [])]
        .filter((species) => generation === null || species.generationId === generation)
        .filter((species) => matchesSearch(query, species.name, [species.id]))
        .sort((a, b) => a.id - b.id),
    [reference.data, generation, query],
  );

  const rows = useMemo(() => {
    const result: ListRow[] = [];
    for (const [index, section] of groupByRegion(visible).entries()) {
      result.push({
        kind: 'region',
        key: `region-${section.region}`,
        region: section.region,
        generationId: section.generationId,
        count: section.species.length,
        first: index === 0,
      });
      for (let start = 0; start < section.species.length; start += columns) {
        result.push({
          kind: 'tiles',
          key: `tiles-${section.region}-${start}`,
          species: section.species.slice(start, start + columns),
        });
      }
    }
    return result;
  }, [visible, columns]);

  if (reference.error)
    return (
      <Screen title={t('tabs.pokedex')}>
        <LoadError />
      </Screen>
    );
  if (!reference.data)
    return (
      <Screen title={t('tabs.pokedex')}>
        <LoadingState />
      </Screen>
    );

  const search = (
    <SearchField
      value={query}
      onChangeText={setQuery}
      placeholder={t('pokedex.search')}
      clearLabel={t('common.clear')}
      shortcut
      testID="pokedex-search"
    />
  );
  const generationMenu = (
    <FilterMenu
      label={t('games.filterGeneration')}
      allLabel={t('livingDex.allGenerations')}
      value={generation}
      options={GENERATION_NUMERALS.map((numeral, index) => ({
        value: index + 1,
        label: t('games.generation', { number: numeral }),
        detail: generationRegions(index + 1).join(' · '),
      }))}
      onChange={setGeneration}
      testID="pokedex-generation"
    />
  );
  const count = <Text style={styles.count}>{t('pokedex.count', { count: visible.length })}</Text>;

  return (
    <Screen title={t('tabs.pokedex')} flush>
      <FlatList
        ref={list}
        onScroll={backToTop.onScroll}
        scrollEventThrottle={backToTop.scrollEventThrottle}
        data={rows}
        keyExtractor={(row) => row.key}
        contentContainerStyle={{ padding, paddingBottom: padding + backToTop.bottomInset, gap }}
        initialNumToRender={8}
        windowSize={7}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader title={t('tabs.pokedex')} subtitle={t('pokedex.subtitle')} />
            {desktop ? (
              <View style={styles.toolbar}>
                <View style={styles.search}>{search}</View>
                {generationMenu}
                <View style={styles.spacer} />
                {count}
              </View>
            ) : (
              <View style={styles.toolbarMobile}>
                {search}
                {generationMenu}
                <View style={styles.countMobile}>{count}</View>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={<EmptyState message={t('pokedex.noResults')} />}
        renderItem={({ item }) =>
          item.kind === 'region' ? (
            <View
              style={[styles.regionHeader, !item.first && styles.regionHeaderSpaced]}
              testID={`pokedex-region-${item.region.toLowerCase()}`}>
              <Text style={styles.regionTitle}>{item.region}</Text>
              <Text style={styles.regionGeneration}>
                {t('games.generation', { number: GENERATION_NUMERALS[item.generationId - 1] })}
              </Text>
              <View style={styles.regionLine} />
              <Text style={styles.regionCount}>{t('pokedex.count', { count: item.count })}</Text>
            </View>
          ) : (
            <View style={[styles.tiles, { gap }]}>
              {item.species.map((species) => (
                <View key={species.id} style={{ width: tileWidth }}>
                  <SpeciesTile
                    speciesId={species.id}
                    formId={defaultForms.get(species.id) ?? species.id}
                    name={species.name}
                  />
                </View>
              ))}
            </View>
          )
        }
      />
      {backToTop.button}
    </Screen>
  );
}

const SpeciesTile = memo(function SpeciesTile({
  speciesId,
  formId,
  name,
}: {
  speciesId: number;
  formId: number;
  name: string;
}) {
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${nationalLabel(speciesId)} ${name}`}
      onPress={() => router.push({ pathname: '/pokedex/detail', params: { id: String(speciesId) } })}
      {...hoverProps}
      style={({ pressed }) => [styles.tile, hovered && styles.tileHovered, pressed && styles.pressed]}
      testID={`pokedex-species-${speciesId}`}>
      <PokemonSprite formId={formId} size={80} />
      <Text style={styles.number}>{nationalLabel(speciesId)}</Text>
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  header: {
    gap: spacing.lg,
    paddingBottom: spacing.sm,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  toolbarMobile: {
    gap: spacing.sm,
  },
  search: {
    width: SEARCH_WIDTH,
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
  regionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  regionHeaderSpaced: {
    paddingTop: spacing.lg,
  },
  regionTitle: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 18,
  },
  regionGeneration: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  regionLine: {
    flex: 1,
    height: 1,
    minWidth: spacing.lg,
    backgroundColor: colors.border,
  },
  regionCount: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  tiles: {
    flexDirection: 'row',
  },
  tile: {
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: 2,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tileHovered: {
    borderColor: colors.input,
    boxShadow: '0 12px 32px -16px rgba(0, 0, 0, 0.7)',
    transform: [{ translateY: -4 }],
  },
  pressed: {
    opacity: 0.7,
  },
  number: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  name: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
  },
});
