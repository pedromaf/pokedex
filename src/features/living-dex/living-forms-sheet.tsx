import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { type Form } from '@/data/reference';
import { type Box, findFirstFreeSlot, type OwnedPokemon, useCreatePokemon } from '@/data/storage';
import { type DexEntry } from '@/domain/dex';
import { type LivingDexMode } from '@/domain/living-dex';
import { type StorageKind } from '@/domain/transfer';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { boxName } from '@/features/boxes/box-name';
import { formLabel } from '@/features/dex/form-label';
import { colors, radius, spacing, useLayout } from '@/theme';

export type PokemonLocation = {
  pokemonId: string;
  kind: StorageKind;
  box: Box;
  boxIndex: number;
  slot: number;
};

type SheetProps = {
  entry: DexEntry | null;
  speciesName: string;
  mode: LivingDexMode;
  forms: ReadonlyMap<number, Form>;
  obtained: ReadonlyMap<number, OwnedPokemon>;
  locate: (pokemon: OwnedPokemon) => PokemonLocation | null;
  onOpenBox: (location: PokemonLocation) => void;
  onClose: () => void;
};

export function LivingFormsSheet({
  entry,
  speciesName,
  mode,
  forms,
  obtained,
  locate,
  onOpenBox,
  onClose,
}: SheetProps) {
  const { t } = useTranslation();
  const { desktop } = useLayout();

  if (!entry) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, desktop && styles.backdropCentered]}
        onPress={onClose}
        accessibilityLabel={t('common.close')}>
        <Pressable
          style={[styles.sheet, desktop && styles.sheetCentered]}
          onPress={() => undefined}
          testID="living-forms-sheet">
          <View style={styles.header}>
            <View style={styles.titles}>
              <Text style={styles.number}>#{String(entry.entryNumber).padStart(3, '0')}</Text>
              <Text style={styles.title}>
                {speciesName}
                {mode === 'shiny' ? <Text style={styles.shinyMark}> ★</Text> : null}
              </Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12} testID="living-forms-close">
              <Text style={styles.close}>{t('common.close')}</Text>
            </Pressable>
          </View>
          <AddMissing
            forms={entry.formIds.flatMap((formId) => {
              const form = forms.get(formId);
              return form && !obtained.has(formId) ? [form] : [];
            })}
            mode={mode}
          />
          <ScrollView contentContainerStyle={styles.list}>
            {entry.formIds.map((formId) => {
              const form = forms.get(formId);
              if (!form) return null;
              const pokemon = obtained.get(formId);
              return (
                <FormRow
                  key={formId}
                  form={form}
                  mode={mode}
                  pokemon={pokemon}
                  location={pokemon ? locate(pokemon) : null}
                  onOpenBox={onOpenBox}
                />
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function AddMissing({ forms, mode }: { forms: Form[]; mode: LivingDexMode }) {
  const { t } = useTranslation();
  const createPokemon = useCreatePokemon();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (forms.length < 2) return null;

  async function addAll() {
    setBusy(true);
    setMessage(null);
    try {
      for (const form of forms) {
        const target = await findFirstFreeSlot('home');
        if (!target) {
          setMessage(t('boxes.homeFull'));
          return;
        }
        await createPokemon.mutateAsync({
          formId: form.id,
          target,
          isShiny: mode === 'shiny',
          gender: form.gender,
          countsForLivingDex: true,
        });
      }
    } catch {
      setMessage(t('common.saveError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.bulk}>
      <Button
        label={busy ? t('livingDex.adding') : t('livingDex.addMissing', { count: forms.length })}
        variant="secondary"
        disabled={busy}
        onPress={addAll}
        testID="living-add-missing"
      />
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

type FormRowProps = {
  form: Form;
  mode: LivingDexMode;
  pokemon: OwnedPokemon | undefined;
  location: PokemonLocation | null;
  onOpenBox: (location: PokemonLocation) => void;
};

const NARROW_ROW = 480;

function FormRow({ form, mode, pokemon, location, onOpenBox }: FormRowProps) {
  const { t } = useTranslation();
  const { contentWidth } = useLayout();
  const { play } = useCry(form.id);
  const createPokemon = useCreatePokemon();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function locationText(where: PokemonLocation): string {
    return t('boxes.pokemon.location', {
      storage: t(`boxes.${where.kind}`),
      box: boxName(where.box, t),
      slot: where.slot + 1,
    });
  }

  async function add() {
    setBusy(true);
    setMessage(null);
    try {
      const target = await findFirstFreeSlot('home');
      if (!target) {
        setMessage(t('boxes.homeFull'));
        return;
      }
      await createPokemon.mutateAsync({
        formId: form.id,
        target,
        isShiny: mode === 'shiny',
        gender: form.gender,
        countsForLivingDex: true,
      });
    } catch {
      setMessage(t('common.saveError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.row, pokemon && styles.rowObtained]} testID={`living-form-${form.id}`}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('settings.assets.playCry')} onPress={play}>
        <View style={!pokemon && styles.missingSprite}>
          <PokemonSprite formId={form.id} shiny={mode === 'shiny'} size={64} />
        </View>
      </Pressable>
      <View style={styles.rowBody}>
        <Text style={styles.formName}>{formLabel(form, t)}</Text>
        <Text style={[styles.status, pokemon ? styles.statusObtained : null]} numberOfLines={2}>
          {pokemon
            ? location
              ? locationText(location)
              : t('boxes.pokemon.unboxed')
            : t('livingDex.missing')}
        </Text>
        {message ? <Text style={styles.message}>{message}</Text> : null}
      </View>
      {location ? (
        <Button
          label={t('livingDex.openBox')}
          variant="secondary"
          onPress={() => onOpenBox(location)}
          testID={`living-open-${form.id}`}
        />
      ) : !pokemon ? (
        <Button
          label={t(contentWidth < NARROW_ROW ? 'livingDex.addShort' : 'livingDex.add')}
          onPress={add}
          disabled={busy}
          testID={`living-add-${form.id}`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bulk: {
    alignItems: 'flex-start',
    gap: spacing.xs,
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
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '85%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sheetCentered: {
    maxWidth: 640,
    borderRadius: radius.lg,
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
  shinyMark: {
    color: colors.shiny,
  },
  close: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  list: {
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    padding: spacing.sm,
  },
  rowObtained: {
    borderColor: colors.caught,
  },
  missingSprite: {
    opacity: 0.35,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  formName: {
    color: colors.text,
    fontWeight: '600',
  },
  status: {
    color: colors.textMuted,
    fontSize: 13,
  },
  statusObtained: {
    color: colors.caught,
  },
  message: {
    color: colors.text,
    fontSize: 12,
  },
});
