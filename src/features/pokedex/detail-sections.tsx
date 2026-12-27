import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { type ReferenceData } from '@/data/reference';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { type PokedataCommon, type PokedataPokemon, type PokedataSpecies } from '@/domain/pokedata';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';

import { type DefenseEntry, defenseGroups, eggSteps, entryGenerations, statRange } from './detail-data';
import { Card, CardRow, DetailSection, InfoLine, NoData, Tag } from './detail-layout';
import { TypeBadge } from './type-badge';

const STAT_KEYS = ['hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed'] as const;
const STAT_MAX = 255;
const REGIONAL_COLLAPSED = 8;
const ENTRY_GENERATIONS_COLLAPSED = 2;
const NATIONAL_DEX = /^national$/i;
const MALE_COLOR = '#3B9CFF';
const FEMALE_COLOR = '#FF4F8B';

function useNumber() {
  const { i18n } = useTranslation();
  return (value: number, digits = 1) =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: digits }).format(value);
}

export function statTotal(pokemon: PokedataPokemon): number {
  return pokemon.stats.reduce((sum, value) => sum + value, 0);
}

function regionalNumbers(species: PokedataSpecies, reference: ReferenceData) {
  const groupOrder = new Map<number, number>();
  for (const game of reference.games) {
    const order = game.generationId * 1000 + (game.slug.endsWith('-japan') ? 0 : game.sortOrder);
    const current = groupOrder.get(game.versionGroupId);
    if (current === undefined || order < current) groupOrder.set(game.versionGroupId, order);
  }
  return reference.pokedexes
    .flatMap((dex) => {
      const number = reference.dexNumbers.get(dex.id)?.get(species.id);
      const group = reference.versionGroups.get(dex.versionGroupId);
      return number === undefined || !group || NATIONAL_DEX.test(dex.name) ? [] : [{ dex, number, group }];
    })
    .sort(
      (a, b) =>
        (groupOrder.get(b.group.id) ?? 0) - (groupOrder.get(a.group.id) ?? 0) ||
        Number(a.dex.isDlc) - Number(b.dex.isDlc) ||
        a.dex.sortOrder - b.dex.sortOrder,
    );
}

