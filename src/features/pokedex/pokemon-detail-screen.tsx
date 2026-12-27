import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { LoadError } from '@/components/load-error';
import { LoadingState } from '@/components/loading-state';
import { Screen } from '@/components/screen';
import { SelectField } from '@/components/select-field';
import { ShinyLabel } from '@/components/shiny-icon';
import { useHover } from '@/components/use-hover';
import { useAssetManifest } from '@/data/assets/use-asset-manifest';
import { usePokedataCommon, usePokedataSpecies } from '@/data/pokedata';
import { type ReferenceData, useReferenceData } from '@/data/reference';
import { type PokedataPokemon } from '@/domain/pokedata';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';
import { typeColor, typeGlow } from '@/theme/type-colors';

import {
  BreedingPanel,
  DefensesPanel,
  DexDataPanel,
  EntriesPanel,
  NoData,
  Panel,
  StatsPanel,
  TrainingPanel,
} from './detail-panels';
import { EvolutionPanel } from './evolution-panel';
import { LocationsPanel } from './locations-panel';
import { MovesPanel } from './moves-panel';
import { nationalLabel } from './pokedex-screen';
import { TypeBadge } from './type-badge';

type Props = { speciesId: number; pokemonId: number | null; formSlug?: string | null };

function titleCase(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

function useVarietyForms(reference: ReferenceData | undefined, speciesId: number) {
  return useMemo(() => {
    const bySlug = new Map<string, number>();
    let fallback: number | null = null;
    for (const form of reference?.forms.values() ?? []) {
      if (form.speciesId !== speciesId) continue;
      if (form.isDefault && fallback === null) fallback = form.id;
      if (!bySlug.has(form.slug)) bySlug.set(form.slug, form.id);
    }
    return { bySlug, fallback };
  }, [reference, speciesId]);
}

export function PokemonDetailScreen({ speciesId, pokemonId, formSlug = null }: Props) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const reference = useReferenceData();
  const common = usePokedataCommon();
  const valid = Number.isInteger(speciesId) && speciesId > 0;
  const details = usePokedataSpecies(valid ? speciesId : null);
  const [shiny, setShiny] = useState(false);
  const forms = useVarietyForms(reference.data, speciesId);
  const { data: manifest } = useAssetManifest();

  const species = reference.data?.species.get(speciesId);
  const name = species?.name ?? '';

  if (reference.error || common.error || details.error)
    return (
      <Screen title={t('tabs.pokedex')} backTo="/pokedex">
        <LoadError />
      </Screen>
    );
  if (manifest && !manifest.pokedata)
    return (
      <Screen title={name || t('tabs.pokedex')} backTo="/pokedex">
        <EmptyState message={t('pokedex.noData')} />
      </Screen>
    );
  if (!reference.data || (valid && species && (!common.data || !details.data)))
    return (
      <Screen title={name || t('tabs.pokedex')} backTo="/pokedex">
        <LoadingState />
      </Screen>
    );
  if (!species || !common.data || !details.data)
    return (
      <Screen title={t('tabs.pokedex')} backTo="/pokedex">
        <EmptyState message={t('pokedex.notFound')} />
      </Screen>
    );

  const data = details.data;
  const pokemon =
    data.pokemon.find((entry) => entry.id === pokemonId) ??
    data.pokemon.find((entry) => formSlug !== null && entry.slug === formSlug) ??
    data.pokemon[0];
  const label = (entry: PokedataPokemon) => {
    if (entry.isDefault) return t('pokedex.defaultForm');
    const formId = forms.bySlug.get(entry.slug);
    const formName = formId !== undefined ? reference.data?.forms.get(formId)?.formName : null;
    return formName ?? titleCase(entry.slug.replace(`${species.slug}-`, ''));
  };
  const varietyFormId = pokemon ? forms.bySlug.get(pokemon.slug) : undefined;
  const spriteFormId =
    (varietyFormId !== undefined && manifest?.forms[String(varietyFormId)]?.sprite ? varietyFormId : null) ??
    forms.fallback ??
    speciesId;
  const formPicker =
    data.pokemon.length > 1 ? (
      <SelectField
        label={t('pokedex.form')}
        value={pokemon?.id ?? null}
        placeholder={t('pokedex.form')}
        clearable={false}
        options={data.pokemon.map((entry) => {
          const formId = forms.bySlug.get(entry.slug);
          return {
            value: entry.id,
            label: label(entry),
            icon:
              formId !== undefined && manifest?.forms[String(formId)]?.sprite ? (
                <PokemonSprite formId={formId} size={32} />
              ) : undefined,
          };
        })}
        onChange={(value) => {
          const entry = data.pokemon.find((candidate) => candidate.id === value);
          router.setParams({
            pokemon: !entry || entry.isDefault ? undefined : String(entry.id),
            form: undefined,
          });
        }}
        testID="pokedex-form-select"
      />
    ) : null;
  const previous = reference.data.species.get(speciesId - 1);
  const next = reference.data.species.get(speciesId + 1);
  const open = (id: number) => router.replace({ pathname: '/pokedex/detail', params: { id: String(id) } });

  return (
    <Screen
      title={name}
      documentTitle={name}
      subtitle={[nationalLabel(speciesId), data.genus].filter(Boolean).join(' · ')}
      backTo="/pokedex"
      scroll
      actions={
        <View style={styles.pager}>
          {previous ? (
            <PagerButton
              label={nationalLabel(previous.id)}
              direction="previous"
              hint={previous.name}
              onPress={() => open(previous.id)}
              testID="pokedex-previous"
            />
          ) : null}
          {next ? (
            <PagerButton
              label={nationalLabel(next.id)}
              direction="next"
              hint={next.name}
              onPress={() => open(next.id)}
              testID="pokedex-next"
            />
          ) : null}
        </View>
      }>
      <View style={styles.content}>
        {pokemon ? (
          <>
            <View style={[styles.row, !desktop && styles.column]}>
              <Hero
                formId={spriteFormId}
                shiny={shiny}
                onToggleShiny={() => setShiny((value) => !value)}
                types={pokemon.types.map((typeId) => common.data.types[typeId]?.slug ?? '')}
                wide={desktop}
                formPicker={formPicker}
              />
              <View style={styles.main}>
                <DexDataPanel
                  species={data}
                  pokemon={pokemon}
                  common={common.data}
                  reference={reference.data}
                  nationalLabel={nationalLabel(speciesId)}
                />
              </View>
              <View style={[styles.side, desktop && styles.sideDesktop]}>
                <TrainingPanel species={data} pokemon={pokemon} />
                <BreedingPanel species={data} />
              </View>
            </View>
            <View style={[styles.row, !desktop && styles.column]}>
              <View style={styles.half}>
                <StatsPanel pokemon={pokemon} />
              </View>
              <View style={styles.half}>
                <DefensesPanel pokemon={pokemon} common={common.data} />
              </View>
            </View>
          </>
        ) : (
          <Panel title={t('pokedex.sections.dexData')}>
            <NoData />
          </Panel>
        )}
        <EvolutionPanel species={data} common={common.data} reference={reference.data} horizontal={desktop} />
        {pokemon ? <MovesPanel key={`moves-${pokemon.id}`} pokemon={pokemon} common={common.data} /> : null}
        {pokemon ? <LocationsPanel key={pokemon.id} pokemon={pokemon} common={common.data} /> : null}
        <EntriesPanel species={data} common={common.data} />
      </View>
    </Screen>
  );
}

