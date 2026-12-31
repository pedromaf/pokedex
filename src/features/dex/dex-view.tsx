import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { ProgressCard } from '@/components/progress-card';
import { SearchField } from '@/components/search-field';
import { SegmentedControl } from '@/components/segmented-control';
import { ShinyIcon } from '@/components/shiny-icon';
import { useDexEntries } from '@/data/dex-entries';
import { useReferenceData } from '@/data/reference';
import { useMegaDex } from '@/data/mega-dex';
import { useSaveProgress, useSetFormsProgress } from '@/data/saves';
import {
  caughtForms,
  type DexEntry,
  type DexFilter,
  type DexMode,
  type DexStatus,
  dexProgress,
  entryStatus,
  filterEntries,
  type FormProgress,
  modeStatus,
  nextQuickProgress,
  shinyEntries,
  toggleEntryStatus,
  withModeStatus,
} from '@/domain/dex';
import { matchesSearch } from '@/domain/search';
import { colors, spacing, useLayout } from '@/theme';

import { DexBulkActions } from './dex-bulk-actions';
import { MegaStoneBadge } from './mega-stone-badge';
import { SpeciesCard } from './species-card';
import { SpeciesFormsSheet } from './species-forms-sheet';

const CARD_MIN_WIDTH = 104;
const CARD_MIN_WIDTH_DESKTOP = 128;
const dexFilters: DexFilter[] = ['all', 'missing', 'incompleteForms'];
const megaFilters: DexFilter[] = ['all', 'missing'];
const NO_DEXES: number[] = [];

export type DexSource = { kind: 'dex'; pokedexIds: number[] } | { kind: 'mega' };

type DexViewProps = {
  saveId: string;
  source: DexSource;
  header?: ReactNode;
};

export function DexView({ saveId, source, header }: DexViewProps) {
  const { t } = useTranslation();
  const { desktop, contentWidth, padding } = useLayout();
  const reference = useReferenceData();
  const mega = source.kind === 'mega';
  const dex = useDexEntries(source.kind === 'dex' ? source.pokedexIds : NO_DEXES);
  const megaDex = useMegaDex(mega);
  const progressQuery = useSaveProgress(saveId, source.kind);
  const setFormsProgress = useSetFormsProgress(saveId, source.kind);
  const [filter, setFilter] = useState<DexFilter>('all');
  const [query, setQuery] = useState('');
  const [openSpeciesId, setOpenSpeciesId] = useState<number | null>(null);
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: DexMode = params.mode === 'shiny' ? 'shiny' : 'normal';
  const setMode = useCallback((next: DexMode) => router.setParams({ mode: next }), []);

  const progress = progressQuery.data;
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
      if (entry.formIds.length > 1) {
        setOpenSpeciesId(entry.speciesId);
        return;
      }
      const formId = entry.formIds[0];
      change(formId, nextQuickProgress(progress?.get(formId), mode));
    },
    [change, progress, mode],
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

  const failed = dex.error || megaDex.error || reference.error || progressQuery.error;
  if (failed || !entries || !progress || !reference.data || !summary)
    return (
      <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, { padding }]}>
        {header}
        {failed ? <LoadError /> : <LoadingState />}
      </ScrollView>
    );

  const { forms } = reference.data;
  const stones = megaDex.data?.stones;
  const filters = mega ? megaFilters : dexFilters;
  const openEntry = entries.find((entry) => entry.speciesId === openSpeciesId) ?? null;
  const bulkActions = (
    <DexBulkActions
      entries={visible}
      progress={progress}
      mode={mode}
      onApply={(changes) => setFormsProgress.mutate(changes)}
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
        <View style={desktop ? styles.mode : styles.modeRow}>
          <View style={!desktop && styles.modeControl}>
            <SegmentedControl<DexMode>
              options={[
                { value: 'normal', label: t('livingDex.modes.normal'), testID: 'dex-mode-normal' },
                {
                  value: 'shiny',
                  label: t('livingDex.modes.shiny'),
                  icon: <ShinyIcon />,
                  testID: 'dex-mode-shiny',
                },
              ]}
              value={mode}
              onChange={setMode}
            />
          </View>
          {desktop ? null : bulkActions}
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
                label={t(`dex.filters.${value}`)}
                selected={filter === value}
                onPress={() => setFilter(value)}
                testID={`dex-filter-${value}`}
              />
            ))}
          </ScrollView>
          {desktop ? bulkActions : null}
        </View>
        <View style={desktop ? styles.search : null}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={t('dex.search')}
            clearLabel={t('common.clear')}
            shortcut
            testID="dex-search"
          />
        </View>
      </View>
      {progress.size === 0 ? (
        <Text style={styles.hint} testID="dex-empty-hint">
          {mega ? t('dex.mega.hint') : t(desktop ? 'dex.emptyHint.pointer' : 'dex.emptyHint.touch')}
        </Text>
      ) : null}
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
                onToggle={onToggle}
              />
            </View>
          );
        }}
      />
      <SpeciesFormsSheet
        entry={openEntry}
        speciesName={openEntry ? nameOf(openEntry) : ''}
        forms={forms}
        progress={progress}
        mode={mode}
        onChange={change}
        onCatchAll={catchAll}
        onClose={() => setOpenSpeciesId(null)}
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
  chipRow: {
    flexGrow: 0,
    flexShrink: 1,
  },
  chipRowDesktop: {
    flexShrink: 0,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  modeControl: {
    flex: 1,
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
  filters: {
    gap: spacing.sm,
  },
});
