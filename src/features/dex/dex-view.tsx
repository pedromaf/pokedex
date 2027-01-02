import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useBackToTop } from '@/components/back-to-top';
import { FilterMenu } from '@/components/filter-menu';
import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { ProgressCard } from '@/components/progress-card';
import { SearchField } from '@/components/search-field';
import { useDexEntries } from '@/data/dex-entries';
import { useReferenceData } from '@/data/reference';
import { useMegaDex } from '@/data/mega-dex';
import { useSaveDexSettings } from '@/data/save-dex-settings';
import { useSaveProgress, useSetFormsProgress } from '@/data/saves';
import { pokemonInStorage, useOwnedPokemon, useStorages } from '@/data/storage';
import {
  caughtForms,
  type DexEntry,
  type DexFilter,
  type DexStatus,
  dexProgress,
  entryStatus,
  filterEntries,
  type FormProgress,
  modeStatus,
  nextQuickProgress,
  shinyEntries,
  storedProgress,
  toggleEntryStatus,
  withModeStatus,
} from '@/domain/dex';
import { type BoxFilter } from '@/domain/box-search';
import { type DexRecord } from '@/domain/home-registry';
import { countedInSaveDex } from '@/domain/save-dex';
import { matchesSearch } from '@/domain/search';
import { colors, spacing, useLayout } from '@/theme';

import { DexBulkActions } from './dex-bulk-actions';
import { useDexMode } from './dex-mode';
import { MegaStoneBadge } from './mega-stone-badge';
import { SpeciesCard } from './species-card';
import { SpeciesFormsSheet } from './species-forms-sheet';

const CARD_MIN_WIDTH = 104;
const CARD_MIN_WIDTH_DESKTOP = 128;
const dexFilters: DexFilter[] = ['all', 'caught', 'seen', 'missing', 'incompleteForms'];
const storedFilters: DexFilter[] = ['all', 'caught', 'missing', 'incompleteForms'];
const megaFilters: DexFilter[] = ['all', 'caught', 'missing'];
const NO_DEXES: number[] = [];

export type DexSource = { kind: 'dex'; pokedexIds: number[] } | { kind: 'mega' };

type DexViewProps = {
  saveId: string;
  source: DexSource;
  record: DexRecord;
  header?: ReactNode;
  onSearchBoxes?: (filter: Partial<BoxFilter>) => void;
};

