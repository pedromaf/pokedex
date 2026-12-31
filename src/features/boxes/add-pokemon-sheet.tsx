import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { LoadingState } from '@/components/loading-state';
import { ModalCard, ModalFooter, ModalHeader, useModalLayout } from '@/components/modal-card';
import { SelectField } from '@/components/select-field';
import { TextField } from '@/components/text-field';
import { Toggle } from '@/components/toggle';
import { useHover } from '@/components/use-hover';
import { ShinyLabel } from '@/components/shiny-icon';
import { useCatalog } from '@/data/catalog';
import { useDexEntries } from '@/data/dex-entries';
import { type Form, type ReferenceData, type Species } from '@/data/reference';
import { saveGameGroups } from '@/domain/catalog';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { matchesSearch } from '@/domain/search';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { formLabel } from '@/features/dex/form-label';
import { colors, radius, spacing } from '@/theme';

type AddPokemonSheetProps = {
  visible: boolean;
  allowForm: (form: Form) => boolean;
  blockedNote: string;
  hideBlocked: boolean;
  reference: ReferenceData;
  submitting: boolean;
  onAdd: (formId: number, shiny: boolean) => void;
  onClose: () => void;
};

type Result = {
  species: Species;
  number: number;
};

const NO_DEXES: number[] = [];

