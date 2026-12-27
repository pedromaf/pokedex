import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { BackButton } from '@/components/screen';
import { ShinyLabel } from '@/components/shiny-icon';
import { useHover } from '@/components/use-hover';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';
import { backgroundGradient } from '@/theme/gradient';
import { typeGlow } from '@/theme/type-colors';

import { TypeBadge } from './type-badge';

const HALO_SCALE = 1.5;
const HALO_STOPS = [
  [0.42, 0],
  [0.26, 28],
  [0.12, 58],
  [0.04, 82],
  [0, 100],
] as const;

type Neighbor = { id: number; label: string; name: string };

export function DetailHeader({
  name,
  previous,
  next,
  onOpen,
}: {
  name: string;
  previous: Neighbor | null;
  next: Neighbor | null;
  onOpen: (id: number) => void;
}) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();

  return (
    <View style={styles.header}>
      <BackButton backTo="/pokedex" />
      <View style={styles.crumbs}>
        <Pressable
          accessibilityRole="link"
          onPress={() => router.navigate('/pokedex')}
          {...hoverProps}
          testID="pokedex-breadcrumb">
          <Text style={[styles.crumb, hovered && styles.crumbHovered]} numberOfLines={1}>
            {t('tabs.pokedex')}
          </Text>
        </Pressable>
        <Text style={styles.crumbSeparator}>/</Text>
        <Text style={styles.crumbCurrent} numberOfLines={1}>
          {name}
        </Text>
      </View>
      <View style={styles.pager}>
        {previous ? (
          <PagerButton neighbor={previous} direction="previous" onPress={onOpen} testID="pokedex-previous" />
        ) : null}
        {next ? (
          <PagerButton neighbor={next} direction="next" onPress={onOpen} testID="pokedex-next" />
        ) : null}
      </View>
    </View>
  );
}