export function OverviewSection({
  species,
  pokemon,
  common,
  reference,
  nationalLabel,
}: {
  species: PokedataSpecies;
  pokemon: PokedataPokemon;
  common: PokedataCommon;
  reference: ReferenceData;
  nationalLabel: string;
}) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const format = useNumber();
  const [allRegional, setAllRegional] = useState(false);
  const effort = pokemon.effort
    .map((value, index) => (value > 0 ? `${value} ${t(`pokedex.stats.${STAT_KEYS[index]}`)}` : null))
    .filter(Boolean)
    .join(', ');
  const female = (species.genderRate / 8) * 100;
  const regional = regionalNumbers(species, reference);
  const shownRegional = allRegional ? regional : regional.slice(0, REGIONAL_COLLAPSED);

  return (
    <DetailSection title={t('pokedex.nav.overview')}>
      <Card title={t('pokedex.sections.abilities')} testID="pokedex-panel-abilities">
        {pokemon.abilities.length === 0 ? <NoData /> : null}
        <View style={[styles.grid, desktop && styles.gridDesktop]}>
          {pokemon.abilities.map(([abilityId, hidden]) => {
            const ability = common.abilities[abilityId];
            return (
              <View key={abilityId} style={[styles.inset, styles.ability, desktop && styles.half]}>
                <View style={styles.abilityHeader}>
                  <Text style={styles.abilityName}>{ability?.name ?? String(abilityId)}</Text>
                  {hidden ? (
                    <View style={styles.hiddenTag}>
                      <MaterialCommunityIcons name="eye-off-outline" size={12} color={colors.textMuted} />
                      <Text style={styles.hiddenLabel}>{t('pokedex.hidden')}</Text>
                    </View>
                  ) : null}
                </View>
                {ability?.effect ? <Text style={styles.abilityEffect}>{ability.effect}</Text> : null}
              </View>
            );
          })}
        </View>
      </Card>
      <CardRow>
        <Card title={t('pokedex.sections.training')} testID="pokedex-panel-training">
          <View>
            <InfoLine label={t('pokedex.fields.evYield')}>{effort || '—'}</InfoLine>
            <InfoLine label={t('pokedex.fields.catchRate')}>{String(species.captureRate)}</InfoLine>
            <InfoLine label={t('pokedex.fields.friendship')}>
              {species.baseHappiness === null ? '—' : String(species.baseHappiness)}
            </InfoLine>
            <InfoLine label={t('pokedex.fields.baseExp')}>
              {pokemon.baseExperience === null ? '—' : String(pokemon.baseExperience)}
            </InfoLine>
            <InfoLine label={t('pokedex.fields.growthRate')} last>
              {species.growthRate ? species.growthRate[0].toUpperCase() + species.growthRate.slice(1) : '—'}
            </InfoLine>
          </View>
        </Card>
        <Card title={t('pokedex.sections.breeding')} testID="pokedex-panel-breeding">
          <View>
            <InfoLine label={t('pokedex.fields.eggGroups')}>{species.eggGroups.join(', ') || '—'}</InfoLine>
            <InfoLine label={t('pokedex.fields.eggCycles')}>
              {species.hatchCounter === null
                ? '—'
                : t('pokedex.eggCyclesSteps', {
                    cycles: species.hatchCounter,
                    steps: format(eggSteps(species.hatchCounter), 0),
                  })}
            </InfoLine>
            <InfoLine label={t('pokedex.fields.gender')} last>
              {species.genderRate < 0
                ? t('pokedex.genderless')
                : t('pokedex.genderRatio', { male: format(100 - female), female: format(female) })}
            </InfoLine>
            {species.genderRate >= 0 ? (
              <View style={styles.genderBar}>
                {female < 100 ? (
                  <View style={[styles.genderPart, { flex: 100 - female, backgroundColor: MALE_COLOR }]} />
                ) : null}
                {female > 0 ? (
                  <View style={[styles.genderPart, { flex: female, backgroundColor: FEMALE_COLOR }]} />
                ) : null}
              </View>
            ) : null}
          </View>
        </Card>
      </CardRow>
      <Card
        title={t('pokedex.sections.regionalNumbers')}
        aside={t('pokedex.nationalNumber', { number: nationalLabel })}
        testID="pokedex-panel-regional">
        {regional.length === 0 ? <NoData /> : null}
        <View style={[styles.grid, desktop && styles.gridDesktop]}>
          {shownRegional.map(({ dex, number, group }) => (
            <View key={dex.id} style={[styles.inset, styles.regional, desktop && styles.quarter]}>
              <Text style={styles.regionalNumber}>{String(number).padStart(3, '0')}</Text>
              <View style={styles.regionalText}>
                <Text style={styles.regionalDex} numberOfLines={1}>
                  {dex.name}
                </Text>
                <Text style={styles.regionalGame} numberOfLines={1}>
                  {group.name}
                </Text>
              </View>
            </View>
          ))}
        </View>
        {!allRegional && regional.length > REGIONAL_COLLAPSED ? (
          <View style={styles.more}>
            <Button
              label={t('pokedex.showAll', { count: regional.length })}
              variant="secondary"
              onPress={() => setAllRegional(true)}
              testID="pokedex-regional-more"
            />
          </View>
        ) : null}
      </Card>
    </DetailSection>
  );
}

function statColor(value: number): string {
  if (value < 50) return '#F34444';
  if (value < 80) return '#FF7F0F';
  if (value < 100) return '#FFDD57';
  if (value < 120) return '#A0E515';
  if (value < 150) return '#23CD5E';
  return '#00C2B8';
}

function multiplierLabel(factor: number): string {
  if (factor === 0.25) return '¼×';
  if (factor === 0.5) return '½×';
  return `${factor}×`;
}

