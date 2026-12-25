import { type TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { type PokedataCommon, type PokedataPokemon } from '@/domain/pokedata';
import { colors, spacing, useLayout } from '@/theme';

import { NoData, Panel } from './detail-panels';
import { type EncounterRow, groupEncounters } from './encounters';

const JAPANESE_GROUPS: Record<number, number> = { 28: 0.8, 29: 0.9 };
const COLLAPSED_ROWS = 12;

function groupRank(common: PokedataCommon, versionId: number): number {
  const group = common.versions[versionId]?.versionGroupId ?? 0;
  return JAPANESE_GROUPS[group] ?? group;
}

function versionLabel(common: PokedataCommon, versionId: number, t: TFunction): string {
  const version = common.versions[versionId];
  if (!version) return String(versionId);
  return version.versionGroupId in JAPANESE_GROUPS
    ? t('pokedex.locations.japanese', { name: version.name })
    : version.name;
}

export function LocationsPanel({ pokemon, common }: { pokemon: PokedataPokemon; common: PokedataCommon }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const versions = Object.keys(pokemon.encounters)
    .map(Number)
    .filter((id) => (pokemon.encounters[id]?.length ?? 0) > 0)
    .sort((a, b) => groupRank(common, b) - groupRank(common, a) || a - b);
  const [selected, setSelected] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const version = selected !== null && versions.includes(selected) ? selected : (versions[0] ?? null);
  const rows = version === null ? [] : groupEncounters(pokemon.encounters[version] ?? []);
  const levels = (row: EncounterRow) =>
    row.minLevel === row.maxLevel
      ? t('pokedex.locations.level', { level: row.minLevel })
      : t('pokedex.locations.levels', { min: row.minLevel, max: row.maxLevel });

  return (
    <Panel title={t('pokedex.sections.locations')} testID="pokedex-panel-locations">
      <Text style={styles.hint}>{t('pokedex.locations.hint')}</Text>
      {versions.length === 0 ? <NoData /> : null}
      {versions.length > 0 ? (
        <ScrollView
          horizontal={!desktop}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.versions, desktop && styles.versionsWrap]}>
          {versions.map((id) => (
            <Chip
              key={id}
              label={versionLabel(common, id, t)}
              selected={id === version}
              onPress={() => {
                setSelected(id);
                setExpanded(false);
              }}
              testID={`pokedex-location-version-${id}`}
            />
          ))}
        </ScrollView>
      ) : null}
      {(expanded ? rows : rows.slice(0, COLLAPSED_ROWS)).map((row) => (
        <View
          key={[row.location, row.method, row.minLevel, row.maxLevel, row.chance].join('|')}
          style={styles.row}>
          <Text style={styles.location}>{row.location}</Text>
          <Text style={styles.details}>
            {[
              row.method,
              levels(row),
              row.chance > 0 && row.chance < 100
                ? t('pokedex.locations.chance', { chance: row.chance })
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {row.conditions.length > 0 ? (
            <Text style={styles.conditions}>{row.conditions.join(' · ')}</Text>
          ) : null}
        </View>
      ))}
      {!expanded && rows.length > COLLAPSED_ROWS ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setExpanded(true)}
          style={styles.more}
          testID="pokedex-locations-more">
          <Text style={styles.moreLabel}>{t('pokedex.locations.showAll', { count: rows.length })}</Text>
        </Pressable>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  hint: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  versions: {
    gap: spacing.xs,
  },
  versionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  row: {
    gap: 2,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  location: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  details: {
    color: colors.text,
    fontSize: 13,
  },
  conditions: {
    color: colors.textMuted,
    fontSize: 12,
  },
  more: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
  },
  moreLabel: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },
});