function PagerButton({
  neighbor,
  direction,
  onPress,
  testID,
}: {
  neighbor: Neighbor;
  direction: 'previous' | 'next';
  onPress: (id: number) => void;
  testID: string;
}) {
  const { hovered, hoverProps } = useHover();
  const { desktop } = useLayout();
  const icon = (
    <MaterialCommunityIcons
      name={direction === 'previous' ? 'chevron-left' : 'chevron-right'}
      size={desktop ? 18 : 22}
      color={colors.textMuted}
    />
  );
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${neighbor.label} ${neighbor.name}`}
      onPress={() => onPress(neighbor.id)}
      {...hoverProps}
      style={[styles.pagerButton, !desktop && styles.pagerButtonRound, hovered && styles.pagerButtonHovered]}
      testID={testID}>
      {direction === 'previous' ? icon : null}
      {desktop ? (
        <View style={styles.pagerText}>
          <Text style={styles.pagerLabel}>{neighbor.label}</Text>
          <Text style={styles.pagerHint} numberOfLines={1}>
            {neighbor.name}
          </Text>
        </View>
      ) : null}
      {direction === 'next' ? icon : null}
    </Pressable>
  );
}

export type HeroFact = { label: string; value: string };

export function DetailHero({
  eyebrow,
  name,
  types,
  flavor,
  formId,
  shiny,
  onToggleShiny,
  formPicker,
  facts,
}: {
  eyebrow: string;
  name: string;
  types: string[];
  flavor: string | null;
  formId: number;
  shiny: boolean;
  onToggleShiny: () => void;
  formPicker: ReactNode;
  facts: HeroFact[];
}) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const cry = useCry(formId);
  const spriteSize = desktop ? 240 : 200;
  const haloSize = Math.round(spriteSize * HALO_SCALE);
  const glow = (alpha: number) => typeGlow(types[0], alpha);
  const halo = backgroundGradient(
    `radial-gradient(circle closest-side, ${HALO_STOPS.map(([alpha, stop]) => `${glow(alpha)} ${stop}%`).join(', ')})`,
  );
  const wash = backgroundGradient(
    desktop
      ? `radial-gradient(ellipse 60% 90% at 16% 45%, ${glow(0.2)} 0%, ${glow(0.06)} 55%, ${glow(0)} 100%)`
      : `radial-gradient(ellipse 90% 45% at 50% 22%, ${glow(0.2)} 0%, ${glow(0.06)} 55%, ${glow(0)} 100%)`,
  );

  return (
    <View style={[styles.hero, desktop && styles.heroDesktop]} testID="pokedex-panel-data">
      <View style={[styles.wash, wash]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('settings.assets.playCry')}
        onPress={cry.play}
        disabled={!cry.available}
        style={[styles.stage, desktop && styles.stageDesktop]}>
        <View style={[styles.halo, { width: haloSize, height: haloSize }, halo]} />
        <PokemonSprite formId={formId} shiny={shiny} size={spriteSize} />
      </Pressable>
      <View style={styles.info}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <View style={styles.titleRow}>
          <Text style={[styles.name, desktop && styles.nameDesktop]} accessibilityRole="header">
            {name}
          </Text>
          <View style={styles.types}>
            {types.map((slug) => (
              <TypeBadge key={slug} slug={slug} />
            ))}
          </View>
        </View>
        {flavor ? <Text style={styles.flavor}>{flavor}</Text> : null}
        <View style={styles.actions}>
          <Button
            label={t('settings.assets.playCry')}
            variant="secondary"
            icon="volume-high"
            onPress={cry.play}
            testID="pokedex-play-cry"
          />
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: shiny }}
            onPress={onToggleShiny}
            style={[styles.shinyToggle, shiny && styles.shinyToggleActive]}
            testID="pokedex-shiny">
            <ShinyLabel label={t('boxes.pokemon.shiny')} active={shiny} />
          </Pressable>
        </View>
        {formPicker ? <View style={styles.formPicker}>{formPicker}</View> : null}
        <View style={styles.facts}>
          {facts.map((fact) => (
            <View key={fact.label} style={[styles.fact, desktop ? styles.factDesktop : styles.factMobile]}>
              <Text style={styles.factLabel} numberOfLines={1}>
                {fact.label}
              </Text>
              <Text style={styles.factValue} numberOfLines={1}>
                {fact.value}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  crumbs: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minWidth: 0,
  },
  crumb: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  crumbHovered: {
    color: colors.text,
  },
  crumbSeparator: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
    opacity: 0.6,
  },
  crumbCurrent: {
    flexShrink: 1,
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
  },
  pager: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  pagerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.input,
    maxWidth: 170,
  },
  pagerButtonRound: {
    width: 40,
    height: 40,
    minHeight: 40,
    paddingHorizontal: 0,
    paddingVertical: 0,
    justifyContent: 'center',
  },
  pagerButtonHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  pagerText: {
    alignItems: 'center',
    flexShrink: 1,
  },
  pagerLabel: {
    color: colors.text,
    fontSize: 13,
    fontFamily: fonts.bold,
    fontVariant: ['tabular-nums'],
  },
  pagerHint: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  hero: {
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  heroDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxl,
    padding: spacing.xxl,
  },
  wash: {
    ...StyleSheet.absoluteFill,
    pointerEvents: 'none',
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
  },
  stageDesktop: {
    width: 300,
  },
  halo: {
    position: 'absolute',
    borderRadius: radius.pill,
    pointerEvents: 'none',
  },
  info: {
    flex: 1,
    gap: spacing.md,
  },
  eyebrow: {
    color: colors.textMuted,
    fontFamily: fonts.medium,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.lg,
    rowGap: spacing.sm,
  },
  name: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 38,
    lineHeight: 44,
  },
  nameDesktop: {
    fontSize: 52,
    lineHeight: 60,
  },
  types: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  flavor: {
    maxWidth: 560,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  shinyToggle: {
    minHeight: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  shinyToggleActive: {
    borderColor: colors.shiny,
    backgroundColor: 'rgba(250, 204, 21, 0.12)',
  },
  formPicker: {
    maxWidth: 320,
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  fact: {
    gap: 2,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md + 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(11, 12, 17, 0.55)',
  },
  factDesktop: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 120,
  },
  factMobile: {
    flexBasis: '47%',
    flexGrow: 1,
  },
  factLabel: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  factValue: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 20,
    fontVariant: ['tabular-nums'],
  },
});
