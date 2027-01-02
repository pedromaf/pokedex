import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ModalBody, ModalCard, ModalHeader, useModalLayout } from '@/components/modal-card';
import { SegmentedControl } from '@/components/segmented-control';
import { usePreferences } from '@/data/preferences';
import { type Form } from '@/data/reference';
import {
  type DexEntry,
  type DexMode,
  type DexStatus,
  type FormProgress,
  modeStatus,
  type ProgressMap,
  withModeStatus,
} from '@/domain/dex';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { openPokedexDetail, PokedexLink } from '@/features/pokedex/pokedex-link';
import { colors, radius, spacing } from '@/theme';

import { formLabel } from './form-label';

type SheetProps = {
  entry: DexEntry | null;
  speciesName: string;
  forms: ReadonlyMap<number, Form>;
  progress: ProgressMap;
  mode: DexMode;
  readOnly?: boolean;
  onChange: (formId: number, progress: FormProgress | null) => void;
  onCatchAll: (formIds: number[]) => void;
  onClose: () => void;
  onSearchSpecies?: (speciesId: number) => void;
  onSearchForm?: (formId: number) => void;
};

type StatusOption = DexStatus | 'none';

export function SpeciesFormsSheet({
  entry,
  speciesName,
  forms,
  progress,
  mode,
  readOnly = false,
  onChange,
  onCatchAll,
  onClose,
  onSearchSpecies,
  onSearchForm,
}: SheetProps) {
  const { t } = useTranslation();
  const { wide } = useModalLayout();
  const uncaught =
    entry?.formIds.filter((formId) => modeStatus(progress.get(formId), mode) !== 'caught') ?? [];

  return (
    <ModalCard
      visible={entry !== null}
      onRequestClose={onClose}
      size={entry && entry.formIds.length > 1 ? 'lg' : 'md'}
      testID="species-forms-sheet">
      {entry ? (
        <>
          <ModalHeader
            eyebrow={`#${String(entry.entryNumber).padStart(3, '0')}`}
            title={speciesName}
            subtitle={
              <PokedexLink
                onPress={() => {
                  onClose();
                  openPokedexDetail(entry.speciesId);
                }}
                testID="species-forms-pokedex"
              />
            }
            onClose={onClose}
            closeTestID="species-forms-close">
            {entry.formIds.length > 2 && !readOnly ? (
              <View style={styles.bulk}>
                <Button
                  label={t('dex.catchAll')}
                  variant="secondary"
                  disabled={uncaught.length === 0}
                  onPress={() => onCatchAll(uncaught)}
                  testID="species-forms-catch-all"
                />
              </View>
            ) : null}
            {onSearchSpecies ? (
              <View style={styles.bulk}>
                <Button
                  label={t('dex.searchSpecies')}
                  variant="secondary"
                  onPress={() => onSearchSpecies(entry.speciesId)}
                  testID="species-forms-search-species"
                />
              </View>
            ) : null}
          </ModalHeader>
          <AutoCry formId={entry.formIds[0]} />
          <ModalBody contentContainerStyle={wide && entry.formIds.length > 1 && styles.grid}>
            {entry.formIds.map((formId) => {
              const form = forms.get(formId);
              if (!form) return null;
              return (
                <View key={formId} style={wide && entry.formIds.length > 1 && styles.gridItem}>
                  <FormRow
                    form={form}
                    progress={progress.get(formId)}
                    mode={mode}
                    readOnly={readOnly}
                    onChange={(next) => onChange(formId, next)}
                    onSearch={onSearchForm ? () => onSearchForm(formId) : undefined}
                  />
                </View>
              );
            })}
          </ModalBody>
        </>
      ) : null}
    </ModalCard>
  );
}

function AutoCry({ formId }: { formId: number }) {
  const { playCryOnOpen } = usePreferences();
  const { play } = useCry(formId);

  useEffect(() => {
    if (playCryOnOpen) play();
  }, [playCryOnOpen, play]);

  return null;
}

type FormRowProps = {
  form: Form;
  progress: FormProgress | undefined;
  mode: DexMode;
  readOnly: boolean;
  onChange: (progress: FormProgress | null) => void;
  onSearch?: () => void;
};

function FormRow({ form, progress, mode, readOnly, onChange, onSearch }: FormRowProps) {
  const { t } = useTranslation();
  const { play } = useCry(form.id);
  const status: StatusOption = modeStatus(progress, mode) ?? 'none';

  return (
    <View style={styles.row} testID={`form-row-${form.id}`}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('settings.assets.playCry')} onPress={play}>
        <PokemonSprite formId={form.id} shiny={mode === 'shiny'} size={64} />
      </Pressable>
      <View style={styles.rowBody}>
        <Text style={styles.formName}>{formLabel(form, t)}</Text>
        {readOnly ? (
          <Text style={[styles.boxed, status === 'caught' && styles.boxedCaught]}>
            {t(status === 'caught' ? 'dex.boxed.in' : 'dex.boxed.out')}
          </Text>
        ) : (
          <SegmentedControl<StatusOption>
            options={[
              { value: 'none', label: t('dex.status.none') },
              { value: 'seen', label: t('dex.status.seen') },
              { value: 'caught', label: t('dex.status.caught') },
            ]}
            value={status}
            onChange={(value) => onChange(withModeStatus(progress, mode, value === 'none' ? null : value))}
          />
        )}
      </View>
      {readOnly && status === 'caught' && onSearch ? (
        <Button
          label={t('dex.searchForm')}
          variant="secondary"
          onPress={onSearch}
          testID={`form-search-${form.id}`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  boxed: {
    color: colors.textMuted,
    fontSize: 13,
  },
  boxedCaught: {
    color: colors.caught,
  },
  bulk: {
    flexDirection: 'row',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    flexBasis: '48%',
    flexGrow: 1,
  },
  row: {
    flexGrow: 1,
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  rowBody: {
    flex: 1,
    gap: spacing.sm,
  },
  formName: {
    color: colors.text,
    fontWeight: '600',
  },
});
