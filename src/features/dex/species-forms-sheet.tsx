import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ModalBody, ModalCard, ModalHeader, useModalLayout } from '@/components/modal-card';
import { SegmentedControl } from '@/components/segmented-control';
import { Toggle } from '@/components/toggle';
import { ShinyLabel } from '@/components/shiny-icon';
import { usePreferences } from '@/data/preferences';
import { type Form } from '@/data/reference';
import { type DexEntry, type DexStatus, type FormProgress, type ProgressMap, withShiny } from '@/domain/dex';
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
  onChange: (formId: number, progress: FormProgress | null) => void;
  onCatchAll: (formIds: number[]) => void;
  onClose: () => void;
};

type StatusOption = DexStatus | 'none';

export function SpeciesFormsSheet({
  entry,
  speciesName,
  forms,
  progress,
  onChange,
  onCatchAll,
  onClose,
}: SheetProps) {
  const { t } = useTranslation();
  const { wide } = useModalLayout();
  const uncaught = entry?.formIds.filter((formId) => progress.get(formId)?.status !== 'caught') ?? [];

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
            {entry.formIds.length > 2 ? (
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
                    onChange={(next) => onChange(formId, next)}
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
  onChange: (progress: FormProgress | null) => void;
};

function FormRow({ form, progress, onChange }: FormRowProps) {
  const { t } = useTranslation();
  const { play } = useCry(form.id);
  const status: StatusOption = progress?.status ?? 'none';
  const shiny = progress?.shinyCaught ?? false;

  return (
    <View style={styles.row} testID={`form-row-${form.id}`}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('settings.assets.playCry')} onPress={play}>
        <PokemonSprite formId={form.id} shiny={shiny} size={64} />
      </Pressable>
      <View style={styles.rowBody}>
        <Text style={styles.formName}>{formLabel(form, t)}</Text>
        <SegmentedControl<StatusOption>
          options={[
            { value: 'none', label: t('dex.status.none') },
            { value: 'seen', label: t('dex.status.seen') },
            { value: 'caught', label: t('dex.status.caught') },
          ]}
          value={status}
          onChange={(value) =>
            onChange(value === 'none' ? null : { status: value, shinyCaught: value === 'caught' && shiny })
          }
        />
        <View style={styles.shinyRow}>
          <ShinyLabel label={t('dex.shinyCaught')} active={shiny} />
          <Toggle
            value={shiny}
            accessibilityLabel={t('dex.shinyCaught')}
            onValueChange={(value) => onChange(withShiny(progress, value))}
            color={colors.shiny}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  shinyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
