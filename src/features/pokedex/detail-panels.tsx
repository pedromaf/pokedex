import { type PropsWithChildren, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { type ReferenceData } from '@/data/reference';
import {
  damageFactor,
  type PokedataCommon,
  type PokedataPokemon,
  type PokedataSpecies,
} from '@/domain/pokedata';
import { colors, fonts, radius, spacing } from '@/theme';
import { typeColor } from '@/theme/type-colors';

import { TypeBadge } from './type-badge';

const STAT_KEYS = ['hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed'] as const;
const STAT_MAX = 255;

export function Panel({ title, children, testID }: PropsWithChildren<{ title: string; testID?: string }>) {
  return (
    <View style={styles.panel} testID={testID}>
      <Text style={styles.panelTitle} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.panelBody}>{children}</View>
    </View>
  );
}

export function NoData() {
  const { t } = useTranslation();
  return <Text style={styles.noData}>{t('pokedex.noData')}</Text>;
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowValue}>
        {typeof children === 'string' || typeof children === 'number' ? (
          <Text style={styles.value}>{children}</Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

function useNumber() {
  const { i18n } = useTranslation();
  return (value: number, digits = 1) =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: digits }).format(value);
}

export function DexDataPanel({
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
  const format = useNumber();
  const groupOrder = new Map<number, number>();
  for (const game of reference.games) {
    const order = game.generationId * 1000 + (game.slug.endsWith('-japan') ? 0 : game.sortOrder);
    const current = groupOrder.get(game.versionGroupId);
    if (current === undefined || order < current) groupOrder.set(game.versionGroupId, order);
  }
  const local = reference.pokedexes
    .flatMap((dex) => {
      const number = reference.dexNumbers.get(dex.id)?.get(species.id);
      const group = reference.versionGroups.get(dex.versionGroupId);
      return number === undefined || !group ? [] : [{ dex, number, group }];
    })
    .sort(
      (a, b) =>
        (groupOrder.get(b.group.id) ?? 0) - (groupOrder.get(a.group.id) ?? 0) ||
        Number(a.dex.isDlc) - Number(b.dex.isDlc) ||
        a.dex.sortOrder - b.dex.sortOrder,
    );

  return (
    <Panel title={t('pokedex.sections.dexData')} testID="pokedex-panel-data">
      <InfoRow label={t('pokedex.fields.national')}>{nationalLabel}</InfoRow>
      <InfoRow label={t('pokedex.fields.type')}>
        <View style={styles.inline}>
          {pokemon.types.map((typeId) => (
            <TypeBadge key={typeId} slug={common.types[typeId]?.slug ?? ''} />
          ))}
        </View>
      </InfoRow>
      <InfoRow label={t('pokedex.fields.species')}>{species.genus ?? '—'}</InfoRow>
      <InfoRow label={t('pokedex.fields.height')}>{`${format(pokemon.height / 10)} m`}</InfoRow>
      <InfoRow label={t('pokedex.fields.weight')}>{`${format(pokemon.weight / 10)} kg`}</InfoRow>
      <InfoRow label={t('pokedex.fields.abilities')}>
        <View style={styles.stack}>
          {pokemon.abilities.length === 0 ? <Text style={styles.value}>—</Text> : null}
          {pokemon.abilities.map(([abilityId, hidden], index) => {
            const ability = common.abilities[abilityId];
            const name = ability?.name ?? String(abilityId);
            return (
              <View key={abilityId}>
                <Text style={styles.value}>
                  {hidden ? t('pokedex.fields.hidden', { name }) : `${index + 1}. ${name}`}
                </Text>
                {ability?.effect ? <Text style={styles.hint}>{ability.effect}</Text> : null}
              </View>
            );
          })}
        </View>
      </InfoRow>
      <InfoRow label={t('pokedex.fields.localNumbers')}>
        <View style={styles.stack}>
          {local.length === 0 ? <Text style={styles.value}>—</Text> : null}
          {[...new Set(local.map((entry) => entry.group))].map((group) => (
            <Text key={group.id} style={styles.value}>
              <Text style={styles.muted}>{`${group.name}: `}</Text>
              {local
                .filter((entry) => entry.group === group)
                .map(({ dex, number }) => `${String(number).padStart(3, '0')} ${dex.name}`)
                .join(' · ')}
            </Text>
          ))}
        </View>
      </InfoRow>
    </Panel>
  );
}

export function TrainingPanel({ species, pokemon }: { species: PokedataSpecies; pokemon: PokedataPokemon }) {
  const { t } = useTranslation();
  const effort = pokemon.effort
    .map((value, index) => (value > 0 ? `${value} ${t(`pokedex.stats.${STAT_KEYS[index]}`)}` : null))
    .filter(Boolean)
    .join(', ');

  return (
    <Panel title={t('pokedex.sections.training')} testID="pokedex-panel-training">
      <InfoRow label={t('pokedex.fields.evYield')}>{effort || '—'}</InfoRow>
      <InfoRow label={t('pokedex.fields.catchRate')}>{String(species.captureRate)}</InfoRow>
      <InfoRow label={t('pokedex.fields.friendship')}>
        {species.baseHappiness === null ? '—' : String(species.baseHappiness)}
      </InfoRow>
      <InfoRow label={t('pokedex.fields.baseExp')}>
        {pokemon.baseExperience === null ? '—' : String(pokemon.baseExperience)}
      </InfoRow>
      <InfoRow label={t('pokedex.fields.growthRate')}>
        {species.growthRate ? species.growthRate[0].toUpperCase() + species.growthRate.slice(1) : '—'}
      </InfoRow>
    </Panel>
  );
}

export function BreedingPanel({ species }: { species: PokedataSpecies }) {
  const { t } = useTranslation();
  const format = useNumber();
  const female = (species.genderRate / 8) * 100;

  return (
    <Panel title={t('pokedex.sections.breeding')} testID="pokedex-panel-breeding">
      <InfoRow label={t('pokedex.fields.eggGroups')}>{species.eggGroups.join(', ') || '—'}</InfoRow>
      <InfoRow label={t('pokedex.fields.gender')}>
        {species.genderRate < 0
          ? t('pokedex.genderless')
          : t('pokedex.genderRatio', { male: format(100 - female), female: format(female) })}
      </InfoRow>
      <InfoRow label={t('pokedex.fields.eggCycles')}>
        {species.hatchCounter === null ? '—' : String(species.hatchCounter)}
      </InfoRow>
    </Panel>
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

export function StatsPanel({ pokemon }: { pokemon: PokedataPokemon }) {
  const { t } = useTranslation();
  const total = pokemon.stats.reduce((sum, value) => sum + value, 0);

  return (
    <Panel title={t('pokedex.sections.stats')} testID="pokedex-panel-stats">
      {pokemon.stats.length === 0 ? <NoData /> : null}
      {pokemon.stats.map((value, index) => (
        <View key={STAT_KEYS[index]} style={styles.statRow}>
          <Text style={styles.statLabel}>{t(`pokedex.stats.${STAT_KEYS[index]}`)}</Text>
          <Text style={styles.statValue}>{value}</Text>
          <View style={styles.statTrack}>
            <View
              style={[
                styles.statFill,
                { width: `${Math.min(100, (value / STAT_MAX) * 100)}%`, backgroundColor: statColor(value) },
              ]}
            />
          </View>
        </View>
      ))}
      {pokemon.stats.length > 0 ? (
        <View style={styles.statRow}>
          <Text style={[styles.statLabel, styles.total]}>{t('pokedex.stats.total')}</Text>
          <Text style={[styles.statValue, styles.total]}>{total}</Text>
          <View style={styles.statSpacer} />
        </View>
      ) : null}
    </Panel>
  );
}

function multiplierLabel(factor: number): string {
  if (factor === 0) return '0';
  if (factor === 0.25) return '¼';
  if (factor === 0.5) return '½';
  if (factor === 1) return '';
  return String(factor);
}

function multiplierColor(factor: number): string | undefined {
  if (factor === 0) return '#2E3440';
  if (factor < 1) return '#2F7D32';
  if (factor > 2) return '#B71C1C';
  if (factor > 1) return '#E65100';
  return undefined;
}

export function DefensesPanel({ pokemon, common }: { pokemon: PokedataPokemon; common: PokedataCommon }) {
  const { t } = useTranslation();
  const attackTypes = Object.entries(common.types)
    .map(([id, type]) => ({ id: Number(id), slug: type.slug }))
    .filter((type) => type.id <= 18);

  return (
    <Panel title={t('pokedex.sections.defenses')} testID="pokedex-panel-defenses">
      <Text style={styles.hint}>{t('pokedex.defensesHint')}</Text>
      <View style={styles.defenses}>
        {attackTypes.map((type) => {
          const factor = damageFactor(common, type.id, pokemon.types);
          return (
            <View key={type.id} style={styles.defense}>
              <View style={[styles.defenseType, { backgroundColor: typeColor(type.slug) }]}>
                <Text style={styles.defenseTypeLabel} numberOfLines={1}>
                  {t(`types.${type.slug}`, { defaultValue: type.slug }).slice(0, 3).toUpperCase()}
                </Text>
              </View>
              <View style={[styles.defenseValue, { backgroundColor: multiplierColor(factor) }]}>
                <Text style={styles.defenseValueLabel}>{multiplierLabel(factor)}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </Panel>
  );
}

export function EntriesPanel({ species, common }: { species: PokedataSpecies; common: PokedataCommon }) {
  const { t } = useTranslation();
  const groups = new Map<string, number[]>();
  for (const [versionId, text] of species.flavor) groups.set(text, [...(groups.get(text) ?? []), versionId]);

  return (
    <Panel title={t('pokedex.sections.entries')} testID="pokedex-panel-entries">
      {groups.size === 0 ? <NoData /> : null}
      {[...groups.entries()].map(([text, versions]) => (
        <View key={text} style={styles.entry}>
          <Text style={styles.entryVersions}>
            {versions.map((versionId) => common.versions[versionId]?.name ?? versionId).join(' · ')}
          </Text>
          <Text style={styles.entryText}>{text}</Text>
        </View>
      ))}
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: spacing.md,
    flexGrow: 1,
  },
  panelTitle: {
    color: colors.text,
    fontSize: 18,
    fontFamily: fonts.displaySemibold,
  },
  panelBody: {
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  noData: {
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: 2,
  },
  rowLabel: {
    width: 128,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    paddingTop: 1,
  },
  rowValue: {
    flex: 1,
  },
  value: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  muted: {
    color: colors.textMuted,
  },
  number: {
    fontVariant: ['tabular-nums'],
    fontFamily: fonts.semibold,
  },
  hint: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  inline: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  stack: {
    gap: spacing.xs,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  statLabel: {
    width: 128,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  statValue: {
    width: 36,
    color: colors.text,
    fontSize: 14,
    fontFamily: fonts.semibold,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  statTrack: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  statFill: {
    height: '100%',
    borderRadius: 5,
  },
  statSpacer: {
    flex: 1,
  },
  total: {
    color: colors.text,
    fontFamily: fonts.bold,
  },
  defenses: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    maxWidth: 9 * 44 + 8 * 4,
  },
  defense: {
    width: 44,
    borderRadius: radius.sm,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  defenseType: {
    paddingVertical: 3,
    alignItems: 'center',
  },
  defenseTypeLabel: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: fonts.bold,
  },
  defenseValue: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  defenseValueLabel: {
    color: colors.text,
    fontSize: 13,
    fontFamily: fonts.bold,
  },
  entry: {
    gap: 2,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  entryVersions: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: fonts.semibold,
  },
  entryText: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
  },
});
