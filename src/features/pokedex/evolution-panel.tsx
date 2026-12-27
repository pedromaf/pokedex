import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { type ReferenceData } from '@/data/reference';
import { type PokedataCommon, type PokedataEvolutionNode, type PokedataSpecies } from '@/domain/pokedata';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { colors, fonts, radius, spacing } from '@/theme';

import { Card, DetailSection } from './detail-layout';
import { evolutionTexts } from './evolution-text';
import { nationalLabel } from './pokedex-screen';
import { TypeBadge } from './type-badge';

const MAX_CONDITIONS = 3;

type Context = {
  currentId: number;
  horizontal: boolean;
  defaultForms: ReadonlyMap<number, number>;
  speciesName: (id: number) => string;
  speciesTypes: (id: number) => string[];
  typeName: (id: number) => string;
};

export function EvolutionSection({
  species,
  common,
  reference,
  horizontal,
}: {
  species: PokedataSpecies;
  common: PokedataCommon;
  reference: ReferenceData;
  horizontal: boolean;
}) {
  const { t } = useTranslation();
  const root = species.evolution;
  const defaultForms = new Map<number, number>();
  for (const form of reference.forms.values())
    if (form.isDefault && !defaultForms.has(form.speciesId)) defaultForms.set(form.speciesId, form.id);
  const context: Context = {
    currentId: species.id,
    horizontal,
    defaultForms,
    speciesName: (id) => reference.species.get(id)?.name ?? nationalLabel(id),
    speciesTypes: (id) => (common.speciesTypes?.[id] ?? []).map((typeId) => common.types[typeId]?.slug ?? ''),
    typeName: (id) => {
      const type = common.types[id];
      return type ? t(`types.${type.slug}`, { defaultValue: type.name }) : String(id);
    },
  };

  return (
    <DetailSection title={t('pokedex.nav.evolution')}>
      <Card testID="pokedex-panel-evolution">
        {!root || root.evolvesTo.length === 0 ? (
          <Text style={styles.none}>{t('pokedex.evolution.none')}</Text>
        ) : horizontal ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            <Branch node={root} context={context} />
          </ScrollView>
        ) : (
          <Branch node={root} context={context} />
        )}
      </Card>
    </DetailSection>
  );
}

function Branch({ node, context }: { node: PokedataEvolutionNode; context: Context }) {
  const { horizontal } = context;
  return (
    <View style={horizontal ? styles.branchRow : styles.branchColumn}>
      <SpeciesCard speciesId={node.speciesId} context={context} />
      {node.evolvesTo.length > 0 ? (
        <View style={horizontal ? styles.childrenColumn : styles.childrenStack}>
          {node.evolvesTo.map((child) => (
            <View key={child.speciesId} style={horizontal ? styles.childRow : styles.childColumn}>
              <Conditions node={child} context={context} />
              <Branch node={child} context={context} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Conditions({ node, context }: { node: PokedataEvolutionNode; context: Context }) {
  const { t } = useTranslation();
  const texts = evolutionTexts(node.conditions, t, { species: context.speciesName, type: context.typeName });
  const shown = texts.length === 0 ? [t('pokedex.evolution.triggers.other')] : texts.slice(0, MAX_CONDITIONS);
  return (
    <View style={[styles.conditions, context.horizontal ? styles.conditionsRow : styles.conditionsColumn]}>
      <View style={styles.conditionTexts}>
        {shown.map((text) => (
          <View key={text} style={styles.conditionPill}>
            <Text style={styles.condition}>{text}</Text>
          </View>
        ))}
        {texts.length > shown.length ? (
          <Text style={styles.more}>
            {t('pokedex.evolution.more', { count: texts.length - shown.length })}
          </Text>
        ) : null}
      </View>
      <MaterialCommunityIcons
        name={context.horizontal ? 'arrow-right' : 'arrow-down'}
        size={18}
        color={colors.textMuted}
      />
    </View>
  );
}

function SpeciesCard({ speciesId, context }: { speciesId: number; context: Context }) {
  const { hovered, hoverProps } = useHover();
  const current = speciesId === context.currentId;
  const name = context.speciesName(speciesId);
  const formId = context.defaultForms.get(speciesId) ?? speciesId;
  const types = context.speciesTypes(speciesId);

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${nationalLabel(speciesId)} ${name}`}
      accessibilityState={{ selected: current }}
      disabled={current}
      onPress={() => router.replace({ pathname: '/pokedex/detail', params: { id: String(speciesId) } })}
      {...hoverProps}
      style={[
        styles.card,
        context.horizontal ? styles.cardVertical : styles.cardHorizontal,
        current && styles.cardCurrent,
        hovered && !current && styles.cardHovered,
      ]}
      testID={`pokedex-evolution-${speciesId}`}>
      <PokemonSprite formId={formId} shiny={false} size={context.horizontal ? 96 : 80} />
      <View style={context.horizontal ? styles.cardTextCentered : styles.cardText}>
        <Text style={styles.cardNumber}>{nationalLabel(speciesId)}</Text>
        <Text style={styles.cardName} numberOfLines={1}>
          {name}
        </Text>
        {types.length > 0 ? (
          <View style={styles.cardTypes}>
            {types.map((slug) => (
              <TypeBadge key={slug} slug={slug} compact />
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  none: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  branchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  branchColumn: {
    alignItems: 'stretch',
  },
  childrenColumn: {
    gap: spacing.md,
  },
  childrenStack: {
    gap: spacing.md,
  },
  childRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  childColumn: {
    alignItems: 'stretch',
  },
  conditions: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  conditionsRow: {
    width: 150,
    paddingHorizontal: spacing.md,
  },
  conditionsColumn: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: spacing.md,
  },
  conditionTexts: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  conditionPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.background,
  },
  condition: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  more: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255, 255, 255, 0.025)',
  },
  cardVertical: {
    width: 200,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
  },
  cardHorizontal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.md,
  },
  cardCurrent: {
    borderColor: colors.accent,
    backgroundColor: colors.accentTint,
  },
  cardHovered: {
    borderColor: colors.input,
    backgroundColor: colors.surfaceRaised,
  },
  cardText: {
    flex: 1,
    gap: 2,
  },
  cardTextCentered: {
    alignItems: 'center',
    gap: 2,
  },
  cardNumber: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  cardName: {
    color: colors.text,
    fontSize: 17,
    fontFamily: fonts.displaySemibold,
  },
  cardTypes: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
});