export function StatsSection({ pokemon, common }: { pokemon: PokedataPokemon; common: PokedataCommon }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const total = statTotal(pokemon);
  const defenses = defenseGroups(common, pokemon.types);
  const defenseGroupsShown: { key: keyof typeof defenses; tone: 'weak' | 'resist' | 'immune' | 'normal' }[] =
    [
      { key: 'weak', tone: 'weak' },
      { key: 'resist', tone: 'resist' },
      { key: 'immune', tone: 'immune' },
      { key: 'normal', tone: 'normal' },
    ];

  return (
    <DetailSection title={t('pokedex.nav.stats')}>
      <CardRow>
        <Card
          title={t('pokedex.sections.stats')}
          aside={t('pokedex.statsHint')}
          style={desktop && styles.statsCard}
          testID="pokedex-panel-stats">
          {pokemon.stats.length === 0 ? <NoData /> : null}
          <View style={styles.statRows}>
            {pokemon.stats.map((value, index) => {
              const range = statRange(index, value);
              return (
                <View key={STAT_KEYS[index]} style={styles.statRow}>
                  <Text style={[styles.statLabel, desktop && styles.statLabelDesktop]} numberOfLines={1}>
                    {t(`pokedex.stats.${STAT_KEYS[index]}`)}
                  </Text>
                  <Text style={styles.statValue}>{value}</Text>
                  <View style={styles.statTrack}>
                    <View
                      style={[
                        styles.statFill,
                        {
                          width: `${Math.min(100, (value / STAT_MAX) * 100)}%`,
                          backgroundColor: statColor(value),
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.statRange}>{range.min}</Text>
                  <Text style={styles.statRange}>{range.max}</Text>
                </View>
              );
            })}
            {pokemon.stats.length > 0 ? (
              <View style={[styles.statRow, styles.statTotalRow]}>
                <Text style={[styles.statLabel, desktop && styles.statLabelDesktop, styles.statTotal]}>
                  {t('pokedex.stats.total')}
                </Text>
                <Text style={[styles.statValue, styles.statTotal]}>{total}</Text>
                <View style={styles.statSpacer} />
                <Text style={styles.statRangeHeader}>{t('pokedex.statRange.min')}</Text>
                <Text style={styles.statRangeHeader}>{t('pokedex.statRange.max')}</Text>
              </View>
            ) : null}
          </View>
        </Card>
        <Card
          title={t('pokedex.sections.defenses')}
          aside={t('pokedex.defensesHint')}
          testID="pokedex-panel-defenses">
          {defenseGroupsShown
            .filter(({ key }) => defenses[key].length > 0)
            .map(({ key, tone }) => (
              <View key={key} style={styles.defenseGroup}>
                <Text style={styles.defenseTitle}>{t(`pokedex.defenses.${key}`)}</Text>
                <View style={styles.defenseChips}>
                  {defenses[key].map((entry) => (
                    <DefenseChip key={entry.typeId} entry={entry} tone={tone} />
                  ))}
                </View>
              </View>
            ))}
        </Card>
      </CardRow>
    </DetailSection>
  );
}

function DefenseChip({
  entry,
  tone,
}: {
  entry: DefenseEntry;
  tone: 'weak' | 'resist' | 'immune' | 'normal';
}) {
  if (tone === 'normal')
    return (
      <View style={styles.normalChip}>
        <TypeBadge slug={entry.slug} compact />
      </View>
    );
  return (
    <View style={styles.defenseChip}>
      <TypeBadge slug={entry.slug} compact />
      <Text
        style={[
          styles.multiplier,
          tone === 'weak' && styles.multiplierWeak,
          tone === 'resist' && styles.multiplierResist,
        ]}>
        {multiplierLabel(entry.factor)}
      </Text>
    </View>
  );
}

export function EntriesSection({ species, common }: { species: PokedataSpecies; common: PokedataCommon }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const [expanded, setExpanded] = useState(false);
  const generations = entryGenerations(species.flavor, common);
  const shown = expanded ? generations : generations.slice(0, ENTRY_GENERATIONS_COLLAPSED);
  const hidden = generations.length - shown.length;

  return (
    <DetailSection title={t('pokedex.nav.entries')}>
      <Card testID="pokedex-panel-entries">
        {generations.length === 0 ? <NoData /> : null}
        {shown.map((generation, index) => (
          <View
            key={generation.generationId}
            style={[
              styles.generation,
              desktop && styles.generationDesktop,
              index > 0 && styles.generationDivider,
            ]}>
            <Text style={[styles.generationLabel, desktop && styles.generationLabelDesktop]}>
              {t('games.generation', { number: GENERATION_NUMERALS[generation.generationId - 1] ?? '?' })}
            </Text>
            <View style={styles.generationEntries}>
              {generation.entries.map((entry) => (
                <View key={entry.text} style={styles.entry}>
                  <View style={styles.entryVersions}>
                    {entry.versionIds.map((versionId) => (
                      <Tag key={versionId} label={common.versions[versionId]?.name ?? String(versionId)} />
                    ))}
                  </View>
                  <Text style={styles.entryText}>{entry.text}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
        {hidden > 0 ? (
          <View style={styles.more}>
            <Button
              label={t('pokedex.entriesOlder', { count: hidden })}
              variant="secondary"
              onPress={() => setExpanded(true)}
              testID="pokedex-entries-more"
            />
          </View>
        ) : null}
      </Card>
    </DetailSection>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: spacing.sm,
  },
  gridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  half: {
    flexBasis: '48%',
    flexGrow: 1,
    maxWidth: '50%',
  },
  quarter: {
    flexBasis: '23%',
    flexGrow: 1,
    maxWidth: '25%',
  },
  inset: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255, 255, 255, 0.025)',
  },
  ability: {
    gap: spacing.xs,
    padding: spacing.lg,
  },
  abilityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  abilityName: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 16,
  },
  hiddenTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  hiddenLabel: {
    color: colors.textMuted,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  abilityEffect: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  genderBar: {
    flexDirection: 'row',
    gap: 3,
    height: 6,
    marginTop: spacing.xs,
  },
  genderPart: {
    borderRadius: 3,
  },
  regional: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  regionalNumber: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 20,
    fontVariant: ['tabular-nums'],
    minWidth: 40,
  },
  regionalText: {
    flex: 1,
    minWidth: 0,
  },
  regionalDex: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
  },
  regionalGame: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  more: {
    alignItems: 'flex-start',
  },
  statsCard: {
    flexGrow: 1.25,
  },
  statRows: {
    gap: spacing.sm + 2,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  statLabel: {
    width: 84,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  statLabelDesktop: {
    width: 112,
  },
  statValue: {
    width: 32,
    color: colors.text,
    fontSize: 15,
    fontFamily: fonts.bold,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  statTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    overflow: 'hidden',
  },
  statFill: {
    height: '100%',
    borderRadius: 4,
  },
  statRange: {
    width: 36,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  statTotalRow: {
    marginTop: spacing.xs,
    paddingTop: spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statTotal: {
    color: colors.text,
    fontFamily: fonts.bold,
  },
  statSpacer: {
    flex: 1,
  },
  statRangeHeader: {
    width: 36,
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 11,
    textAlign: 'right',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  defenseGroup: {
    gap: spacing.sm,
  },
  defenseTitle: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  defenseChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  defenseChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: 3,
    paddingRight: spacing.md,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.input,
  },
  normalChip: {
    opacity: 0.55,
  },
  multiplier: {
    color: colors.textMuted,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  multiplierWeak: {
    color: '#F87171',
  },
  multiplierResist: {
    color: colors.caught,
  },
  generation: {
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  generationDesktop: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  generationDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.lg,
  },
  generationLabel: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 14,
  },
  generationLabelDesktop: {
    width: 160,
    paddingTop: 2,
  },
  generationEntries: {
    flex: 1,
    gap: spacing.lg,
  },
  entry: {
    gap: spacing.sm,
  },
  entryVersions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  entryText: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
  },
});
