import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { Toggle } from '@/components/toggle';
import { type Form, type ReferenceData } from '@/data/reference';
import { matchesSearch } from '@/domain/search';
import { type StorageKind } from '@/domain/transfer';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { formLabel } from '@/features/dex/form-label';
import { colors, radius, spacing, useLayout } from '@/theme';

type AddPokemonSheetProps = {
  visible: boolean;
  storageKind: StorageKind;
  reference: ReferenceData;
  submitting: boolean;
  onAdd: (formId: number, shiny: boolean) => void;
  onClose: () => void;
};

export function AddPokemonSheet({
  visible,
  storageKind,
  reference,
  submitting,
  onAdd,
  onClose,
}: AddPokemonSheetProps) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const [query, setQuery] = useState('');
  const [speciesId, setSpeciesId] = useState<number | null>(null);
  const [formId, setFormId] = useState<number | null>(null);
  const [shiny, setShiny] = useState(false);

  const formsBySpecies = useMemo(() => {
    const grouped = new Map<number, Form[]>();
    for (const form of reference.forms.values()) {
      if (!form.isStorable) continue;
      grouped.set(form.speciesId, [...(grouped.get(form.speciesId) ?? []), form]);
    }
    for (const forms of grouped.values()) forms.sort((a, b) => a.sortOrder - b.sortOrder);
    return grouped;
  }, [reference.forms]);

  const species = useMemo(() => {
    return [...reference.species.values()]
      .filter((entry) => formsBySpecies.has(entry.id) && matchesSearch(query, entry.name, [entry.id]))
      .sort((a, b) => a.id - b.id);
  }, [formsBySpecies, query, reference.species]);

  const forms = speciesId === null ? [] : (formsBySpecies.get(speciesId) ?? []);
  const allowed = (form: Form) => storageKind === 'home' || form.bankCompatible;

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
    const candidates = (formsBySpecies.get(id) ?? []).filter(allowed);
    setSpeciesId(id);
    setFormId(candidates.length === 1 ? candidates[0].id : null);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => undefined} testID="add-pokemon-sheet">
          <View style={styles.header}>
            <Text style={styles.title}>{t('boxes.add.title')}</Text>
            <Pressable accessibilityRole="button" onPress={close} hitSlop={12}>
              <Text style={styles.close}>{t('common.close')}</Text>
            </Pressable>
          </View>
          {speciesId === null ? (
            <>
              <TextField
                label={t('boxes.add.search')}
                value={query}
                onChangeText={setQuery}
                autoCorrect={false}
                autoCapitalize="none"
                autoFocus={desktop}
                returnKeyType="search"
                onSubmitEditing={() => {
                  if (species.length > 0) chooseSpecies(species[0].id);
                }}
                testID="add-pokemon-search"
              />
              <FlatList
                data={species}
                keyExtractor={(entry) => String(entry.id)}
                keyboardShouldPersistTaps="handled"
                initialNumToRender={12}
                ListEmptyComponent={<Text style={styles.empty}>{t('boxes.add.noResults')}</Text>}
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => chooseSpecies(item.id)}
                    style={({ pressed }) => [styles.speciesRow, pressed && styles.pressed]}
                    testID={`add-species-${item.id}`}>
                    <PokemonSprite formId={formsBySpecies.get(item.id)?.[0]?.id ?? item.id} size={40} />
                    <Text style={styles.number}>#{String(item.id).padStart(4, '0')}</Text>
                    <Text style={styles.speciesName}>{item.name}</Text>
                  </Pressable>
                )}
              />
            </>
          ) : (
            <>
              <Pressable accessibilityRole="button" onPress={() => setSpeciesId(null)} testID="add-back">
                <Text style={styles.back}>‹ {reference.species.get(speciesId)?.name}</Text>
              </Pressable>
              <Text style={styles.subtitle}>{t('boxes.add.chooseForm')}</Text>
              <FlatList
                data={forms}
                keyExtractor={(form) => String(form.id)}
                numColumns={3}
                renderItem={({ item }) => {
                  const enabled = allowed(item);
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: formId === item.id, disabled: !enabled }}
                      disabled={!enabled}
                      onPress={() => setFormId(item.id)}
                      style={[
                        styles.form,
                        formId === item.id && styles.formSelected,
                        !enabled && styles.formDisabled,
                      ]}
                      testID={`add-form-${item.id}`}>
                      <PokemonSprite formId={item.id} shiny={shiny} size={56} />
                      <Text style={styles.formName} numberOfLines={2}>
                        {formLabel(item, t)}
                      </Text>
                      {!enabled ? <Text style={styles.formNote}>{t('boxes.add.notInBank')}</Text> : null}
                    </Pressable>
                  );
                }}
              />
              <View style={styles.shinyRow}>
                <Text style={[styles.shinyLabel, shiny && styles.shinyOn]}>★ {t('boxes.pokemon.shiny')}</Text>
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
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    height: '85%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  close: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  speciesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  number: {
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
    width: 52,
  },
  speciesName: {
    color: colors.text,
    fontWeight: '600',
  },
  back: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textMuted,
  },
  empty: {
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  form: {
    flex: 1,
    margin: 4,
    padding: spacing.sm,
    alignItems: 'center',
    gap: 2,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  formSelected: {
    borderColor: colors.accent,
  },
  formDisabled: {
    opacity: 0.4,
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shinyLabel: {
    color: colors.textMuted,
  },
  shinyOn: {
    color: colors.shiny,
  },
});
