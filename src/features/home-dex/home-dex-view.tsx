import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { ProgressBar } from '@/components/progress-bar';
import { SearchField } from '@/components/search-field';
import { setBoxFilter } from '@/data/box-filter';
import { EMPTY_FILTER } from '@/domain/box-search';
import { type DexEntry } from '@/domain/dex';
import { GENERATION_NUMERALS } from '@/domain/generations';
import {
  filterHomeDexEntries,
  type HomeDexFilter,
  type HomeDexId,
  homeDexProgress,
  NATIONAL_DEX,
} from '@/domain/home-dex';
import { matchesSearch } from '@/domain/search';
import { storageHref } from '@/features/boxes/storage-nav';
import { SpeciesCard } from '@/features/dex/species-card';
import { openPokedexDetail } from '@/features/pokedex/pokedex-link';
import { spacing, useLayout } from '@/theme';

import { HomeDexSpeciesSheet } from './home-dex-species-sheet';
import { useHomeDex } from './use-home-dex';

const CARD_MIN_WIDTH = 104;
const CARD_MIN_WIDTH_DESKTOP = 128;
const filters: HomeDexFilter[] = ['all', 'missing', 'registered'];

export function HomeDexView({ dexId, originName }: { dexId: HomeDexId; originName: string | null }) {
  const { t } = useTranslation();
  const { desktop, contentWidth } = useLayout();
  const { registryOf, entriesOf, reference, error } = useHomeDex();
  const [filter, setFilter] = useState<HomeDexFilter>('all');
  const [query, setQuery] = useState('');
  const [generation, setGeneration] = useState<number | null>(null);
  const [openSpeciesId, setOpenSpeciesId] = useState<number | null>(null);

  const columns = Math.max(3, Math.floor(contentWidth / (desktop ? CARD_MIN_WIDTH_DESKTOP : CARD_MIN_WIDTH)));
  const entries = useMemo(() => entriesOf(dexId), [entriesOf, dexId]);
  const registered = useMemo(() => registryOf(dexId), [registryOf, dexId]);

  const defaultForms = useMemo(() => {
    const bySpecies = new Map<number, number>();
    for (const form of reference?.forms.values() ?? [])
      if (form.isDefault && !bySpecies.has(form.speciesId)) bySpecies.set(form.speciesId, form.id);
    return bySpecies;
  }, [reference]);

  const species = reference?.species;
  const visible = useMemo(() => {
    if (!registered) return [];
    return filterHomeDexEntries(entries, registered, filter).filter((entry) => {
      const current = species?.get(entry.speciesId);
      if (generation !== null && current?.generationId !== generation) return false;
      return matchesSearch(query, current?.name ?? '', [entry.speciesId, entry.entryNumber]);
    });
  }, [entries, registered, filter, generation, query, species]);

  const summary = useMemo(
    () => (registered ? homeDexProgress(entries, registered) : null),
    [entries, registered],
  );

  const openSheet = useCallback((entry: DexEntry) => setOpenSpeciesId(entry.speciesId), []);

  const searchHome = useCallback((speciesId: number) => {
    setOpenSpeciesId(null);
    setBoxFilter('home', { ...EMPTY_FILTER, speciesId }, { showResults: true });
    router.navigate(storageHref('home'));
  }, []);

  const openDetails = useCallback((speciesId: number) => {
    setOpenSpeciesId(null);
    openPokedexDetail(speciesId);
  }, []);

  if (error) return <LoadError />;
  if (!registered || !summary || !reference || !species) return <LoadingState />;

  const openEntry = entries.find((entry) => entry.speciesId === openSpeciesId) ?? null;

  return (
    <View style={styles.container}>
      <ProgressBar label={t('homeDex.registered')} done={summary.done} total={summary.total} />
      <View style={[styles.controls, desktop && styles.controlsDesktop]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipRow}
          contentContainerStyle={styles.chips}>
          {filters.map((value) => (
            <Chip
              key={value}
              label={t(`homeDex.filters.${value}`)}
              selected={filter === value}
              onPress={() => setFilter(value)}
              testID={`home-dex-filter-${value}`}
            />
          ))}
        </ScrollView>
        <View style={desktop ? styles.search : null}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={t('dex.search')}
            clearLabel={t('common.clear')}
            shortcut
            testID="home-dex-search"
          />
        </View>
      </View>
      {dexId === NATIONAL_DEX ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipRow}
          contentContainerStyle={styles.chips}>
          <Chip
            label={t('livingDex.allGenerations')}
            selected={generation === null}
            onPress={() => setGeneration(null)}
            testID="home-dex-generation-all"
          />
          {GENERATION_NUMERALS.map((label, index) => (
            <Chip
              key={label}
              label={label}
              selected={generation === index + 1}
              onPress={() => setGeneration(generation === index + 1 ? null : index + 1)}
              testID={`home-dex-generation-chip-${index + 1}`}
            />
          ))}
        </ScrollView>
      ) : null}
      <FlatList
        key={columns}
        data={visible}
        numColumns={columns}
        keyExtractor={(entry) => String(entry.speciesId)}
        contentContainerStyle={styles.grid}
        initialNumToRender={columns * 6}
        windowSize={7}
        ListEmptyComponent={<EmptyState message={t('dex.emptyFilter')} />}
        renderItem={({ item }) => {
          const record = registered.get(item.speciesId);
          const defaultForm = defaultForms.get(item.speciesId) ?? item.speciesId;
          return (
            <View style={{ width: `${100 / columns}%` }}>
              <SpeciesCard
                entry={{ ...item, formIds: [defaultForm] }}
                name={species.get(item.speciesId)?.name ?? ''}
                status={record ? 'caught' : 'none'}
                statusLabel={t(record ? 'homeDex.status.registered' : 'homeDex.status.missing')}
                spriteFormId={defaultForm}
                formsDone={record ? 1 : 0}
                shiny={false}
                onPress={openSheet}
                onLongPress={openSheet}
              />
            </View>
          );
        }}
      />
      <HomeDexSpeciesSheet
        entry={openEntry}
        speciesName={openEntry ? (species.get(openEntry.speciesId)?.name ?? '') : ''}
        spriteFormId={openEntry ? (defaultForms.get(openEntry.speciesId) ?? openEntry.speciesId) : 0}
        record={openEntry ? registered.get(openEntry.speciesId) : undefined}
        originName={originName}
        onSearchHome={searchHome}
        onOpenDetails={openDetails}
        onClose={() => setOpenSpeciesId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.md,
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
  chipRow: {
    flexGrow: 0,
    flexShrink: 0,
  },
  chips: {
    gap: spacing.sm,
  },
  search: {
    width: 280,
    marginLeft: 'auto',
  },
  grid: {
    paddingBottom: spacing.xxl,
  },
});
