import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { type Form, type ReferenceData } from '@/data/reference';
import { type PokedataCommon, type PokedataSpecies } from '@/domain/pokedata';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { colors, fonts, radius, spacing } from '@/theme';

import { Card, DetailSection } from './detail-layout';
import { type EvolutionLineNode, evolutionLines } from './evolution-lines';
import { evolutionTexts } from './evolution-text';
import { nationalLabel } from './pokedex-screen';
import { TypeBadge } from './type-badge';

const MAX_CONDITIONS = 3;
const FAN_OUT = 4;
const LINE = 2;

type Context = {
  currentSpecies: number;
  currentPokemon: number | null;
  horizontal: boolean;
  defaultForms: ReadonlyMap<number, number>;
  formsBySlug: ReadonlyMap<string, Form>;
  common: PokedataCommon;
  speciesName: (id: number) => string;
  typeName: (id: number) => string;
};

function titleCase(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

export function EvolutionSection({
  species,
  pokemonId,
  common,
  reference,
  horizontal,
}: {
  species: PokedataSpecies;
  pokemonId: number | null;
  common: PokedataCommon;
  reference: ReferenceData;
  horizontal: boolean;
}) {
  const { t } = useTranslation();
  const lines = evolutionLines(species.evolution);
  const defaultForms = new Map<number, number>();
  const formsBySlug = new Map<string, Form>();
  for (const form of reference.forms.values()) {
    if (form.isDefault && !defaultForms.has(form.speciesId)) defaultForms.set(form.speciesId, form.id);
    if (!formsBySlug.has(form.slug)) formsBySlug.set(form.slug, form);
  }
  const context: Context = {
    currentSpecies: species.id,
    currentPokemon: pokemonId,
    horizontal,
    defaultForms,
    formsBySlug,
    common,
    speciesName: (id) => reference.species.get(id)?.name ?? nationalLabel(id),
    typeName: (id) => {
      const type = common.types[id];
      return type ? t(`types.${type.slug}`, { defaultValue: type.name }) : String(id);
    },
  };

  return (
    <DetailSection title={t('pokedex.nav.evolution')}>
      <Card testID="pokedex-panel-evolution">
        {lines.length === 0 ? (
          <Text style={styles.none}>{t('pokedex.evolution.none')}</Text>
        ) : (
          lines.map((line, index) => (
            <Fragment key={`${line.speciesId}:${line.pokemonId ?? ''}`}>
              {index > 0 ? <View style={styles.divider} /> : null}
              {horizontal && fansOut(line) ? (
                <RowBranch node={line} context={context} />
              ) : horizontal ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.scroll}>
                  <RowBranch node={line} context={context} />
                </ScrollView>
              ) : (
                <ColumnBranch node={line} context={context} />
              )}
            </Fragment>
          ))
        )}
      </Card>
    </DetailSection>
  );
}

const fansOut = (node: EvolutionLineNode) =>
  node.children.length >= FAN_OUT && node.children.every((child) => child.children.length === 0);

const nodeKey = (node: EvolutionLineNode) => `${node.speciesId}:${node.pokemonId ?? ''}`;

