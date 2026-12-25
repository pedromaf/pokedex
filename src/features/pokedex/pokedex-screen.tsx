import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { LoadError } from '@/components/load-error';
import { LoadingState } from '@/components/loading-state';
import { Screen } from '@/components/screen';
import { SearchField } from '@/components/search-field';
import { useHover } from '@/components/use-hover';
import { useReferenceData } from '@/data/reference';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { matchesSearch } from '@/domain/search';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { colors, radius, spacing, useLayout } from '@/theme';

const TILE_MIN_WIDTH = 112;
const TILE_MIN_WIDTH_DESKTOP = 132;

export function nationalLabel(speciesId: number): string {
  return `#${String(speciesId).padStart(4, '0')}`;
}

export function PokedexScreen() {
  const { t } = useTranslation();
  const { desktop, contentWidth } = useLayout();
  const reference = useReferenceData();
  const [query, setQuery] = useState('');
  const [generation, setGeneration] = useState<number | null>(null);
  const columns = Math.max(3, Math.floor(contentWidth / (desktop ? TILE_MIN_WIDTH_DESKTOP : TILE_MIN_WIDTH)));

  const defaultForms = useMemo(() => {
    const map = new Map<number, number>();
    for (const form of reference.data?.forms.values() ?? []) {
      if (form.isDefault && !map.has(form.speciesId)) map.set(form.speciesId, form.id);
    }
    return map;
  }, [reference.data]);

  const visible = useMemo(
    () =>
      [...(reference.data?.species.values() ?? [])]
        .filter((species) => generation === null || species.generationId === generation)
        .filter((species) => matchesSearch(query, species.name, [species.id]))
        .sort((a, b) => a.id - b.id),
    [reference.data, generation, query],
  );

  if (reference.error)
    return (
      <Screen title={t('tabs.pokedex')}>
        <LoadError />
      </Screen>
    );
  if (!reference.data)
    return (
      <Screen title={t('tabs.pokedex')}>
        <LoadingState />
      </Screen>
    );

  return (
    <Screen title={t('tabs.pokedex')}>
      <View style={styles.container}>
        <View style={[styles.controls, desktop && styles.controlsDesktop]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipRow}
            contentContainerStyle={styles.chips}>
            <Chip
              label={t('livingDex.allGenerations')}
              selected={generation === null}
              onPress={() => setGeneration(null)}
              testID="pokedex-generation-all"
            />
            {GENERATION_NUMERALS.map((label, index) => (
              <Chip
                key={label}
                label={label}
                selected={generation === index + 1}
                onPress={() => setGeneration(generation === index + 1 ? null : index + 1)}
                testID={`pokedex-generation-${index + 1}`}
              />
            ))}
          </ScrollView>
          <View style={desktop ? styles.search : null}>
            <SearchField
              value={query}
              onChangeText={setQuery}
              placeholder={t('pokedex.search')}
              clearLabel={t('common.clear')}
              shortcut
              testID="pokedex-search"
            />
          </View>
        </View>
        <Text style={styles.count}>{t('pokedex.count', { count: visible.length })}</Text>
        <FlatList
          key={columns}
          data={visible}
          numColumns={columns}
          keyExtractor={(species) => String(species.id)}
          contentContainerStyle={styles.grid}
          initialNumToRender={columns * 6}
          windowSize={7}
          ListEmptyComponent={<EmptyState message={t('pokedex.noResults')} />}
          renderItem={({ item }) => (
            <View style={{ width: `${100 / columns}%` }}>
              <SpeciesTile
                speciesId={item.id}
                formId={defaultForms.get(item.id) ?? item.id}
                name={item.name}
              />
            </View>
          )}
        />
      </View>
    </Screen>
  );
}

const SpeciesTile = memo(function SpeciesTile({
  speciesId,
  formId,
  name,
}: {
  speciesId: number;
  formId: number;
  name: string;
}) {
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${nationalLabel(speciesId)} ${name}`}
      onPress={() => router.push({ pathname: '/pokedex/detail', params: { id: String(speciesId) } })}
      {...hoverProps}
      style={({ pressed }) => [styles.tile, hovered && styles.tileHovered, pressed && styles.pressed]}
      testID={`pokedex-species-${speciesId}`}>
      <PokemonSprite formId={formId} size={72} />
      <Text style={styles.number}>{nationalLabel(speciesId)}</Text>
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.sm,
  },
  controls: {
    gap: spacing.sm,
  },
  controlsDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipRow: {
    flexGrow: 0,
    flexShrink: 1,
  },
  chips: {
    gap: spacing.xs,
  },
  search: {
    width: 320,
  },
  count: {
    color: colors.textMuted,
    fontSize: 12,
  },
  grid: {
    paddingBottom: spacing.xxl,
  },
  tile: {
    margin: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    gap: 2,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tileHovered: {
    borderColor: colors.textMuted,
    backgroundColor: colors.surfaceRaised,
  },
  pressed: {
    opacity: 0.7,
  },
  number: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  name: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
});