export function DexView({ saveId, source, record, header, onSearchBoxes }: DexViewProps) {
  const { t } = useTranslation();
  const { desktop, contentWidth, padding } = useLayout();
  const list = useRef<FlatList<DexEntry>>(null);
  const backToTop = useBackToTop(list, !desktop);
  const reference = useReferenceData();
  const mega = source.kind === 'mega';
  const dex = useDexEntries(source.kind === 'dex' ? source.pokedexIds : NO_DEXES);
  const megaDex = useMegaDex(mega);
  const pokedexId = source.kind === 'dex' ? (source.pokedexIds[0] ?? null) : null;
  const progressQuery = useSaveProgress(saveId, source.kind, pokedexId);
  const setFormsProgress = useSetFormsProgress(saveId, source.kind, pokedexId);
  const [filter, setFilter] = useState<DexFilter>('all');
  const [query, setQuery] = useState('');
  const [openSpeciesId, setOpenSpeciesId] = useState<number | null>(null);
  const [mode] = useDexMode();
  const storagesQuery = useStorages();
  const pokemonQuery = useOwnedPokemon();
  const readOnly = record === 'stored';

  const saveDexSettings = useSaveDexSettings();
  const referenceGames = reference.data?.games;
  const boxed = useMemo(() => {
    const storage = storagesQuery.data?.find((candidate) => candidate.save?.id === saveId);
    if (mega || !storage?.save || !pokemonQuery.data || !saveDexSettings.data || !referenceGames)
      return undefined;
    const groupOf = (gameId: number) => referenceGames.find((game) => game.id === gameId)?.versionGroupId;
    const saveGroup = groupOf(storage.save.gameId);
    return storedProgress(
      countedInSaveDex(
        pokemonInStorage(storage, pokemonQuery.data),
        pokedexId,
        saveDexSettings.data,
        (gameId) => groupOf(gameId) === saveGroup,
      ),
    );
  }, [mega, storagesQuery.data, pokemonQuery.data, saveId, pokedexId, saveDexSettings.data, referenceGames]);
  const progress = readOnly ? boxed : progressQuery.data;
  const referenceForms = reference.data?.forms;
  const baseEntries = mega ? megaDex.data?.entries : dex.entries;
  const entries = useMemo(() => {
    if (!baseEntries || mode === 'normal') return baseEntries;
    if (!referenceForms) return undefined;
    return shinyEntries(baseEntries, (formId) => referenceForms.get(formId)?.shinyAvailable !== false);
  }, [baseEntries, mode, referenceForms]);
  const columns = Math.max(3, Math.floor(contentWidth / (desktop ? CARD_MIN_WIDTH_DESKTOP : CARD_MIN_WIDTH)));

  const speciesNames = reference.data?.species;
  const nameOf = useCallback(
    (entry: DexEntry) => {
      if (!mega) return speciesNames?.get(entry.speciesId)?.name ?? '';
      const form = referenceForms?.get(entry.formIds[0]);
      return form?.formName ?? form?.name ?? '';
    },
    [mega, speciesNames, referenceForms],
  );
  const visible = useMemo(() => {
    if (!entries || !progress) return [];
    return filterEntries(entries, progress, filter, mode).filter((entry) =>
      matchesSearch(query, nameOf(entry), mega ? [] : [entry.entryNumber, entry.speciesId]),
    );
  }, [entries, progress, filter, query, nameOf, mode, mega]);
  const summary = useMemo(
    () => (entries && progress ? dexProgress(entries, progress, mode) : null),
    [entries, progress, mode],
  );

  const change = useCallback(
    (formId: number, next: FormProgress | null) => setFormsProgress.mutate([{ formId, progress: next }]),
    [setFormsProgress],
  );

  const catchAll = useCallback(
    (formIds: number[]) =>
      setFormsProgress.mutate(
        formIds.flatMap((formId) => {
          const next = withModeStatus(progress?.get(formId), mode, 'caught');
          return next ? [{ formId, progress: next }] : [];
        }),
      ),
    [progress, setFormsProgress, mode],
  );

  const onPress = useCallback(
    (entry: DexEntry) => {
      if (entry.formIds.length > 1 || readOnly) {
        setOpenSpeciesId(entry.speciesId);
        return;
      }
      const formId = entry.formIds[0];
      change(formId, nextQuickProgress(progress?.get(formId), mode));
    },
    [change, progress, mode, readOnly],
  );

  const searchSpecies = useCallback(
    (speciesId: number) => {
      setOpenSpeciesId(null);
      onSearchBoxes?.({ speciesId });
    },
    [onSearchBoxes],
  );
  const searchForm = useCallback(
    (formId: number) => {
      setOpenSpeciesId(null);
      onSearchBoxes?.({
        speciesId: referenceForms?.get(formId)?.speciesId ?? null,
        formId,
        shiny: mode === 'shiny' ? true : null,
      });
    },
    [onSearchBoxes, referenceForms, mode],
  );

  const onLongPress = useCallback(
    (entry: DexEntry) => {
      if (!mega) setOpenSpeciesId(entry.speciesId);
    },
    [mega],
  );

  const onToggle = useCallback(
    (entry: DexEntry, status: DexStatus) => {
      if (!progress) return;
      const changes = toggleEntryStatus(entry, progress, status, mode);
      if (!changes) {
        setOpenSpeciesId(entry.speciesId);
        return;
      }
      for (const { formId, progress: next } of changes) change(formId, next);
    },
    [change, progress, mode],
  );

  const failed =
    dex.error ||
    megaDex.error ||
    reference.error ||
    progressQuery.error ||
    (readOnly && (storagesQuery.error || pokemonQuery.error));
  if (failed || !entries || !progress || !reference.data || !summary)
    return (
      <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, { padding }]}>
        {header}
        {failed ? <LoadError /> : <LoadingState />}
      </ScrollView>
    );

  const { forms } = reference.data;
  const stones = megaDex.data?.stones;
  const filters = mega ? megaFilters : readOnly ? storedFilters : dexFilters;
  const openEntry = entries.find((entry) => entry.speciesId === openSpeciesId) ?? null;
  const bulkActions = readOnly ? null : (
    <DexBulkActions
      entries={visible}
      progress={progress}
      mode={mode}
      stored={boxed}
      onApply={(changes) => setFormsProgress.mutate(changes)}
    />
  );

  const search = (
    <SearchField
      value={query}
      onChangeText={setQuery}
      placeholder={t('dex.search')}
      clearLabel={t('common.clear')}
      shortcut
      testID="dex-search"
    />
  );

  const top = (
    <View style={styles.top}>
      {header}
      <View style={[styles.summary, desktop && styles.summaryDesktop]}>
        <ProgressCard
          label={t('dex.progress.caught')}
          done={summary.caught.done}
          total={summary.caught.total}
          color={mode === 'shiny' ? colors.shiny : undefined}
          style={styles.summaryItem}
          testID="dex-progress-caught"
        />
        {mega ? null : (
          <ProgressCard
            label={t('dex.progress.forms')}
            done={summary.forms.done}
            total={summary.forms.total}
            color={colors.partial}
            style={styles.summaryItem}
            testID="dex-progress-forms"
          />
        )}
      </View>
      <View style={[styles.controls, desktop && styles.controlsDesktop]}>
        {desktop ? null : search}
        <View style={styles.filterRow}>
          <View style={desktop ? null : styles.menu}>
            <FilterMenu<Exclude<DexFilter, 'all'>>
              label={t('dex.filters.all')}
              allLabel={t('dex.filters.all')}
              value={filter === 'all' ? null : filter}
              options={filters.flatMap((value) =>
                value === 'all' ? [] : [{ value, label: t(`dex.filters.${value}`) }],
              )}
              onChange={(value) => setFilter(value ?? 'all')}
              testID="dex-filter"
            />
          </View>
          {bulkActions}
        </View>
        {desktop ? <View style={styles.search}>{search}</View> : null}
      </View>
      {progress.size === 0 && !readOnly ? (
        <Text style={styles.hint} testID="dex-empty-hint">
          {mega ? t('dex.mega.hint') : t(desktop ? 'dex.emptyHint.pointer' : 'dex.emptyHint.touch')}
        </Text>
      ) : null}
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
          const forms = caughtForms(item, progress, mode);
          const firstCaught = item.formIds.find(
            (formId) => modeStatus(progress.get(formId), mode) === 'caught',
          );
          const status = entryStatus(item, progress, mode);
          return (
            <View style={{ width: `${100 / columns}%` }}>
              <SpeciesCard
                entry={item}
                name={nameOf(item)}
                status={status}
                spriteFormId={firstCaught ?? item.formIds[0]}
                formsDone={forms.done}
                shiny={false}
                spriteShiny={mode === 'shiny'}
                corner={
                  mega ? (
                    <MegaStoneBadge slug={stones?.get(item.formIds[0])} caught={status === 'caught'} />
                  ) : undefined
                }
                onPress={onPress}
                onLongPress={onLongPress}
                onToggle={readOnly ? undefined : onToggle}
              />
            </View>
          );
        }}
      />
      {backToTop.button}
      <SpeciesFormsSheet
        entry={openEntry}
        speciesName={openEntry ? nameOf(openEntry) : ''}
        forms={forms}
        progress={progress}
        mode={mode}
        readOnly={readOnly}
        onChange={change}
        onCatchAll={catchAll}
        onClose={() => setOpenSpeciesId(null)}
        onSearchSpecies={readOnly && onSearchBoxes ? searchSpecies : undefined}
        onSearchForm={readOnly && onSearchBoxes ? searchForm : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hint: {
    color: colors.textMuted,
    fontSize: 14,
    marginBottom: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
  search: {
    width: 280,
    marginLeft: 'auto',
  },
  menu: {
    flexGrow: 1,
    flexBasis: 140,
  },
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
