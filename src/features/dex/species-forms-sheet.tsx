import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { SegmentedControl } from '@/components/segmented-control';
import { Toggle } from '@/components/toggle';
import { usePreferences } from '@/data/preferences';
import { type Form } from '@/data/reference';
import { type DexEntry, type DexStatus, type FormProgress, type ProgressMap, withShiny } from '@/domain/dex';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { colors, radius, spacing, useLayout } from '@/theme';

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
  const { desktop } = useLayout();
  const uncaught = entry?.formIds.filter((formId) => progress.get(formId)?.status !== 'caught') ?? [];

  return (
    <Modal visible={entry !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, desktop && styles.backdropCentered]}
        onPress={onClose}
        accessibilityLabel={t('common.close')}>
        <Pressable
          style={[styles.sheet, desktop && styles.sheetCentered]}
          onPress={() => undefined}
          testID="species-forms-sheet">
          {entry ? (
            <>
              <View style={styles.header}>
                <View style={styles.titles}>
                  <Text style={styles.number}>#{String(entry.entryNumber).padStart(3, '0')}</Text>
                  <Text style={styles.title}>{speciesName}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={onClose}
                  hitSlop={12}
                  testID="species-forms-close">
                  <Text style={styles.close}>{t('common.close')}</Text>
                </Pressable>
              </View>
              <AutoCry formId={entry.formIds[0]} />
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
              <ScrollView contentContainerStyle={styles.list}>
                {entry.formIds.map((formId) => {
                  const form = forms.get(formId);
                  if (!form) return null;
                  return (
                    <FormRow
                      key={formId}
                      form={form}
                      progress={progress.get(formId)}
                      onChange={(next) => onChange(formId, next)}
                    />
                  );
                })}
              </ScrollView>
            </>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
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
          <Text style={[styles.shinyLabel, shiny && styles.shinyOn]}>★ {t('dex.shinyCaught')}</Text>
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
    marginBottom: spacing.sm,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  backdropCentered: {
    justifyContent: 'center',
    padding: spacing.xl,
  },
  sheetCentered: {
    maxWidth: 600,
    borderRadius: radius.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '85%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  titles: {
    gap: 2,
  },
  number: {
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
  },
  close: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  list: {
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: spacing.sm,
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
  shinyLabel: {
    color: colors.textMuted,
  },
  shinyOn: {
    color: colors.shiny,
  },
});
