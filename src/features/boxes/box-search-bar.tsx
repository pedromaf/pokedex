import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { SearchField } from '@/components/search-field';
import { type BoxFilter, countActiveFilters, EMPTY_FILTER } from '@/domain/box-search';
import { spacing, useLayout } from '@/theme';

type BoxSearchBarProps = {
  filter: BoxFilter;
  storageLabel: string;
  searching: boolean;
  resultCount: number;
  onChange: (filter: BoxFilter) => void;
  onOpenFilters: () => void;
  onOpenResults: () => void;
};

export function BoxSearchBar({
  filter,
  storageLabel,
  searching,
  resultCount,
  onChange,
  onOpenFilters,
  onOpenResults,
}: BoxSearchBarProps) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const active = countActiveFilters(filter);

  return (
    <View style={[styles.bar, !desktop && styles.barCompact]} testID="box-search">
      <View style={styles.field}>
        <SearchField
          value={filter.text}
          onChangeText={(text) => onChange({ ...filter, text })}
          placeholder={t(desktop ? 'boxes.search.placeholder' : 'boxes.search.placeholderShort', {
            storage: storageLabel,
          })}
          clearLabel={t('boxes.search.clear')}
          testID="box-search-input"
        />
      </View>
      <View style={styles.buttons}>
        <Button
          label={active > 0 ? t('boxes.search.filtersCount', { count: active }) : t('boxes.search.filters')}
          variant="secondary"
          onPress={onOpenFilters}
          testID="box-search-filters"
        />
        {active > 0 ? (
          <Button
            label={t('boxes.search.clearFilters')}
            variant="secondary"
            onPress={() => onChange({ ...EMPTY_FILTER, text: filter.text })}
            testID="box-search-clear-filters"
          />
        ) : null}
        {searching ? (
          <Button
            label={t(desktop ? 'boxes.search.results' : 'boxes.search.resultsShort', { count: resultCount })}
            onPress={onOpenResults}
            testID="box-search-results"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  barCompact: {
    flexWrap: 'wrap',
  },
  field: {
    flexGrow: 1,
    flexBasis: 260,
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
