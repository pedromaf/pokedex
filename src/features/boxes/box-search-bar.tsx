import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { SearchField } from '@/components/search-field';
import { useHover } from '@/components/use-hover';
import { useWebTitle } from '@/components/use-web-title';
import { type BoxFilter, countActiveFilters, EMPTY_FILTER } from '@/domain/box-search';
import { colors, radius, spacing, useLayout } from '@/theme';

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
          <ClearFiltersButton onPress={() => onChange({ ...EMPTY_FILTER, text: filter.text })} />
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

function ClearFiltersButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const label = t('boxes.search.clearFilters');
  const ref = useWebTitle(label);
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID="box-search-clear-filters"
      {...hoverProps}
      style={({ pressed }) => [styles.clear, hovered && styles.clearHovered, pressed && styles.clearPressed]}>
      <MaterialCommunityIcons name="filter-remove-outline" size={18} color={colors.text} />
    </Pressable>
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
  clear: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.surface,
  },
  clearHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  clearPressed: {
    opacity: 0.7,
  },
});
