import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { FilterMenu } from '@/components/filter-menu';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { ProgressCard } from '@/components/progress-card';
import { ScreenHeader } from '@/components/screen';
import { SearchField } from '@/components/search-field';
import { SegmentedControl } from '@/components/segmented-control';
import { ShinyIcon } from '@/components/shiny-icon';
import { setBoxFilter } from '@/data/box-filter';
import { useLivingDexSettings } from '@/data/living-dex-settings';
import { useReferenceData } from '@/data/reference';
import {
  homeBoxIds,
  isAccountStorage,
  type OwnedPokemon,
  useOwnedPokemon,
  useStorages,
} from '@/data/storage';
import { type BoxFilter, EMPTY_FILTER } from '@/domain/box-search';
import { type DexEntry } from '@/domain/dex';
import {
  filterLivingEntries,
  type LivingDexFilter,
  type LivingDexMode,
  livingDexEntries,
  livingDexProgress,
  livingEntryCount,
  obtainedForms,
} from '@/domain/living-dex';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { matchesSearch } from '@/domain/search';
import { generationRegions } from '@/domain/species-regions';
import { storageHref } from '@/features/boxes/storage-nav';
import { SpeciesCard } from '@/features/dex/species-card';
import { colors, spacing, useLayout } from '@/theme';

import { LivingFormsSheet, type PokemonLocation } from './living-forms-sheet';

const CARD_MIN_WIDTH = 104;
const CARD_MIN_WIDTH_DESKTOP = 128;
const filters: LivingDexFilter[] = ['all', 'missing', 'incomplete'];

