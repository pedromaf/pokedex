import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SearchField } from '@/components/search-field';
import { SelectField } from '@/components/select-field';
import { MoveCategoryIcon } from '@/components/special-marks';
import { useHover } from '@/components/use-hover';
import { type PokedataCommon, type PokedataPokemon } from '@/domain/pokedata';
import { normalizeSearch } from '@/domain/search';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';

import { Card, DetailSection, NoData } from './detail-layout';
import { hasMoves, type MoveRow, type MoveSections, moveSections } from './moves';
import { TypeBadge } from './type-badge';
import { isJapaneseGroup, versionGroupNames, versionGroupRank } from './version-groups';

type SectionKey = keyof MoveSections;
type FirstColumn = 'level' | 'machine' | 'none';

const SECTION_ORDER: SectionKey[] = ['levelUp', 'machine', 'egg', 'tutor', 'reminder', 'train'];
const FIRST_COLUMN: Record<SectionKey, FirstColumn> = {
  levelUp: 'level',
  machine: 'machine',
  egg: 'none',
  tutor: 'none',
  reminder: 'none',
  train: 'none',
};

export function MovesSection({ pokemon, common }: { pokemon: PokedataPokemon; common: PokedataCommon }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const names = versionGroupNames(common);
  const groups = Object.keys(pokemon.moves)
    .map(Number)
    .filter((id) => hasMoves(moveSections(pokemon.moves[id] ?? [], common, id)))
    .sort((a, b) => versionGroupRank(b) - versionGroupRank(a));
  const [selectedGroup, setSelectedGroup] = useState<number | null>(null);
  const [selectedSection, setSelectedSection] = useState<SectionKey>('levelUp');
  const [query, setQuery] = useState('');
  const group =
    selectedGroup !== null && groups.includes(selectedGroup) ? selectedGroup : (groups[0] ?? null);
  const sections = group === null ? null : moveSections(pokemon.moves[group] ?? [], common, group);
  const available = sections ? SECTION_ORDER.filter((key) => sections[key].length > 0) : [];
  const section = available.includes(selectedSection) ? selectedSection : (available[0] ?? null);
  const label = (id: number) => {
    const name = names.get(id) ?? String(id);
    return isJapaneseGroup(id) ? t('pokedex.locations.japanese', { name }) : name;
  };
  const typeName = (typeId: number) => {
    const type = common.types[typeId];
    return type ? t(`types.${type.slug}`, { defaultValue: type.name }) : '';
  };
  const rows =
    sections && section
      ? sections[section].filter((row) =>
          [row.name, typeName(row.typeId), t(`pokedex.moves.categories.${row.damageClass}`)].some((text) =>
            normalizeSearch(text).includes(normalizeSearch(query)),
          ),
        )
      : [];

  return (
    <DetailSection title={t('pokedex.nav.moves')} aside={t('pokedex.moves.hint')}>
      <Card testID="pokedex-panel-moves">
        {groups.length === 0 ? <NoData /> : null}
        {groups.length > 0 && sections ? (
          <>
            <View style={[styles.controls, desktop && styles.controlsDesktop]}>
              <View style={[styles.gameSelect, desktop && styles.gameSelectDesktop]}>
                <SelectField
                  label={t('pokedex.game')}
                  value={group}
                  placeholder={t('pokedex.game')}
                  options={groups.map((id) => ({ value: id, label: label(id) }))}
                  onChange={(value) => setSelectedGroup(value)}
                  clearable={false}
                  testID="pokedex-moves-game"
                />
              </View>
              <View style={[styles.search, desktop && styles.searchDesktop]}>
                <SearchField
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('pokedex.moves.search')}
                  clearLabel={t('common.clear')}
                  testID="pokedex-moves-search"
                />
              </View>
            </View>
            <View style={styles.tabs}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tabsRow}>
                {available.map((key) => (
                  <Tab
                    key={key}
                    label={t(`pokedex.moves.tabs.${key}`)}
                    count={sections[key].length}
                    active={key === section}
                    onPress={() => setSelectedSection(key)}
                    testID={`pokedex-moves-tab-${key}`}
                  />
                ))}
              </ScrollView>
            </View>
            {section ? <MoveTable rows={rows} first={FIRST_COLUMN[section]} common={common} /> : null}
            {section && rows.length === 0 ? (
              <Text style={styles.empty}>{t('pokedex.moves.noResults')}</Text>
            ) : null}
          </>
        ) : null}
      </Card>
    </DetailSection>
  );
}

function Tab({
  label,
  count,
  active,
  onPress,
  testID,
}: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
  testID: string;
}) {
  const { hovered, hoverProps } = useHover();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      {...hoverProps}
      style={[styles.tab, active && styles.tabActive]}
      testID={testID}>
      <Text style={[styles.tabLabel, (active || hovered) && styles.tabLabelActive]}>{label}</Text>
      <View style={[styles.tabCount, active && styles.tabCountActive]}>
        <Text style={[styles.tabCountLabel, active && styles.tabCountLabelActive]}>{count}</Text>
      </View>
    </Pressable>
  );
}