function Hero({
  formId,
  shiny,
  onToggleShiny,
  types,
  wide,
  formPicker,
}: {
  formId: number;
  shiny: boolean;
  onToggleShiny: () => void;
  types: string[];
  wide: boolean;
  formPicker: ReactNode;
}) {
  const { t } = useTranslation();
  const cry = useCry(formId);
  const tint = typeColor(types[0]);
  const spriteSize = wide ? 200 : 168;
  const haloSize = Math.round(spriteSize * HALO_SCALE);
  const gradient = `radial-gradient(circle closest-side, ${HALO_STOPS.map(([alpha, stop]) => `${typeGlow(types[0], alpha)} ${stop}%`).join(', ')})`;
  const haloImage = (
    Platform.OS === 'web' ? { backgroundImage: gradient } : { experimental_backgroundImage: gradient }
  ) as ViewStyle;

  return (
    <View style={[styles.hero, wide && styles.heroWide]}>
      <View style={[styles.heroTint, { backgroundColor: tint }]} />
      {formPicker ? <View style={styles.formPicker}>{formPicker}</View> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('settings.assets.playCry')}
        onPress={cry.play}
        disabled={!cry.available}
        style={styles.stage}>
        <View style={[styles.halo, { width: haloSize, height: haloSize }, haloImage]} />
        <PokemonSprite formId={formId} shiny={shiny} size={spriteSize} />
      </Pressable>
      <View style={styles.heroTypes}>
        {types.map((slug) => (
          <TypeBadge key={slug} slug={slug} />
        ))}
      </View>
      <View style={styles.heroActions}>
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
    </View>
  );
}

function PagerButton({
  label,
  hint,
  direction,
  onPress,
  testID,
}: {
  label: string;
  hint: string;
  direction: 'previous' | 'next';
  onPress: () => void;
  testID: string;
}) {
  const { hovered, hoverProps } = useHover();
  const { desktop } = useLayout();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${label} ${hint}`}
      onPress={onPress}
      {...hoverProps}
      style={[styles.pagerButton, !desktop && styles.pagerButtonRound, hovered && styles.pagerButtonHovered]}
      testID={testID}>
      {direction === 'previous' ? (
        <MaterialCommunityIcons name="chevron-left" size={desktop ? 18 : 22} color={colors.textMuted} />
      ) : null}
      {desktop ? (
        <View style={styles.pagerText}>
          <Text style={styles.pagerLabel}>{label}</Text>
          <Text style={styles.pagerHint} numberOfLines={1}>
            {hint}
          </Text>
        </View>
      ) : null}
      {direction === 'next' ? (
        <MaterialCommunityIcons name="chevron-right" size={desktop ? 18 : 22} color={colors.textMuted} />
      ) : null}
    </Pressable>
  );
}

const HALO_SCALE = 1.5;
const HALO_STOPS = [
  [0.42, 0],
  [0.26, 28],
  [0.12, 58],
  [0.04, 82],
  [0, 100],
] as const;

const styles = StyleSheet.create({
  content: {
    gap: spacing.xl,
    paddingTop: spacing.sm,
  },
  formPicker: {
    alignSelf: 'stretch',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'stretch',
  },
  column: {
    flexDirection: 'column',
  },
  main: {
    flex: 1.3,
  },
  side: {
    gap: spacing.lg,
  },
  sideDesktop: {
    flex: 1,
    alignSelf: 'flex-start',
  },
  half: {
    flex: 1,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  heroTint: {
    ...StyleSheet.absoluteFill,
    opacity: 0.08,
    pointerEvents: 'none',
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    borderRadius: radius.pill,
    pointerEvents: 'none',
  },
  heroWide: {
    width: 280,
    alignSelf: 'flex-start',
    marginTop: 35,
  },
  heroTypes: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.xs,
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
  pager: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  pagerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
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
});
