import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { SegmentedControl } from '@/components/segmented-control';
import { SelectField } from '@/components/select-field';
import { TextField } from '@/components/text-field';
import { Toggle } from '@/components/toggle';
import { type FormGender, type ReferenceData } from '@/data/reference';
import { type OwnedPokemon, type PokemonDetails } from '@/data/storage';
import {
  digitsOnly,
  NICKNAME_MAX_LENGTH,
  TRAINER_ID_MAX_LENGTH,
  TRAINER_NAME_MAX_LENGTH,
} from '@/domain/game-limits';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { formLabel } from '@/features/dex/form-label';
import { colors, radius, spacing } from '@/theme';

type PokemonSheetProps = {
  pokemon: OwnedPokemon | null;
  location: string;
  reference: ReferenceData;
  canSendToHome: boolean;
  onSave: (details: Partial<PokemonDetails>) => void;
  onSendToHome: () => void;
  onDelete: () => void;
  onClose: () => void;
};

export function PokemonSheet(props: PokemonSheetProps) {
  const { t } = useTranslation();
  const dirty = useRef(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  function requestClose() {
    if (dirty.current) setConfirmingDiscard(true);
    else props.onClose();
  }

  function discard() {
    setConfirmingDiscard(false);
    dirty.current = false;
    props.onClose();
  }

  return (
    <Modal visible={props.pokemon !== null} transparent animationType="fade" onRequestClose={requestClose}>
      <Pressable style={styles.backdrop} onPress={requestClose}>
        <Pressable style={styles.sheet} onPress={() => undefined} testID="pokemon-sheet">
          {props.pokemon ? (
            <PokemonDetailsForm
              key={props.pokemon.id}
              {...props}
              pokemon={props.pokemon}
              onClose={requestClose}
              onDirtyChange={(value) => {
                dirty.current = value;
              }}
            />
          ) : null}
        </Pressable>
      </Pressable>
      <ConfirmDialog
        visible={confirmingDiscard}
        title={t('boxes.pokemon.discard.title')}
        message={t('boxes.pokemon.discard.message')}
        confirmLabel={t('boxes.pokemon.discard.confirm')}
        onConfirm={discard}
        onCancel={() => setConfirmingDiscard(false)}
      />
    </Modal>
  );
}

type GenderOption = FormGender | 'unknown';

function PokemonDetailsForm({
  pokemon,
  location,
  reference,
  canSendToHome,
  onSave,
  onSendToHome,
  onDelete,
  onClose,
  onDirtyChange,
}: PokemonSheetProps & { pokemon: OwnedPokemon; onDirtyChange: (dirty: boolean) => void }) {
  const { t } = useTranslation();
  const form = reference.forms.get(pokemon.formId);
  const species = form ? reference.species.get(form.speciesId) : undefined;
  const { play } = useCry(pokemon.formId);
  const [nickname, setNickname] = useState(pokemon.nickname ?? '');
  const [isShiny, setIsShiny] = useState(pokemon.isShiny);
  const [gender, setGender] = useState<FormGender | null>(pokemon.gender);
  const [ballId, setBallId] = useState(pokemon.ballId);
  const [originGameId, setOriginGameId] = useState(pokemon.originGameId);
  const [otName, setOtName] = useState(pokemon.otName ?? '');
  const [otId, setOtId] = useState(pokemon.otId ?? '');
  const [notes, setNotes] = useState(pokemon.notes ?? '');
  const [countsForLivingDex, setCountsForLivingDex] = useState(pokemon.countsForLivingDex);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const dirty =
    nickname !== (pokemon.nickname ?? '') ||
    isShiny !== pokemon.isShiny ||
    gender !== pokemon.gender ||
    ballId !== pokemon.ballId ||
    originGameId !== pokemon.originGameId ||
    otName !== (pokemon.otName ?? '') ||
    otId !== (pokemon.otId ?? '') ||
    notes !== (pokemon.notes ?? '') ||
    countsForLivingDex !== pokemon.countsForLivingDex;

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const genderRate = species?.genderRate ?? -1;
  const chooseGender = form?.gender === null && genderRate > 0 && genderRate < 8;

  function save() {
    onSave({
      nickname: nickname.trim() || null,
      isShiny,
      gender,
      ballId,
      originGameId,
      otName: otName.trim() || null,
      otId: otId.trim() || null,
      notes: notes.trim() || null,
      countsForLivingDex,
    });
  }

  return (
    <>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('settings.assets.playCry')}
          onPress={play}>
          <PokemonSprite formId={pokemon.formId} shiny={isShiny} size={88} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>{nickname.trim() || species?.name}</Text>
          {form ? <Text style={styles.subtitle}>{formLabel(form, t)}</Text> : null}
          <Text style={styles.location}>{location}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12} testID="pokemon-sheet-close">
          <Text style={styles.close}>{t('common.close')}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.fields} keyboardShouldPersistTaps="handled">
        <TextField
          label={t('boxes.pokemon.nickname')}
          value={nickname}
          onChangeText={setNickname}
          maxLength={NICKNAME_MAX_LENGTH}
        />
        <View style={styles.switchRow}>
          <Text style={[styles.switchLabel, isShiny && styles.shinyOn]}>★ {t('boxes.pokemon.shiny')}</Text>
          <Toggle
            value={isShiny}
            onValueChange={setIsShiny}
            color={colors.shiny}
            accessibilityLabel={t('boxes.pokemon.shiny')}
          />
        </View>
        {chooseGender ? (
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>{t('boxes.pokemon.gender')}</Text>
            <SegmentedControl<GenderOption>
              options={[
                { value: 'male', label: t('dex.forms.male') },
                { value: 'female', label: t('dex.forms.female') },
                { value: 'unknown', label: t('boxes.pokemon.genderUnknown') },
              ]}
              value={gender ?? 'unknown'}
              onChange={(value) => setGender(value === 'unknown' ? null : value)}
            />
          </View>
        ) : null}
        <SelectField
          label={t('boxes.pokemon.ball')}
          value={ballId}
          placeholder={t('boxes.pokemon.notSet')}
          options={reference.balls.map((ball) => ({
            value: ball.id,
            label: ball.isHisuian ? t('boxes.pokemon.hisuianBall', { name: ball.name }) : ball.name,
          }))}
          onChange={setBallId}
          testID="pokemon-ball"
        />
        <SelectField
          label={t('boxes.pokemon.origin')}
          value={originGameId}
          placeholder={t('boxes.pokemon.notSet')}
          options={reference.games.map((game) => ({
            value: game.id,
            label: game.name,
            detail: t('boxes.pokemon.generation', { number: game.generationId }),
          }))}
          onChange={setOriginGameId}
          testID="pokemon-origin"
        />
        <TextField
          label={t('boxes.pokemon.otName')}
          value={otName}
          onChangeText={setOtName}
          maxLength={TRAINER_NAME_MAX_LENGTH}
        />
        <TextField
          label={t('boxes.pokemon.otId')}
          value={otId}
          onChangeText={(value) => setOtId(digitsOnly(value))}
          inputMode="numeric"
          maxLength={TRAINER_ID_MAX_LENGTH}
        />
        <TextField
          label={t('boxes.pokemon.notes')}
          value={notes}
          onChangeText={setNotes}
          multiline
          style={styles.notes}
        />
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t('boxes.pokemon.countsForLivingDex')}</Text>
          <Toggle
            value={countsForLivingDex}
            onValueChange={setCountsForLivingDex}
            accessibilityLabel={t('boxes.pokemon.countsForLivingDex')}
          />
        </View>
        {canSendToHome ? (
          <Button
            label={t('boxes.pokemon.sendToHome')}
            variant="secondary"
            onPress={onSendToHome}
            testID="pokemon-send-home"
          />
        ) : null}
        {confirmingDelete ? (
          <Button
            label={t('boxes.pokemon.confirmDelete')}
            onPress={onDelete}
            testID="pokemon-confirm-delete"
          />
        ) : (
          <Button
            label={t('boxes.pokemon.delete')}
            variant="secondary"
            onPress={() => setConfirmingDelete(true)}
            testID="pokemon-delete"
          />
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Button label={t('common.save')} onPress={save} block testID="pokemon-save" />
      </View>
    </>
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
    maxHeight: '90%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textMuted,
  },
  location: {
    color: colors.textMuted,
    fontSize: 12,
  },
  close: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  fields: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  field: {
    gap: spacing.xs,
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchLabel: {
    color: colors.text,
  },
  shinyOn: {
    color: colors.shiny,
  },
  notes: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
});
