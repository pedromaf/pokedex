import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { type DamageClass, type PokedataCommon, type PokedataPokemon } from '@/domain/pokedata';
import { colors, radius, spacing, useLayout } from '@/theme';

import { NoData, Panel } from './detail-panels';
import { hasMoves, type MoveRow, moveSections } from './moves';
import { TypeBadge } from './type-badge';
import { isJapaneseGroup, versionGroupNames, versionGroupRank } from './version-groups';

const CATEGORY_COLORS: Record<DamageClass, string> = {
  physical: '#C2410C',
  special: '#1D4ED8',
  status: '#52525B',
};

type FirstColumn = 'level' | 'machine' | 'none';

export function MovesPanel({ pokemon, common }: { pokemon: PokedataPokemon; common: PokedataCommon }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const names = versionGroupNames(common);
  const groups = Object.keys(pokemon.moves)
    .map(Number)
    .filter((id) => hasMoves(moveSections(pokemon.moves[id] ?? [], common, id)))
    .sort((a, b) => versionGroupRank(b) - versionGroupRank(a));
  const [selected, setSelected] = useState<number | null>(null);
  const group = selected !== null && groups.includes(selected) ? selected : (groups[0] ?? null);
  const sections = group === null ? null : moveSections(pokemon.moves[group] ?? [], common, group);
  const label = (id: number) => {
    const name = names.get(id) ?? String(id);
    return isJapaneseGroup(id) ? t('pokedex.locations.japanese', { name }) : name;
  };

  const levelUp = sections?.levelUp.length ? (
    <MoveTable title={t('pokedex.moves.levelUp')} rows={sections.levelUp} first="level" common={common} />
  ) : null;
  const machine = sections?.machine.length ? (
    <MoveTable title={t('pokedex.moves.machine')} rows={sections.machine} first="machine" common={common} />
  ) : null;
  const egg = sections?.egg.length ? (
    <MoveTable title={t('pokedex.moves.egg')} rows={sections.egg} first="none" common={common} />
  ) : null;
  const tutor = sections?.tutor.length ? (
    <MoveTable title={t('pokedex.moves.tutor')} rows={sections.tutor} first="none" common={common} />
  ) : null;
  const reminder = sections?.reminder.length ? (
    <MoveTable title={t('pokedex.moves.reminder')} rows={sections.reminder} first="none" common={common} />
  ) : null;
  const train = sections?.train.length ? (
    <MoveTable title={t('pokedex.moves.train')} rows={sections.train} first="none" common={common} />
  ) : null;

  return (
    <Panel title={t('pokedex.sections.moves')} testID="pokedex-panel-moves">
      <Text style={styles.hint}>{t('pokedex.moves.hint')}</Text>
      {groups.length === 0 ? <NoData /> : null}
      {groups.length > 0 ? (
        <ScrollView
          horizontal={!desktop}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.groups, desktop && styles.groupsWrap]}>
          {groups.map((id) => (
            <Chip
              key={id}
              label={label(id)}
              selected={id === group}
              onPress={() => setSelected(id)}
              testID={`pokedex-moves-group-${id}`}
            />
          ))}
        </ScrollView>
      ) : null}
      {sections ? (
        desktop ? (
          <View style={styles.columns}>
            <View style={styles.column}>
              {levelUp}
              {egg}
              {tutor}
              {reminder}
            </View>
            <View style={styles.column}>
              {machine}
              {train}
            </View>
          </View>
        ) : (
          <View style={styles.stack}>
            {levelUp}
            {machine}
            {egg}
            {tutor}
            {reminder}
            {train}
          </View>
        )
      ) : null}
    </Panel>
  );
}

function MoveTable({
  title,
  rows,
  first,
  common,
}: {
  title: string;
  rows: MoveRow[];
  first: FirstColumn;
  common: PokedataCommon;
}) {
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
    <View style={styles.table}>
      <Text style={styles.tableTitle}>{title}</Text>
      {desktop ? (
        <View style={[styles.row, styles.headerRow]}>
          {first !== 'none' ? (
            <Text style={[styles.header, styles.first]}>
              {t(first === 'level' ? 'pokedex.moves.columns.level' : 'pokedex.moves.columns.machine')}
            </Text>
          ) : null}
          <Text style={[styles.header, styles.name]}>{t('pokedex.moves.columns.move')}</Text>
          <Text style={[styles.header, styles.type]}>{t('pokedex.moves.columns.type')}</Text>
          <Text style={[styles.header, styles.category]}>{t('pokedex.moves.columns.category')}</Text>
          <Text style={[styles.header, styles.number]}>{t('pokedex.moves.columns.power')}</Text>
          <Text style={[styles.header, styles.number]}>{t('pokedex.moves.columns.accuracy')}</Text>
          <Text style={[styles.header, styles.pp]}>{t('pokedex.moves.columns.pp')}</Text>
        </View>
      ) : null}
      {rows.map((row) => {
        const typeSlug = common.types[row.typeId]?.slug ?? '';
        const category = (
          <View style={[styles.categoryBadge, { backgroundColor: CATEGORY_COLORS[row.damageClass] }]}>
            <Text style={styles.categoryLabel}>{t(`pokedex.moves.categories.${row.damageClass}`)}</Text>
          </View>
        );
        return desktop ? (
          <View key={`${row.moveId}-${row.level ?? ''}`} style={styles.row}>
            {first !== 'none' ? <Text style={[styles.cell, styles.first]}>{firstLabel(row)}</Text> : null}
            <Text style={[styles.cell, styles.name, styles.moveName]} numberOfLines={1}>
              {row.name}
            </Text>
            <View style={styles.type}>
              <TypeBadge slug={typeSlug} compact />
            </View>
            <View style={styles.category}>{category}</View>
            <Text style={[styles.cell, styles.number]}>{dash(row.power)}</Text>
            <Text style={[styles.cell, styles.number]}>{dash(row.accuracy)}</Text>
            <Text style={[styles.cell, styles.pp]}>{dash(row.pp)}</Text>
          </View>
        ) : (
          <View key={`${row.moveId}-${row.level ?? ''}`} style={styles.row}>
            {first !== 'none' ? <Text style={[styles.cell, styles.first]}>{firstLabel(row)}</Text> : null}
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
  hint: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  groups: {
    gap: spacing.xs,
  },
  groupsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  columns: {
    flexDirection: 'row',
    gap: spacing.xl,
    alignItems: 'flex-start',
  },
  column: {
    flex: 1,
    gap: spacing.lg,
  },
  stack: {
    gap: spacing.lg,
  },
  table: {
    gap: 2,
  },
  tableTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerRow: {
    paddingVertical: 3,
  },
  header: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  cell: {
    color: colors.text,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  first: {
    width: 44,
  },
  name: {
    flex: 1,
  },
  moveName: {
    fontWeight: '600',
  },
  type: {
    width: 76,
  },
  category: {
    width: 72,
  },
  number: {
    width: 40,
    textAlign: 'right',
  },
  pp: {
    width: 28,
    textAlign: 'right',
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.sm,
  },
  categoryLabel: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  compact: {
    flex: 1,
    gap: 3,
  },
  compactDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  compactNumbers: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