function MoveTable({ rows, first, common }: { rows: MoveRow[]; first: FirstColumn; common: PokedataCommon }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const firstLabel = (row: MoveRow) => {
    if (first === 'level') return row.level === 0 ? t('pokedex.moves.evolve') : String(row.level ?? '—');
    if (first === 'machine') {
      const match = /^([A-Z]+)(\d+)$/.exec(row.machine ?? '');
      return match
        ? `${t(`pokedex.moves.prefixes.${match[1]}`, { defaultValue: match[1] })}${match[2]}`
        : (row.machine ?? '—');
    }
    return '';
  };
  const dash = (value: number | null, suffix = '') => (value === null ? '—' : `${value}${suffix}`);

  return (
    <View>
      {desktop ? (
        <View style={[styles.row, styles.headerRow]}>
          {first !== 'none' ? (
            <Text style={[styles.header, styles.first]}>
              {t(first === 'level' ? 'pokedex.moves.columns.level' : 'pokedex.moves.columns.machine')}
            </Text>
          ) : null}
          <Text style={[styles.header, styles.name]}>{t('pokedex.moves.columns.move')}</Text>
          <Text style={[styles.header, styles.type]}>{t('pokedex.moves.columns.type')}</Text>
          <Text style={[styles.header, styles.category, styles.centered]}>
            {t('pokedex.moves.columns.category')}
          </Text>
          <Text style={[styles.header, styles.number, styles.centered]}>
            {t('pokedex.moves.columns.power')}
          </Text>
          <Text style={[styles.header, styles.number, styles.centered]}>
            {t('pokedex.moves.columns.accuracy')}
          </Text>
          <Text style={[styles.header, styles.pp, styles.centered]}>{t('pokedex.moves.columns.pp')}</Text>
        </View>
      ) : null}
      {rows.map((row) => {
        const typeSlug = common.types[row.typeId]?.slug ?? '';
        const category = (
          <MoveCategoryIcon
            category={row.damageClass}
            label={t(`pokedex.moves.categories.${row.damageClass}`)}
          />
        );
        return desktop ? (
          <View key={`${row.moveId}-${row.level ?? ''}`} style={styles.row}>
            {first !== 'none' ? (
              <Text style={[styles.cell, styles.first, styles.muted]}>{firstLabel(row)}</Text>
            ) : null}
            <Text style={[styles.cell, styles.name, styles.moveName]} numberOfLines={1}>
              {row.name}
            </Text>
            <View style={styles.type}>
              <TypeBadge slug={typeSlug} compact />
            </View>
            <View style={styles.category}>{category}</View>
            <Text style={[styles.cell, styles.number, styles.centered]}>{dash(row.power)}</Text>
            <Text style={[styles.cell, styles.number, styles.centered]}>{dash(row.accuracy, '%')}</Text>
            <Text style={[styles.cell, styles.pp, styles.centered]}>{dash(row.pp)}</Text>
          </View>
        ) : (
          <View key={`${row.moveId}-${row.level ?? ''}`} style={styles.row}>
            {first !== 'none' ? (
              <Text style={[styles.cell, styles.firstCompact, styles.muted]}>{firstLabel(row)}</Text>
            ) : null}
            <View style={styles.compact}>
              <Text style={[styles.cell, styles.moveName]}>{row.name}</Text>
              <View style={styles.compactDetails}>
                <TypeBadge slug={typeSlug} compact />
                {category}
                <Text style={styles.compactNumbers}>
                  {[
                    `${t('pokedex.moves.columns.power')} ${dash(row.power)}`,
                    `${t('pokedex.moves.columns.accuracy')} ${dash(row.accuracy, '%')}`,
                    `${t('pokedex.moves.columns.pp')} ${dash(row.pp)}`,
                  ].join(' · ')}
                </Text>
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: {
    gap: spacing.md,
  },
  controlsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
  },
  gameSelect: {
    alignSelf: 'stretch',
  },
  gameSelectDesktop: {
    width: 260,
  },
  tabs: {
    marginTop: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabsRow: {
    gap: spacing.xs,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabActive: {
    borderBottomColor: colors.accent,
  },
  tabLabel: {
    color: colors.textMuted,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  tabLabelActive: {
    color: colors.text,
  },
  tabCount: {
    minWidth: 24,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.pill,
    alignItems: 'center',
    backgroundColor: colors.hover,
  },
  tabCountActive: {
    backgroundColor: colors.accentTint,
  },
  tabCountLabel: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  tabCountLabelActive: {
    color: colors.accent,
  },
  search: {
    alignSelf: 'stretch',
  },
  searchDesktop: {
    marginLeft: 'auto',
    width: 300,
  },
  empty: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    paddingVertical: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerRow: {
    paddingVertical: spacing.sm,
  },
  header: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: fonts.semibold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  cell: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  muted: {
    color: colors.textMuted,
  },
  first: {
    flex: 0.7,
    minWidth: 48,
  },
  firstCompact: {
    width: 44,
  },
  name: {
    flex: 3,
    minWidth: 140,
  },
  moveName: {
    fontFamily: fonts.semibold,
  },
  type: {
    flex: 1.4,
    minWidth: 88,
    alignItems: 'flex-start',
  },
  category: {
    flex: 1,
    minWidth: 56,
    alignItems: 'center',
  },
  centered: {
    textAlign: 'center',
  },
  number: {
    flex: 1,
    minWidth: 48,
  },
  pp: {
    flex: 0.8,
    minWidth: 40,
  },
  compact: {
    flex: 1,
    gap: 4,
  },
  compactDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  compactNumbers: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
