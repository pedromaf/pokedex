import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { SelectField } from '@/components/select-field';
import { type PokedataCommon, type PokedataPokemon } from '@/domain/pokedata';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';

import { Card, DetailSection, NoData, Tag } from './detail-layout';
import { type EncounterRow, groupByLocation, groupEncounters } from './encounters';
import { isJapaneseGroup, versionGroupRank } from './version-groups';

const COLLAPSED_LOCATIONS = 6;

function groupRank(common: PokedataCommon, versionId: number): number {
  return versionGroupRank(common.versions[versionId]?.versionGroupId ?? 0);
}

function versionLabel(common: PokedataCommon, versionId: number, t: TFunction): string {
  const version = common.versions[versionId];
  if (!version) return String(versionId);
  return isJapaneseGroup(version.versionGroupId)
    ? t('pokedex.locations.japanese', { name: version.name })
    : version.name;
}

export function LocationsSection({ pokemon, common }: { pokemon: PokedataPokemon; common: PokedataCommon }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const versions = Object.keys(pokemon.encounters)
    .map(Number)
    .filter((id) => (pokemon.encounters[id]?.length ?? 0) > 0)
    .sort((a, b) => groupRank(common, b) - groupRank(common, a) || a - b);
  const [selected, setSelected] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const version = selected !== null && versions.includes(selected) ? selected : (versions[0] ?? null);
  const locations =
    version === null ? [] : groupByLocation(groupEncounters(pokemon.encounters[version] ?? []));
  const shown = expanded ? locations : locations.slice(0, COLLAPSED_LOCATIONS);
  const levels = (row: EncounterRow) =>
    row.minLevel === row.maxLevel
      ? t('pokedex.locations.level', { level: row.minLevel })
      : t('pokedex.locations.levels', { min: row.minLevel, max: row.maxLevel });

  return (
    <DetailSection title={t('pokedex.nav.locations')} aside={t('pokedex.locations.hint')}>
      <Card testID="pokedex-panel-locations">
        {versions.length === 0 ? <NoData /> : null}
        {version !== null ? (
          <>
            <View style={[styles.controls, desktop && styles.controlsDesktop]}>
              <View style={[styles.gameSelect, desktop && styles.gameSelectDesktop]}>
                <SelectField
                  label={t('pokedex.game')}
                  value={version}
                  placeholder={t('pokedex.game')}
                  options={versions.map((id) => ({ value: id, label: versionLabel(common, id, t) }))}
                  onChange={(value) => {
                    setSelected(value);
                    setExpanded(false);
                  }}
                  clearable={false}
                  testID="pokedex-locations-game"
                />
              </View>
              <Text style={styles.count}>
                {t('pokedex.locations.count', {
                  count: locations.length,
                  game: versionLabel(common, version, t),
                })}
              </Text>
            </View>
            <View style={[styles.grid, desktop && styles.gridDesktop]}>
              {shown.map((location) => (
                <View key={location.location} style={[styles.location, desktop && styles.locationDesktop]}>
                  <View style={styles.locationHeader}>
                    <MaterialCommunityIcons name="map-marker-outline" size={18} color={colors.accent} />
                    <Text style={styles.locationName}>{location.location}</Text>
                  </View>
                  {location.rows.map((row, index) => (
                    <View
                      key={[row.method, row.minLevel, row.maxLevel, row.chance].join('|')}
                      style={[styles.encounter, index > 0 && styles.encounterDivider]}>
                      <View style={styles.encounterMain}>
                        <View style={styles.encounterText}>
                          <Text style={styles.method}>{row.method}</Text>
                          <Text style={styles.levels}>{levels(row)}</Text>
                        </View>
                        {row.chance > 0 && row.chance < 100 ? (
                          <View style={styles.chance}>
                            <View style={styles.chanceTrack}>
                              <View style={[styles.chanceFill, { width: `${Math.max(row.chance, 4)}%` }]} />
                            </View>
                            <Text style={styles.chanceLabel}>{`${row.chance}%`}</Text>
                          </View>
                        ) : null}
                      </View>
                      {row.conditions.length > 0 ? (
                        <View style={styles.conditions}>
                          {row.conditions.map((condition) => (
                            <Tag key={condition} label={condition} />
                          ))}
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              ))}
            </View>
            {!expanded && locations.length > COLLAPSED_LOCATIONS ? (
              <View style={styles.more}>
                <Button
                  label={t('pokedex.showAll', { count: locations.length })}
                  variant="secondary"
                  onPress={() => setExpanded(true)}
                  testID="pokedex-locations-more"
                />
              </View>
            ) : null}
          </>
        ) : null}
      </Card>
    </DetailSection>
  );
}

const styles = StyleSheet.create({
  controls: {
    gap: spacing.md,
  },
  controlsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  gameSelect: {
    alignSelf: 'stretch',
  },
  gameSelectDesktop: {
    width: 260,
  },
  count: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    paddingBottom: spacing.sm,
  },
  grid: {
    gap: spacing.md,
  },
  gridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
  },
  location: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255, 255, 255, 0.025)',
  },
  locationDesktop: {
    flexBasis: '48%',
    flexGrow: 1,
    maxWidth: '50%',
  },
  locationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  locationName: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 16,
  },
  encounter: {
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  encounterDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  encounterMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  encounterText: {
    flex: 1,
    gap: 1,
  },
  method: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  levels: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  chance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  chanceTrack: {
    width: 64,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    overflow: 'hidden',
  },
  chanceFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  chanceLabel: {
    width: 40,
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 14,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  conditions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  more: {
    alignItems: 'flex-start',
  },
});
