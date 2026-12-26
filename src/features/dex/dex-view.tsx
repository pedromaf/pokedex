import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { ProgressBar } from '@/components/progress-bar';
import { SearchField } from '@/components/search-field';
import { useDexEntries } from '@/data/dex-entries';
import { useReferenceData } from '@/data/reference';
import { useSaveProgress, useSetFormProgress, useSetFormsProgress } from '@/data/saves';
import {
  caughtForms,
  type DexEntry,
  type DexFilter,
  type DexStatus,
  dexProgress,
  entryStatus,
  filterEntries,
  type FormProgress,
  hasShinyCaught,
  nextQuickProgress,
  toggleEntryStatus,
} from '@/domain/dex';
import { matchesSearch } from '@/domain/search';
import { colors, spacing, useLayout } from '@/theme';

import { SpeciesCard } from './species-card';
import { SpeciesFormsSheet } from './species-forms-sheet';

const CARD_MIN_WIDTH = 104;
const CARD_MIN_WIDTH_DESKTOP = 128;
const filters: DexFilter[] = ['all', 'missing', 'incompleteForms'];

type DexViewProps = {
  saveId: string;
  pokedexIds: number[];
};

export function DexView({ saveId, pokedexIds }: DexViewProps) {
  const { t } = useTranslation();
  const { desktop, contentWidth } = useLayout();
  const reference = useReferenceData();
  const dex = useDexEntries(pokedexIds);
  const progressQuery = useSaveProgress(saveId);
  const setFormProgress = useSetFormProgress(saveId);
  const setFormsProgress = useSetFormsProgress(saveId);
  const [filter, setFilter] = useState<DexFilter>('all');
  const [query, setQuery] = useState('');
  const [openSpeciesId, setOpenSpeciesId] = useState<number | null>(null);

  const progress = progressQuery.data;
  const entries = dex.entries;
  const columns = Math.max(3, Math.floor(contentWidth / (desktop ? CARD_MIN_WIDTH_DESKTOP : CARD_MIN_WIDTH)));

  const speciesNames = reference.data?.species;
  const visible = useMemo(() => {
    if (!entries || !progress) return [];
    return filterEntries(entries, progress, filter).filter((entry) =>
      matchesSearch(query, speciesNames?.get(entry.speciesId)?.name ?? '', [
        entry.entryNumber,
        entry.speciesId,
      ]),
    );
  }, [entries, progress, filter, query, speciesNames]);
  const summary = useMemo(
    () => (entries && progress ? dexProgress(entries, progress) : null),
    [entries, progress],
  );

  const change = useCallback(
    (formId: number, next: FormProgress | null) => setFormProgress.mutate({ formId, progress: next }),
    [setFormProgress],
  );

  const catchAll = useCallback(
    (formIds: number[]) =>
      setFormsProgress.mutate(
        formIds.map((formId) => ({
          formId,
          progress: { status: 'caught', shinyCaught: progress?.get(formId)?.shinyCaught ?? false },
        })),
      ),
    [progress, setFormsProgress],
  );

  const onPress = useCallback(
    (entry: DexEntry) => {
      if (entry.formIds.length > 1) {
        setOpenSpeciesId(entry.speciesId);
        return;
      }
      const formId = entry.formIds[0];
      change(formId, nextQuickProgress(progress?.get(formId)));
    },
    [change, progress],
  );

  const onLongPress = useCallback((entry: DexEntry) => setOpenSpeciesId(entry.speciesId), []);

  const onToggle = useCallback(
    (entry: DexEntry, status: DexStatus) => {
      if (!progress) return;
      const changes = toggleEntryStatus(entry, progress, status);
      if (!changes) {
        setOpenSpeciesId(entry.speciesId);
        return;
      }
      for (const { formId, progress: next } of changes) change(formId, next);
    },
    [change, progress],
  );

  if (dex.error || reference.error || progressQuery.error) return <LoadError />;
  if (!entries || !progress || !reference.data || !summary) return <LoadingState />;

  const { species, forms } = reference.data;
  const openEntry = entries.find((entry) => entry.speciesId === openSpeciesId) ?? null;

  return (
    <View style={styles.container}>
      <View style={[styles.summary, desktop && styles.summaryDesktop]}>
        <View style={desktop && styles.summaryItem}>
          <ProgressBar
            label={t('dex.progress.caught')}
            done={summary.caught.done}
            total={summary.caught.total}
          />
        </View>
        <View style={desktop && styles.summaryItem}>
          <ProgressBar
            label={t('dex.progress.forms')}
            done={summary.forms.done}
            total={summary.forms.total}
            color={colors.partial}
          />
        </View>
      </View>
      <View style={[styles.controls, desktop && styles.controlsDesktop]}>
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
          {t(desktop ? 'dex.emptyHint.pointer' : 'dex.emptyHint.touch')}
        </Text>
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
          const forms = caughtForms(item, progress);
          const firstCaught = item.formIds.find((formId) => progress.get(formId)?.status === 'caught');
          return (
            <View style={{ width: `${100 / columns}%` }}>
              <SpeciesCard
                entry={item}
                name={species.get(item.speciesId)?.name ?? ''}
                status={entryStatus(item, progress)}
                spriteFormId={firstCaught ?? item.formIds[0]}
                formsDone={forms.done}
                shiny={hasShinyCaught(item, progress)}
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
        speciesName={openEntry ? (species.get(openEntry.speciesId)?.name ?? '') : ''}
        forms={forms}
        progress={progress}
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
  controls: {
    gap: spacing.sm,
  },
  controlsDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
  search: {
    width: 280,
  },
  container: {
    flex: 1,
    gap: spacing.md,
  },
  summary: {
    gap: spacing.sm,
  },
  summaryDesktop: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  summaryItem: {
    flex: 1,
  },
  filters: {
    gap: spacing.sm,
  },
  grid: {
    paddingBottom: spacing.xxl,
  },
});
