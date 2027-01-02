import { router } from 'expo-router';
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { useBackToTop } from '@/components/back-to-top';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { FilterMenu } from '@/components/filter-menu';
import { ProgressCard } from '@/components/progress-card';
import { SearchField } from '@/components/search-field';
import { setBoxFilter } from '@/data/box-filter';
import { useRemoveRegistrations } from '@/data/home-registry';
import { EMPTY_FILTER } from '@/domain/box-search';
import { type DexEntry } from '@/domain/dex';
import { GENERATION_NUMERALS } from '@/domain/generations';
import {
  filterHomeDexEntries,
  type HomeDexEntry,
  type HomeDexFilter,
  type HomeDexId,
  homeDexProgress,
  NATIONAL_DEX,
} from '@/domain/home-dex';
import { matchesSearch } from '@/domain/search';
import { generationRegions } from '@/domain/species-regions';
import { storageHref } from '@/features/boxes/storage-nav';
import { DexRecordToggle, useDexRecord } from '@/features/dex/dex-record';
import { SpeciesCard } from '@/features/dex/species-card';
import { openPokedexDetail } from '@/features/pokedex/pokedex-link';
import { spacing, useLayout } from '@/theme';

import { HomeDexSpeciesSheet } from './home-dex-species-sheet';
import { useHomeDex } from './use-home-dex';

const CARD_MIN_WIDTH = 104;
const CARD_MIN_WIDTH_DESKTOP = 128;
const filters: HomeDexFilter[] = ['all', 'missing', 'registered'];

type HomeDexViewProps = {
  dexId: HomeDexId;
  originName: string | null;
  header: ReactNode;
};

export function HomeDexView({ dexId, originName, header }: HomeDexViewProps) {
  const { t } = useTranslation();
  const { desktop, contentWidth, padding } = useLayout();
  const list = useRef<FlatList<HomeDexEntry>>(null);
  const backToTop = useBackToTop(list, !desktop);
  const [record, setRecord] = useDexRecord('registered');
  const { registryOf, registrationIdsOf, entriesOf, reference, error } = useHomeDex(record);
  const removeRegistrations = useRemoveRegistrations();
  const [removing, setRemoving] = useState<number | null>(null);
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

  if (error || !registered || !summary || !reference || !species)
    return (
      <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, { padding }]}>
        <View style={styles.top}>{header}</View>
        {error ? <LoadError /> : <LoadingState />}
      </ScrollView>
    );

  const openEntry = entries.find((entry) => entry.speciesId === openSpeciesId) ?? null;

  const search = (
    <SearchField
      value={query}
      onChangeText={setQuery}
      placeholder={t('dex.search')}
      clearLabel={t('common.clear')}
      shortcut
      testID="home-dex-search"
    />
  );
  const top = (
    <View style={styles.top}>
      {header}
      <DexRecordToggle value={record} onChange={setRecord} testPrefix="home-dex" />
      <ProgressCard
        label={t(record === 'stored' ? 'homeDex.stored' : 'homeDex.registered')}
        done={summary.done}
        total={summary.total}
        testID="home-dex-progress"
      />
      <View style={[styles.controls, desktop && styles.controlsDesktop]}>
        {desktop ? null : search}
        <View style={styles.menus}>
          <View style={desktop ? null : styles.menu}>
            <FilterMenu<Exclude<HomeDexFilter, 'all'>>
              label={t('homeDex.filters.all')}
              allLabel={t('homeDex.filters.all')}
              value={filter === 'all' ? null : filter}
              options={filters.flatMap((value) =>
                value === 'all' ? [] : [{ value, label: t(`homeDex.filters.${value}`) }],
              )}
              onChange={(value) => setFilter(value ?? 'all')}
              testID="home-dex-filter"
            />
          </View>
          {dexId === NATIONAL_DEX ? (
            <View style={desktop ? null : styles.menu}>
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
                testID="home-dex-generation"
              />
            </View>
          ) : null}
        </View>
        {desktop ? <View style={styles.search}>{search}</View> : null}
      </View>
    </View>
  );

  return (
    <View style={styles.page}>
      <FlatList
        ref={list}
        onScroll={backToTop.onScroll}
        scrollEventThrottle={backToTop.scrollEventThrottle}
        key={columns}
        data={visible}
        numColumns={columns}
        keyExtractor={(entry) => String(entry.speciesId)}
        ListHeaderComponent={top}
        style={styles.page}
        contentContainerStyle={[
          styles.pageContent,
          { padding, paddingBottom: padding + backToTop.bottomInset },
        ]}
        initialNumToRender={columns * 6}
        windowSize={7}
        ListEmptyComponent={<EmptyState message={t('dex.emptyFilter')} />}
        renderItem={({ item }) => {
          const registeredSpecies = registered.get(item.speciesId);
          const defaultForm = defaultForms.get(item.speciesId) ?? item.speciesId;
          return (
            <View style={{ width: `${100 / columns}%` }}>
              <SpeciesCard
                entry={{ ...item, formIds: [defaultForm] }}
                name={species.get(item.speciesId)?.name ?? ''}
                status={registeredSpecies ? 'caught' : 'none'}
                statusLabel={t(registeredSpecies ? 'homeDex.status.registered' : 'homeDex.status.missing')}
                spriteFormId={defaultForm}
                formsDone={registeredSpecies ? 1 : 0}
                shiny={false}
                onPress={openSheet}
                onLongPress={openSheet}
              />
            </View>
          );
        }}
      />
      {backToTop.button}
      <HomeDexSpeciesSheet
        entry={openEntry}
        speciesName={openEntry ? (species.get(openEntry.speciesId)?.name ?? '') : ''}
        spriteFormId={openEntry ? (defaultForms.get(openEntry.speciesId) ?? openEntry.speciesId) : 0}
        record={openEntry ? registered.get(openEntry.speciesId) : undefined}
        originName={originName}
        onSearchHome={searchHome}
        onOpenDetails={openDetails}
        onRemoveRegistration={setRemoving}
        onClose={() => setOpenSpeciesId(null)}
      />
      <ConfirmDialog
        visible={removing !== null}
        title={t('homeDex.removeTitle')}
        message={t('homeDex.removeMessage', {
          species: removing === null ? '' : (species.get(removing)?.name ?? ''),
        })}
        confirmLabel={t('homeDex.removeRegistration')}
        onConfirm={() => {
          if (removing !== null) removeRegistrations.mutate(registrationIdsOf(dexId, removing));
          setRemoving(null);
          setOpenSpeciesId(null);
        }}
        onCancel={() => setRemoving(null)}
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
  controls: {
    gap: spacing.sm,
  },
  controlsDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.lg,
  },
  search: {
    width: 280,
    marginLeft: 'auto',
  },
  menus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  menu: {
    flex: 1,
  },
});