function RowBranch({ node, context }: { node: EvolutionLineNode; context: Context }) {
  const { children } = node;
  if (fansOut(node))
    return (
      <View style={styles.fan}>
        <SpeciesCard node={node} context={context} />
        <View style={styles.fanGrid}>
          {children.map((child) => (
            <View key={nodeKey(child)} style={styles.fanItem}>
              <Conditions node={child} context={context} placement="fan" />
              <SpeciesCard node={child} context={context} />
            </View>
          ))}
        </View>
      </View>
    );
  const branched = children.length > 1;
  return (
    <View style={styles.branchRow}>
      <SpeciesCard node={node} context={context} />
      {branched ? <View style={styles.stub} /> : null}
      {children.length > 0 ? (
        <View>
          {children.map((child, index) => (
            <View key={nodeKey(child)} style={[styles.childRow, branched && styles.childRowBranched]}>
              {branched ? (
                <View style={styles.connector}>
                  <View
                    style={[
                      styles.bus,
                      index === 0 && styles.busFirst,
                      index === children.length - 1 && styles.busLast,
                    ]}
                  />
                  <View style={styles.connectorStub} />
                </View>
              ) : null}
              <Conditions node={child} context={context} placement="row" />
              <RowBranch node={child} context={context} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function ColumnBranch({ node, context }: { node: EvolutionLineNode; context: Context }) {
  const [only] = node.children;
  return (
    <View>
      <SpeciesCard node={node} context={context} />
      {node.children.length === 1 ? (
        <>
          <Conditions node={only} context={context} placement="column" />
          <ColumnBranch node={only} context={context} />
        </>
      ) : node.children.length > 1 ? (
        <View style={styles.tree}>
          {node.children.map((child) => (
            <View key={nodeKey(child)} style={styles.treeItem}>
              <Conditions node={child} context={context} placement="tree" />
              <ColumnBranch node={child} context={context} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Conditions({
  node,
  context,
  placement,
}: {
  node: EvolutionLineNode;
  context: Context;
  placement: 'row' | 'column' | 'tree' | 'fan';
}) {
  const { t } = useTranslation();
  const texts = evolutionTexts(node.conditions, t, { species: context.speciesName, type: context.typeName });
  const shown = texts.length === 0 ? [t('pokedex.evolution.triggers.other')] : texts.slice(0, MAX_CONDITIONS);
  const pills = (
    <View style={placement === 'tree' ? styles.conditionTextsStart : styles.conditionTexts}>
      {shown.map((text) => (
        <View key={text} style={styles.conditionPill}>
          <Text style={[styles.condition, placement === 'tree' && styles.conditionStart]}>{text}</Text>
        </View>
      ))}
      {texts.length > shown.length ? (
        <Text style={styles.more}>{t('pokedex.evolution.more', { count: texts.length - shown.length })}</Text>
      ) : null}
    </View>
  );
  if (placement === 'tree')
    return (
      <View style={styles.conditionsTree}>
        <MaterialCommunityIcons name="subdirectory-arrow-right" size={18} color={colors.textMuted} />
        {pills}
      </View>
    );
  return (
    <View
      style={[
        styles.conditions,
        placement === 'row'
          ? styles.conditionsRow
          : placement === 'fan'
            ? styles.conditionsFan
            : styles.conditionsColumn,
      ]}>
      {pills}
      <MaterialCommunityIcons
        name={placement === 'row' ? 'arrow-right' : 'arrow-down'}
        size={18}
        color={colors.textMuted}
      />
    </View>
  );
}

function SpeciesCard({ node, context }: { node: EvolutionLineNode; context: Context }) {
  const { hovered, hoverProps } = useHover();
  const { speciesId, pokemonId } = node;
  const variety = pokemonId !== null ? context.common.varieties?.[pokemonId] : undefined;
  const form = variety ? context.formsBySlug.get(variety.slug) : undefined;
  const current = speciesId === context.currentSpecies && pokemonId === context.currentPokemon;
  const name = form?.name ?? (variety ? titleCase(variety.slug) : context.speciesName(speciesId));
  const formId = form?.id ?? context.defaultForms.get(speciesId) ?? speciesId;
  const typeIds = variety?.types ?? context.common.speciesTypes?.[speciesId] ?? [];
  const types = typeIds.map((typeId) => context.common.types[typeId]?.slug ?? '');

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${nationalLabel(speciesId)} ${name}`}
      accessibilityState={{ selected: current }}
      disabled={current}
      onPress={() =>
        router.replace({
          pathname: '/pokedex/detail',
          params:
            pokemonId === null
              ? { id: String(speciesId) }
              : { id: String(speciesId), pokemon: String(pokemonId) },
        })
      }
      {...hoverProps}
      style={[
        styles.card,
        context.horizontal ? styles.cardVertical : styles.cardHorizontal,
        current && styles.cardCurrent,
        hovered && !current && styles.cardHovered,
      ]}
      testID={
        pokemonId === null ? `pokedex-evolution-${speciesId}` : `pokedex-evolution-${speciesId}-${pokemonId}`
      }>
      <PokemonSprite formId={formId} shiny={false} size={context.horizontal ? 96 : 72} />
      <View style={context.horizontal ? styles.cardTextCentered : styles.cardText}>
        <Text style={styles.cardNumber}>{nationalLabel(speciesId)}</Text>
        <Text style={[styles.cardName, context.horizontal && styles.cardNameCentered]} numberOfLines={2}>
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
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xl,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  branchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  childRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  childRowBranched: {
    paddingVertical: spacing.sm,
  },
  stub: {
    width: spacing.lg,
    height: LINE,
    backgroundColor: colors.input,
  },
  connector: {
    width: spacing.lg,
    alignSelf: 'stretch',
    marginVertical: -spacing.sm,
  },
  bus: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: LINE,
    backgroundColor: colors.input,
  },
  busFirst: {
    top: '50%',
  },
  busLast: {
    bottom: '50%',
  },
  connectorStub: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: LINE,
    marginTop: -LINE / 2,
    backgroundColor: colors.input,
  },
  fan: {
    flex: 1,
    alignItems: 'center',
  },
  fanGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'stretch',
    gap: spacing.lg,
    paddingTop: spacing.lg,
  },
  fanItem: {
    width: 200,
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  tree: {
    marginTop: spacing.md,
    marginLeft: spacing.xl,
    paddingLeft: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: colors.border,
    gap: spacing.lg,
  },
  treeItem: {
    gap: spacing.sm,
  },
  conditions: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  conditionsRow: {
    width: 190,
    paddingHorizontal: spacing.md,
  },
  conditionsColumn: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: spacing.md,
  },
  conditionsFan: {
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  conditionsTree: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  conditionTexts: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  conditionTextsStart: {
    flex: 1,
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  conditionPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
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
  conditionStart: {
    textAlign: 'left',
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
    gap: spacing.md,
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
  cardNameCentered: {
    textAlign: 'center',
  },
  cardTypes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
});