export function LivingDexView() {
  const { t } = useTranslation();
  const { desktop, contentWidth, padding } = useLayout();
  const reference = useReferenceData();
  const settings = useLivingDexSettings();
  const pokemonQuery = useOwnedPokemon();
  const storagesQuery = useStorages();
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: LivingDexMode = params.mode === 'shiny' ? 'shiny' : 'normal';
  const setMode = useCallback((next: LivingDexMode) => router.setParams({ mode: next }), []);
  const [filter, setFilter] = useState<LivingDexFilter>('all');
  const [query, setQuery] = useState('');
  const [generation, setGeneration] = useState<number | null>(null);
  const [openSpeciesId, setOpenSpeciesId] = useState<number | null>(null);

  const columns = Math.max(3, Math.floor(contentWidth / (desktop ? CARD_MIN_WIDTH_DESKTOP : CARD_MIN_WIDTH)));
  const kinds = settings.data?.[mode];

  const entries = useMemo(() => {
    if (!reference.data || !kinds) return null;
    return livingDexEntries(reference.data.forms.values(), new Set(kinds), reference.data.formOrder, mode);
  }, [reference.data, kinds, mode]);

  const obtained = useMemo(
    () =>
      pokemonQuery.data && storagesQuery.data
        ? obtainedForms(pokemonQuery.data, mode, homeBoxIds(storagesQuery.data))
        : null,
    [pokemonQuery.data, storagesQuery.data, mode],
  );

  const speciesNames = reference.data?.species;
  const visible = useMemo(() => {
    if (!entries || !obtained) return [];
    return filterLivingEntries(entries, obtained, filter).filter((entry) => {
      const species = speciesNames?.get(entry.speciesId);
      if (generation !== null && species?.generationId !== generation) return false;
      return matchesSearch(query, species?.name ?? '', [entry.speciesId]);
    });
  }, [entries, obtained, filter, generation, query, speciesNames]);
  const summary = useMemo(
    () => (entries && obtained ? livingDexProgress(entries, obtained) : null),
    [entries, obtained],
  );

  const boxes = useMemo(() => {
    const byId = new Map<string, Omit<PokemonLocation, 'slot' | 'pokemonId'>>();
    for (const storage of storagesQuery.data ?? []) {
      if (!isAccountStorage(storage)) continue;
      storage.boxes.forEach((box, boxIndex) => byId.set(box.id, { kind: storage.kind, box, boxIndex }));
    }
    return byId;
  }, [storagesQuery.data]);

  const locate = useCallback(
    (pokemon: OwnedPokemon): PokemonLocation | null => {
      const box = pokemon.boxId ? boxes.get(pokemon.boxId) : undefined;
      return box && pokemon.slot !== null ? { ...box, slot: pokemon.slot, pokemonId: pokemon.id } : null;
    },
    [boxes],
  );

  const searchHome = useCallback((patch: Partial<BoxFilter>) => {
    setOpenSpeciesId(null);
    setBoxFilter('home', { ...EMPTY_FILTER, ...patch }, { showResults: true });
    router.navigate(storageHref('home'));
  }, []);
  const searchForm = useCallback(
    (formId: number) => searchHome({ formId, shiny: mode === 'shiny' }),
    [mode, searchHome],
  );
  const searchSpecies = useCallback((speciesId: number) => searchHome({ speciesId }), [searchHome]);

  const openSheet = useCallback((entry: DexEntry) => setOpenSpeciesId(entry.speciesId), []);

  const title = <ScreenHeader title={t('tabs.livingDex')} subtitle={t('livingDex.homeOnly')} />;
  const failed = reference.error || settings.error || pokemonQuery.error || storagesQuery.error;
  if (failed || !entries || !obtained || !summary || !reference.data)
    return (
      <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, { padding }]}>
        {title}
        {failed ? <LoadError /> : <LoadingState />}
      </ScrollView>
    );

  const { species, forms } = reference.data;
  const openEntry = entries.find((entry) => entry.speciesId === openSpeciesId) ?? null;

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
      testID="living-generation"
    />
  );
  const top = (
    <View style={styles.top}>
      {title}
      <View style={[styles.summary, desktop && styles.summaryDesktop]}>
        <ProgressCard
          label={t('livingDex.progress.species')}
          done={summary.species.done}
          total={summary.species.total}
          color={mode === 'shiny' ? colors.shiny : undefined}
          style={styles.summaryItem}
          testID="living-progress-species"
        />
        <ProgressCard
          label={t('livingDex.progress.forms')}
          done={summary.forms.done}
          total={summary.forms.total}
          color={colors.partial}
          style={styles.summaryItem}
          testID="living-progress-forms"
        />
      </View>
      <View style={[styles.controls, desktop && styles.controlsDesktop]}>
        <View style={desktop && styles.mode}>
          <SegmentedControl<LivingDexMode>
            options={[
              { value: 'normal', label: t('livingDex.modes.normal'), testID: 'living-mode-normal' },
              {
                value: 'shiny',
                label: t('livingDex.modes.shiny'),
                icon: <ShinyIcon />,
                testID: 'living-mode-shiny',
              },
            ]}
            value={mode}
            onChange={setMode}
          />
        </View>
        <View style={styles.filterRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[styles.chipRow, desktop && styles.chipRowDesktop]}
            contentContainerStyle={styles.filters}>
            {filters.map((value) => (
              <Chip
                key={value}
                label={t(`livingDex.filters.${value}`)}
                selected={filter === value}
                onPress={() => setFilter(value)}
                testID={`living-filter-${value}`}
              />
            ))}
          </ScrollView>
          {generationMenu}
        </View>
        <View style={desktop ? styles.search : null}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={t('dex.search')}
            clearLabel={t('common.clear')}
            shortcut
            testID="living-search"
          />
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.page}>
      <FlatList
        key={columns}
        data={visible}
        numColumns={columns}
        keyExtractor={(entry) => String(entry.speciesId)}
        ListHeaderComponent={top}
        style={styles.page}
        contentContainerStyle={[styles.pageContent, { padding }]}
        initialNumToRender={columns * 6}
        windowSize={7}
        ListEmptyComponent={<EmptyState message={t('dex.emptyFilter')} />}
        renderItem={({ item }) => {
          const count = livingEntryCount(item, obtained);
          const firstObtained = item.formIds.find((formId) => obtained.has(formId));
          return (
            <View style={{ width: `${100 / columns}%` }}>
              <SpeciesCard
                entry={item}
                name={species.get(item.speciesId)?.name ?? ''}
                status={count.done > 0 ? 'caught' : 'none'}
                spriteFormId={firstObtained ?? item.formIds[0]}
                spriteShiny={mode === 'shiny'}
                formsDone={count.done}
                shiny={false}
                onPress={openSheet}
                onLongPress={openSheet}
              />
            </View>
          );
        }}
      />
      <LivingFormsSheet
        entry={openEntry}
        speciesName={openEntry ? (species.get(openEntry.speciesId)?.name ?? '') : ''}
        mode={mode}
        forms={forms}
        obtained={obtained}
        locate={locate}
        onSearchForm={searchForm}
        onSearchSpecies={searchSpecies}
        onClose={() => setOpenSpeciesId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  pageContent: {
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
  top: {
    gap: spacing.lg,
    paddingBottom: spacing.md,
  },
  chipRow: {
    flexGrow: 0,
    flexShrink: 1,
  },
  chipRowDesktop: {
    flexShrink: 0,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  controls: {
    gap: spacing.sm,
  },
  controlsDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.lg,
  },
  mode: {
    width: 240,
  },
  search: {
    width: 280,
    marginLeft: 'auto',
  },
  summary: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  summaryDesktop: {
    gap: spacing.lg,
  },
  summaryItem: {
    flex: 1,
  },
  filters: {
    gap: spacing.sm,
  },
});
