import { router } from 'expo-router';
import { type ComponentRef, type ReactNode, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { LoadError } from '@/components/load-error';
import { LoadingState } from '@/components/loading-state';
import { Screen } from '@/components/screen';
import { SelectField } from '@/components/select-field';
import { useAssetManifest } from '@/data/assets/use-asset-manifest';
import { usePokedataCommon, usePokedataSpecies } from '@/data/pokedata';
import { type ReferenceData, useReferenceData } from '@/data/reference';
import { type PokedataPokemon } from '@/domain/pokedata';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { spacing, useLayout } from '@/theme';

import { entryGenerations } from './detail-data';
import { DetailHeader, DetailHero } from './detail-hero';
import { DetailNav } from './detail-nav';
import { EntriesSection, OverviewSection, StatsSection, statTotal } from './detail-sections';
import { EvolutionSection } from './evolution-panel';
import { LocationsSection } from './locations-panel';
import { MovesSection } from './moves-panel';
import { nationalLabel } from './pokedex-screen';

type Props = { speciesId: number; pokemonId: number | null; formSlug?: string | null };

type SectionKey = 'overview' | 'stats' | 'evolution' | 'moves' | 'locations' | 'entries';

const POKEMON_SECTIONS: SectionKey[] = ['overview', 'stats', 'evolution', 'moves', 'locations', 'entries'];
const SPECIES_SECTIONS: SectionKey[] = ['evolution', 'entries'];
const SELECT_SETTLE_MS = 900;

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
  const { t, i18n } = useTranslation();
  const { desktop, padding } = useLayout();
  const reference = useReferenceData();
  const common = usePokedataCommon();
  const valid = Number.isInteger(speciesId) && speciesId > 0;
  const details = usePokedataSpecies(valid ? speciesId : null);
  const [shiny, setShiny] = useState(false);
  const [active, setActive] = useState<SectionKey>('overview');
  const forms = useVarietyForms(reference.data, speciesId);
  const { data: manifest } = useAssetManifest();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef(new Map<SectionKey, number>());
  const navHeight = useRef(0);
  const selectedAt = useRef(0);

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
  const commonData = common.data;
  const referenceData = reference.data;
  const pokemon: PokedataPokemon | undefined =
    data.pokemon.find((entry) => entry.id === pokemonId) ??
    data.pokemon.find((entry) => formSlug !== null && entry.slug === formSlug) ??
    data.pokemon[0];
  const label = (entry: PokedataPokemon) => {
    if (entry.isDefault) return t('pokedex.defaultForm');
    const formId = forms.bySlug.get(entry.slug);
    const formName = formId !== undefined ? referenceData.forms.get(formId)?.formName : null;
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
  const neighbor = (id: number) => {
    const entry = referenceData.species.get(id);
    return entry ? { id, label: nationalLabel(id), name: entry.name } : null;
  };
  const open = (id: number) => router.replace({ pathname: '/pokedex/detail', params: { id: String(id) } });
  const number = (value: number) =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(value);
  const flavor = entryGenerations(data.flavor, commonData)[0]?.entries[0]?.text ?? null;
  const keys = pokemon ? POKEMON_SECTIONS : SPECIES_SECTIONS;
  const current = keys.includes(active) ? active : keys[0];

  const sectionTop = (key: SectionKey) => (event: LayoutChangeEvent) => {
    offsets.current.set(key, event.nativeEvent.layout.y);
  };
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (event.timeStamp - selectedAt.current < SELECT_SETTLE_MS) return;
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const anchor = contentOffset.y + navHeight.current + spacing.xxl + spacing.lg;
    let next = keys[0];
    for (const key of keys) {
      const top = offsets.current.get(key);
      if (top !== undefined && top <= anchor) next = key;
    }
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 2) next = keys[keys.length - 1];
    setActive(next);
  };
  const select = (key: SectionKey, timeStamp: number) => {
    selectedAt.current = timeStamp;
    setActive(key);
    const top = offsets.current.get(key) ?? 0;
    scrollRef.current?.scrollTo({
      y: Math.max(0, top + spacing.xxl - navHeight.current - spacing.lg),
      animated: true,
    });
  };

  const render = (key: SectionKey): ReactNode => {
    if (key === 'overview' && pokemon)
      return (
        <OverviewSection
          species={data}
          pokemon={pokemon}
          common={commonData}
          reference={referenceData}
          nationalLabel={nationalLabel(speciesId)}
        />
      );
    if (key === 'stats' && pokemon) return <StatsSection pokemon={pokemon} common={commonData} />;
    if (key === 'evolution')
      return (
        <EvolutionSection
          species={data}
          pokemonId={pokemon && !pokemon.isDefault ? pokemon.id : null}
          common={commonData}
          reference={referenceData}
          horizontal={desktop}
        />
      );
    if (key === 'moves' && pokemon)
      return <MovesSection key={`moves-${pokemon.id}`} pokemon={pokemon} common={commonData} />;
    if (key === 'locations' && pokemon)
      return <LocationsSection key={`locations-${pokemon.id}`} pokemon={pokemon} common={commonData} />;
    if (key === 'entries') return <EntriesSection species={data} common={commonData} />;
    return null;
  };

  return (
    <Screen title={name} documentTitle={name} flush>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        stickyHeaderIndices={[1]}
        onScroll={handleScroll}
        scrollEventThrottle={32}>
        <View style={[styles.top, { padding, paddingBottom: spacing.xl }]}>
          <DetailHeader
            name={name}
            previous={neighbor(speciesId - 1)}
            next={neighbor(speciesId + 1)}
            onOpen={open}
          />
          <DetailHero
            eyebrow={[nationalLabel(speciesId), data.genus].filter(Boolean).join(' · ')}
            name={name}
            types={(pokemon?.types ?? []).map((typeId) => commonData.types[typeId]?.slug ?? '')}
            flavor={flavor}
            formId={spriteFormId}
            shiny={shiny}
            onToggleShiny={() => setShiny((value) => !value)}
            formPicker={formPicker}
            facts={
              pokemon
                ? [
                    { label: t('pokedex.fields.height'), value: `${number(pokemon.height / 10)} m` },
                    { label: t('pokedex.fields.weight'), value: `${number(pokemon.weight / 10)} kg` },
                    { label: t('pokedex.fields.baseStatTotal'), value: String(statTotal(pokemon)) },
                    { label: t('pokedex.fields.catchRate'), value: String(data.captureRate) },
                  ]
                : []
            }
          />
        </View>
        <DetailNav
          items={keys.map((key) => ({ key, label: t(`pokedex.nav.${key}`) }))}
          active={current}
          onSelect={select}
          padding={padding}
          onLayout={(event) => {
            navHeight.current = event.nativeEvent.layout.height;
          }}
        />
        {keys.map((key) => (
          <View
            key={key}
            onLayout={sectionTop(key)}
            style={[styles.section, { paddingHorizontal: padding }]}
            testID={`pokedex-section-${key}`}>
            {render(key)}
          </View>
        ))}
        <View style={{ height: padding * 2 }} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  top: {
    gap: spacing.xl,
  },
  section: {
    paddingTop: spacing.xxl,
  },
});
