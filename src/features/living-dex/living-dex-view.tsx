import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { useBackToTop } from '@/components/back-to-top';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { FilterMenu } from '@/components/filter-menu';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { ProgressCard } from '@/components/progress-card';
import { ScreenHeader } from '@/components/screen';
import { SearchField } from '@/components/search-field';
import { Tabs } from '@/components/tabs';
import { setBoxFilter } from '@/data/box-filter';
import { useHomeRegistry, useRemoveRegistrations } from '@/data/home-registry';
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
  livingDexEntries,
  livingDexProgress,
  livingEntryCount,
  obtainedForms,
} from '@/domain/living-dex';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { formRegistrationIds, registeredForms } from '@/domain/home-registry';
import { matchesSearch } from '@/domain/search';
import { generationRegions } from '@/domain/species-regions';
import { storageHref } from '@/features/boxes/storage-nav';
import { useDexMode, useDexModeTabs } from '@/features/dex/dex-mode';
import { DexRecordToggle, useDexRecord } from '@/features/dex/dex-record';
import { formLabel } from '@/features/dex/form-label';
import { SpeciesCard } from '@/features/dex/species-card';
import { colors, spacing, useLayout } from '@/theme';

import { LivingFormsSheet, type PokemonLocation } from './living-forms-sheet';

const CARD_MIN_WIDTH = 104;
const CARD_MIN_WIDTH_DESKTOP = 128;
const filters: LivingDexFilter[] = ['all', 'missing', 'incomplete'];

export function LivingDexView() {
  const { t } = useTranslation();
  const { desktop, contentWidth, padding } = useLayout();
  const list = useRef<FlatList<DexEntry>>(null);
  const backToTop = useBackToTop(list, !desktop);
  const reference = useReferenceData();
  const settings = useLivingDexSettings();
  const pokemonQuery = useOwnedPokemon();
  const storagesQuery = useStorages();
  const [mode, setMode] = useDexMode();
  const modeTabs = useDexModeTabs('living');
  const [record, setRecord] = useDexRecord('stored');
  const registry = useHomeRegistry();
  const removeRegistrations = useRemoveRegistrations();
  const [removing, setRemoving] = useState<number | null>(null);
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

  const counted = useMemo(() => {
    if (!obtained || record === 'stored') return obtained;
    return registry.data ? registeredForms(registry.data, mode === 'shiny', obtained.keys()) : null;
  }, [obtained, record, registry.data, mode]);

  const speciesNames = reference.data?.species;
  const visible = useMemo(() => {
    if (!entries || !counted) return [];
    return filterLivingEntries(entries, counted, filter).filter((entry) => {
      const species = speciesNames?.get(entry.speciesId);
      if (generation !== null && species?.generationId !== generation) return false;
      return matchesSearch(query, species?.name ?? '', [entry.speciesId]);
    });
  }, [entries, counted, filter, generation, query, speciesNames]);
  const summary = useMemo(
    () => (entries && counted ? livingDexProgress(entries, counted) : null),
    [entries, counted],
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
  const formSpecies = reference.data?.forms;
  const searchForm = useCallback(
    (formId: number) =>
      searchHome({ speciesId: formSpecies?.get(formId)?.speciesId ?? null, formId, shiny: mode === 'shiny' }),
    [formSpecies, mode, searchHome],
  );
  const searchSpecies = useCallback((speciesId: number) => searchHome({ speciesId }), [searchHome]);

  const openSheet = useCallback(
    (entry: DexEntry) => {
      if (entry.formIds.some((formId) => counted?.has(formId))) setOpenSpeciesId(entry.speciesId);
    },
    [counted],
  );

  const title = (
    <ScreenHeader
      title={t('tabs.livingDex')}
      subtitle={t(record === 'stored' ? 'livingDex.homeOnly' : 'livingDex.homeRegistered')}
    />
  );
  const failed =
    reference.error || settings.error || pokemonQuery.error || storagesQuery.error || registry.error;
  if (failed || !entries || !obtained || !counted || !summary || !reference.data)
    return (
      <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, { padding }]}>
        {title}
        {failed ? <LoadError /> : <LoadingState />}
      </ScrollView>
    );

  const { species, forms } = reference.data;
  const openEntry = entries.find((entry) => entry.speciesId === openSpeciesId) ?? null;
  const removingForm = removing === null ? undefined : forms.get(removing);
  const recordToggle = <DexRecordToggle value={record} onChange={setRecord} testPrefix="living" />;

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
  const search = (
    <SearchField
      value={query}
      onChangeText={setQuery}
      placeholder={t('dex.search')}
      clearLabel={t('common.clear')}
      shortcut
      testID="living-search"
    />
  );
  const top = (
    <View style={styles.top}>
      {title}
      <Tabs items={modeTabs} value={mode} onChange={setMode} trailing={desktop ? recordToggle : null} />
      {desktop ? null : recordToggle}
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
        {desktop ? null : search}
        <View style={styles.menus}>
          <View style={desktop ? null : styles.menu}>
            <FilterMenu<Exclude<LivingDexFilter, 'all'>>
              label={t('livingDex.filters.all')}
              allLabel={t('livingDex.filters.all')}
              value={filter === 'all' ? null : filter}
              options={filters.flatMap((value) =>
                value === 'all' ? [] : [{ value, label: t(`livingDex.filters.${value}`) }],
              )}
              onChange={(value) => setFilter(value ?? 'all')}
              testID="living-filter"
            />
          </View>
          <View style={desktop ? null : styles.menu}>{generationMenu}</View>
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
          const count = livingEntryCount(item, counted);
          const firstObtained = item.formIds.find((formId) => counted.has(formId));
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
      {backToTop.button}
      <LivingFormsSheet
        entry={openEntry}
        speciesName={openEntry ? (species.get(openEntry.speciesId)?.name ?? '') : ''}
        mode={mode}
        forms={forms}
        obtained={obtained}
        registered={record === 'registered' ? counted : null}
        locate={locate}
        onRemoveRegistration={setRemoving}
        onSearchForm={searchForm}
        onSearchSpecies={searchSpecies}
        onClose={() => setOpenSpeciesId(null)}
      />
      <ConfirmDialog
        visible={removingForm !== undefined}
        title={t('livingDex.removeTitle')}
        message={t('livingDex.removeMessage', {
          form: removingForm
            ? `${species.get(removingForm.speciesId)?.name ?? ''} · ${formLabel(removingForm, t)}`
            : '',
        })}
        confirmLabel={t('livingDex.removeRegistration')}
        onConfirm={() => {
          if (removing !== null && registry.data)
            removeRegistrations.mutate(formRegistrationIds(registry.data, removing, mode === 'shiny'));
          setRemoving(null);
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
});
