import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { type ReferenceData } from '@/data/reference';
import { type PokedataCommon, type PokedataEvolutionNode, type PokedataSpecies } from '@/domain/pokedata';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { colors, fonts, radius, spacing } from '@/theme';

import { Panel } from './detail-panels';
import { evolutionTexts } from './evolution-text';
import { nationalLabel } from './pokedex-screen';

const MAX_CONDITIONS = 3;

type Context = {
  currentId: number;
  horizontal: boolean;
  defaultForms: ReadonlyMap<number, number>;
  speciesName: (id: number) => string;
  typeName: (id: number) => string;
};

export function EvolutionPanel({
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
    typeName: (id) => {
      const type = common.types[id];
      return type ? t(`types.${type.slug}`, { defaultValue: type.name }) : String(id);
    },
  };

  return (
    <Panel title={t('pokedex.sections.evolution')} testID="pokedex-panel-evolution">
      {!root || root.evolvesTo.length === 0 ? (
        <Text style={styles.none}>{t('pokedex.evolution.none')}</Text>
      ) : horizontal ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          <Branch node={root} context={context} />
        </ScrollView>
      ) : (
        <Branch node={root} context={context} />
      )}
    </Panel>
  );
}

function Branch({ node, context }: { node: PokedataEvolutionNode; context: Context }) {
  const { horizontal } = context;
  return (
    <View style={horizontal ? styles.branchRow : styles.branchColumn}>
      <SpeciesCard speciesId={node.speciesId} context={context} />
      {node.evolvesTo.length > 0 ? (
        <View style={horizontal ? styles.childrenColumn : styles.childrenWrap}>
          {node.evolvesTo.map((child) => (
            <View
              key={child.speciesId}
              style={
                horizontal
                  ? styles.childRow
                  : [styles.childColumn, node.evolvesTo.length > 1 && styles.childNarrow]
              }>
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
  const shown = texts.slice(0, MAX_CONDITIONS);
  return (
    <View style={[styles.conditions, context.horizontal ? styles.conditionsRow : styles.conditionsColumn]}>
      <Text style={styles.arrow}>{context.horizontal ? '→' : '↓'}</Text>
      {shown.length === 0 ? (
        <Text style={styles.condition}>{t('pokedex.evolution.triggers.other')}</Text>
      ) : null}
      {shown.map((text) => (
        <Text key={text} style={styles.condition}>
          {text}
        </Text>
      ))}
      {texts.length > shown.length ? (
        <Text style={styles.more}>{t('pokedex.evolution.more', { count: texts.length - shown.length })}</Text>
      ) : null}
    </View>
  );
}

function SpeciesCard({ speciesId, context }: { speciesId: number; context: Context }) {
  const { hovered, hoverProps } = useHover();
  const current = speciesId === context.currentId;
  const name = context.speciesName(speciesId);
  const formId = context.defaultForms.get(speciesId) ?? speciesId;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${nationalLabel(speciesId)} ${name}`}
      accessibilityState={{ selected: current }}
      disabled={current}
      onPress={() => router.replace({ pathname: '/pokedex/detail', params: { id: String(speciesId) } })}
      {...hoverProps}
      style={[styles.card, current && styles.cardCurrent, hovered && !current && styles.cardHovered]}
      testID={`pokedex-evolution-${speciesId}`}>
      <PokemonSprite formId={formId} shiny={false} size={72} />
      <Text style={styles.cardNumber}>{nationalLabel(speciesId)}</Text>
      <Text style={styles.cardName} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  none: {
    color: colors.textMuted,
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
    alignItems: 'center',
  },
  childrenColumn: {
    gap: spacing.sm,
  },
  childrenWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.md,
  },
  childRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  childColumn: {
    alignItems: 'center',
  },
  childNarrow: {
    width: 150,
  },
  conditions: {
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  conditionsRow: {
    width: 168,
  },
  conditionsColumn: {
    maxWidth: 220,
  },
  arrow: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 20,
    lineHeight: 22,
  },
  condition: {
    color: colors.text,
    fontFamily: fonts.regular,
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
    width: 112,
    alignItems: 'center',
    gap: 2,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cardCurrent: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceRaised,
  },
  cardHovered: {
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  cardNumber: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  cardName: {
    color: colors.text,
    fontSize: 13,
    fontFamily: fonts.semibold,
  },
});