export function AddPokemonSheet({
  visible,
  allowForm,
  blockedNote,
  hideBlocked,
  reference,
  submitting,
  onAdd,
  onClose,
}: AddPokemonSheetProps) {
  const { t } = useTranslation();
  const { wide, padding } = useModalLayout();
  const catalog = useCatalog();
  const [query, setQuery] = useState('');
  const [generation, setGeneration] = useState<number | null>(null);
  const [pokedexId, setPokedexId] = useState<number | null>(null);
  const [speciesId, setSpeciesId] = useState<number | null>(null);
  const [formId, setFormId] = useState<number | null>(null);
  const [shiny, setShiny] = useState(false);
  const dex = useDexEntries(pokedexId === null ? NO_DEXES : [pokedexId]);
  const columns = wide ? 6 : 3;

  const formsBySpecies = useMemo(() => {
    const grouped = new Map<number, Form[]>();
    for (const form of reference.forms.values()) {
      if (!form.isStorable) continue;
      grouped.set(form.speciesId, [...(grouped.get(form.speciesId) ?? []), form]);
    }
    for (const forms of grouped.values()) forms.sort((a, b) => a.sortOrder - b.sortOrder);
    return grouped;
  }, [reference.forms]);

  const dexOptions = useMemo(
    () =>
      saveGameGroups(catalog.data ?? []).flatMap((group) =>
        group.pokedexes.map((pokedex) => ({
          value: pokedex.id,
          label: `${group.name} · ${pokedex.name}`,
          detail: t('boxes.pokemon.generation', { number: group.generationId }),
        })),
      ),
    [catalog.data, t],
  );

  const dexEntries = pokedexId === null ? null : dex.entries;
  const results = useMemo<Result[]>(() => {
    const base: Result[] =
      pokedexId === null
        ? [...reference.species.values()]
            .sort((a, b) => a.id - b.id)
            .map((species) => ({ species, number: species.id }))
        : (dexEntries ?? []).flatMap((entry) => {
            const species = reference.species.get(entry.speciesId);
            return species ? [{ species, number: entry.entryNumber }] : [];
          });
    return base.filter(
      ({ species, number }) =>
        formsBySpecies.has(species.id) &&
        (!hideBlocked || (formsBySpecies.get(species.id) ?? []).some(allowForm)) &&
        (generation === null || species.generationId === generation) &&
        matchesSearch(query, species.name, [species.id, number]),
    );
  }, [allowForm, dexEntries, formsBySpecies, generation, hideBlocked, pokedexId, query, reference.species]);

  const loadingDex = pokedexId !== null && dex.entries === undefined;
  const forms = speciesId === null ? [] : (formsBySpecies.get(speciesId) ?? []);
  const allowed = allowForm;
  const filtered = generation !== null || pokedexId !== null;

  function reset() {
    setQuery('');
    setSpeciesId(null);
    setFormId(null);
    setShiny(false);
  }

  function close() {
    reset();
    onClose();
  }

  function chooseSpecies(id: number) {
    const all = formsBySpecies.get(id) ?? [];
    const candidates = all.filter(allowed);
    if (all.length === 1 && candidates.length === 1) {
      if (submitting) return;
      onAdd(candidates[0].id, false);
      reset();
      return;
    }
    setSpeciesId(id);
    setFormId(candidates.length === 1 ? candidates[0].id : null);
  }

  function numberLabel(result: Result) {
    return pokedexId === null
      ? `#${String(result.number).padStart(4, '0')}`
      : `#${String(result.number).padStart(3, '0')}`;
  }

  return (
    <ModalCard visible={visible} onRequestClose={close} size="lg" fillHeight testID="add-pokemon-sheet">
      {speciesId === null ? (
        <>
          <ModalHeader title={t('boxes.add.title')} onClose={close}>
            <View style={[styles.filters, wide && styles.filtersWide]}>
              <View style={wide && styles.filterSearch}>
                <TextField
                  label={t('boxes.add.search')}
                  value={query}
                  onChangeText={setQuery}
                  autoCorrect={false}
                  autoCapitalize="none"
                  autoFocus={wide}
                  returnKeyType="search"
                  onSubmitEditing={() => {
                    if (results.length > 0) chooseSpecies(results[0].species.id);
                  }}
                  testID="add-pokemon-search"
                />
              </View>
              <View style={wide && styles.filterDex}>
                <SelectField
                  label={t('boxes.add.game')}
                  value={pokedexId}
                  placeholder={t('boxes.add.allGames')}
                  options={dexOptions}
                  onChange={setPokedexId}
                  testID="add-pokemon-dex"
                />
              </View>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}>
              <Chip
                label={t('livingDex.allGenerations')}
                selected={generation === null}
                onPress={() => setGeneration(null)}
                testID="add-generation-all"
              />
              {GENERATION_NUMERALS.map((label, index) => (
                <Chip
                  key={label}
                  label={label}
                  selected={generation === index + 1}
                  onPress={() => setGeneration(generation === index + 1 ? null : index + 1)}
                  testID={`add-generation-${index + 1}`}
                />
              ))}
            </ScrollView>
            <Text style={styles.count}>
              {loadingDex ? ' ' : t('boxes.add.count', { count: results.length })}
            </Text>
          </ModalHeader>
          <FlatList
            key={columns}
            data={loadingDex ? [] : results}
            numColumns={columns}
            keyExtractor={(result) => String(result.species.id)}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={columns * 5}
            windowSize={7}
            style={styles.list}
            contentContainerStyle={{ padding: padding - spacing.xs, paddingTop: spacing.xs }}
            ListEmptyComponent={
              loadingDex ? (
                <LoadingState />
              ) : (
                <Text style={styles.empty}>
                  {t(filtered ? 'boxes.add.noFilterResults' : 'boxes.add.noResults')}
                </Text>
              )
            }
            renderItem={({ item }) => (
              <View style={{ width: `${100 / columns}%` }}>
                <SpeciesTile
                  formId={formsBySpecies.get(item.species.id)?.[0]?.id ?? item.species.id}
                  number={numberLabel(item)}
                  name={item.species.name}
                  onPress={() => chooseSpecies(item.species.id)}
                  testID={`add-species-${item.species.id}`}
                />
              </View>
            )}
          />
        </>
      ) : (
        <>
          <ModalHeader
            eyebrow={t('boxes.add.title')}
            title={reference.species.get(speciesId)?.name ?? ''}
            subtitle={t('boxes.add.chooseForm')}
            leading={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
                onPress={() => setSpeciesId(null)}
                hitSlop={8}
                style={styles.back}
                testID="add-back">
                <Text style={styles.backGlyph}>‹</Text>
              </Pressable>
            }
            onClose={close}
          />
          <ScrollView
            style={styles.list}
            contentContainerStyle={[styles.forms, { padding: padding - spacing.xs }]}>
            {forms.map((item) => {
              const enabled = allowed(item);
              return (
                <View key={item.id} style={{ width: wide ? '20%' : '33.333%' }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: formId === item.id, disabled: !enabled }}
                    disabled={!enabled}
                    onPress={() => setFormId(item.id)}
                    style={[
                      styles.tile,
                      formId === item.id && styles.tileSelected,
                      !enabled && styles.tileDisabled,
                    ]}
                    testID={`add-form-${item.id}`}>
                    <PokemonSprite formId={item.id} shiny={shiny} size={64} />
                    <Text style={styles.formName} numberOfLines={2}>
                      {formLabel(item, t)}
                    </Text>
                    {!enabled ? <Text style={styles.formNote}>{blockedNote}</Text> : null}
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
          <ModalFooter>
            <View style={styles.shinyRow}>
              <ShinyLabel label={t('boxes.pokemon.shiny')} active={shiny} />
              <Toggle
                value={shiny}
                onValueChange={setShiny}
                color={colors.shiny}
                accessibilityLabel={t('boxes.pokemon.shiny')}
              />
            </View>
            <Button
              label={t('boxes.add.confirm')}
              disabled={formId === null || submitting}
              onPress={() => {
                if (formId === null) return;
                onAdd(formId, shiny);
                reset();
              }}
              testID="add-confirm"
            />
          </ModalFooter>
        </>
      )}
    </ModalCard>
  );
}

type SpeciesTileProps = {
  formId: number;
  number: string;
  name: string;
  onPress: () => void;
  testID: string;
};

function SpeciesTile({ formId, number, name, onPress, testID }: SpeciesTileProps) {
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${number} ${name}`}
      onPress={onPress}
      {...hoverProps}
      style={({ pressed }) => [styles.tile, hovered && styles.tileHovered, pressed && styles.pressed]}
      testID={testID}>
      <PokemonSprite formId={formId} size={56} />
      <Text style={styles.number}>{number}</Text>
      <Text style={styles.speciesName} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  filters: {
    gap: spacing.md,
  },
  filtersWide: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  filterSearch: {
    flex: 3,
  },
  filterDex: {
    flex: 2,
  },
  chips: {
    gap: spacing.xs,
  },
  count: {
    color: colors.textMuted,
    fontSize: 12,
  },
  list: {
    flex: 1,
  },
  empty: {
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  tile: {
    margin: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    gap: 2,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tileHovered: {
    borderColor: colors.border,
    backgroundColor: colors.border,
  },
  tileSelected: {
    borderColor: colors.accent,
  },
  tileDisabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
  number: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  speciesName: {
    color: colors.text,
    fontWeight: '600',
    fontSize: 13,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  backGlyph: {
    color: colors.text,
    fontSize: 22,
    lineHeight: 24,
  },
  forms: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  formName: {
    color: colors.text,
    fontSize: 12,
    textAlign: 'center',
  },
  formNote: {
    color: colors.textMuted,
    fontSize: 10,
    textAlign: 'center',
  },
  shinyRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
