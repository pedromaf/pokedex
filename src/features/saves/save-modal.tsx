import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ModalBody, ModalCard, ModalFooter, ModalHeader } from '@/components/modal-card';
import { SelectField, type SelectOption } from '@/components/select-field';
import { TextField } from '@/components/text-field';
import { useReferenceData } from '@/data/reference';
import { type Save, useCreateSave, useDeleteSave, useUpdateSave } from '@/data/saves';
import { errorHint, type OwnedPokemon } from '@/data/storage';
import {
  digitsOnly,
  MAX_SAVES_PER_GAME,
  trainerIdFits,
  trainerIdMaxLength,
  trainerNameMaxLength,
} from '@/domain/game-limits';
import { colors, spacing } from '@/theme';

import { useTrainerFields, useTrainerPairs } from './use-trainer-fields';

type ModalGame = { id: number; name: string };

type SaveModalProps = {
  game: ModalGame | null;
  choices?: (SelectOption<number> & ModalGame)[];
  save?: Save;
  boxed?: readonly OwnedPokemon[];
  connected?: boolean;
  onClose: () => void;
  onCreated?: (id: string) => void;
  onDeleted?: () => void;
};

export function SaveModal({
  game,
  choices,
  save,
  boxed = NO_POKEMON,
  connected = false,
  onClose,
  onCreated,
  onDeleted,
}: SaveModalProps) {
  const { t } = useTranslation();
  const [confirmingTrainer, setConfirmingTrainer] = useState<(() => void) | null>(null);
  return (
    <ModalCard
      visible={game !== null || !!choices}
      onRequestClose={onClose}
      size="sm"
      testID="save-modal"
      overlay={
        <ConfirmDialog
          visible={confirmingTrainer !== null}
          tone="warning"
          title={t('saveForm.trainerChange.title')}
          message={t('saveForm.trainerChange.message', {
            count: save ? trainerPokemon(boxed, save).length : 0,
            name: save?.trainerName,
            id: save?.trainerId,
          })}
          confirmLabel={t('saveForm.trainerChange.confirm')}
          onConfirm={() => {
            confirmingTrainer?.();
            setConfirmingTrainer(null);
          }}
          onCancel={() => setConfirmingTrainer(null)}
        />
      }>
      {game || choices ? (
        <SaveModalContent
          key={save?.id ?? game?.id ?? 'choose'}
          game={game}
          choices={choices}
          save={save}
          boxed={boxed}
          trainerPokemonCount={save ? trainerPokemon(boxed, save).length : 0}
          onConfirmTrainer={(apply) => setConfirmingTrainer(() => apply)}
          connected={connected}
          onClose={onClose}
          onCreated={onCreated}
          onDeleted={onDeleted}
          title={t(save ? 'saveForm.titleEdit' : 'saveForm.titleNew')}
        />
      ) : null}
    </ModalCard>
  );
}

function SaveModalContent({
  game: initialGame,
  choices,
  save,
  boxed = NO_POKEMON,
  connected,
  onClose,
  onCreated,
  onDeleted,
  title,
  trainerPokemonCount,
  onConfirmTrainer,
}: SaveModalProps & {
  trainerPokemonCount: number;
  onConfirmTrainer: (apply: () => void) => void;
  connected: boolean;
  title: string;
}) {
  const { t } = useTranslation();
  const createSave = useCreateSave();
  const updateSave = useUpdateSave();
  const deleteSave = useDeleteSave();
  const boxedIds = new Set(boxed.map((entry) => entry.id));
  const boxedCount = boxed.length;
  const pairs = useTrainerPairs({
    skipSaveId: save?.id,
    skipPokemon: (entry) => !!save && boxedIds.has(entry.id) && isTrainerPokemon(entry, save),
  });
  const trainer = useTrainerFields(save?.trainerName ?? '', save?.trainerId ?? '', pairs);
  const { name: trainerName, id: trainerId } = trainer;
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const game = initialGame ?? choices?.find((choice) => choice.value === chosen) ?? null;
  const reference = useReferenceData();
  const generationId = reference.data?.games.find((candidate) => candidate.id === game?.id)?.generationId;
  const nameLimit = trainerNameMaxLength(generationId);
  const idLimit = trainerIdMaxLength(generationId);
  const idInvalid = !trainerIdFits(trainerId, generationId);
  const nameTooLong = trainerName.trim().length > nameLimit;
  const pending = createSave.isPending || updateSave.isPending || deleteSave.isPending;
  const valid =
    !!game && trainerName.trim() !== '' && trainerId !== '' && !nameTooLong && !idInvalid && !trainer.taken;
  const failure = createSave.error ?? updateSave.error ?? deleteSave.error;
  const error = failure
    ? errorHint(failure) === 'save_limit'
      ? t('games.saveLimitReached', { max: MAX_SAVES_PER_GAME })
      : errorHint(failure) === 'trainer_name_too_long'
        ? t('saveForm.trainerNameTooLong', { max: nameLimit })
        : errorHint(failure) === 'trainer_id_out_of_range'
          ? t('saveForm.trainerIdOutOfRange')
          : errorHint(failure) === 'trainer_id_taken'
            ? t('saveForm.trainerIdTakenElsewhere')
            : t('common.saveError')
    : null;

  function submit() {
    if (!valid || pending || !game) return;
    const input = { trainerName: trainerName.trim(), trainerId };
    if (save) {
      const apply = () => updateSave.mutate({ id: save.id, ...input }, { onSuccess: onClose });
      const changed = input.trainerName !== save.trainerName || input.trainerId !== save.trainerId;
      if (changed && trainerPokemonCount > 0) onConfirmTrainer(apply);
      else apply();
    } else createSave.mutate({ gameId: game.id, ...input }, { onSuccess: (id) => onCreated?.(id) });
  }

  return (
    <>
      <ModalHeader
        title={title}
        subtitle={choices ? undefined : game?.name}
        onClose={onClose}
        closeTestID="save-modal-close"
      />
      <ModalBody contentContainerStyle={styles.body}>
        {choices ? (
          <SelectField
            label={t('saveForm.game')}
            value={chosen}
            options={choices}
            placeholder={t('saveForm.chooseGame')}
            onChange={setChosen}
            clearable={false}
            testID="save-game"
          />
        ) : null}
        <TextField
          label={t('saveForm.trainerName')}
          value={trainerName}
          onChangeText={trainer.changeName}
          maxLength={nameLimit}
          error={nameTooLong ? t('saveForm.trainerNameTooLong', { max: nameLimit }) : null}
          autoFocus={!choices}
          editable={!!game}
          onSubmitEditing={submit}
          testID="save-trainer-name"
        />
        <TextField
          label={t('saveForm.trainerId')}
          value={trainerId}
          onChangeText={(value) => trainer.changeId(digitsOnly(value))}
          inputMode="numeric"
          maxLength={idLimit}
          error={
            idInvalid
              ? t('saveForm.trainerIdOutOfRange')
              : trainer.taken
                ? t('saveForm.trainerIdTaken', { name: trainer.taken })
                : null
          }
          editable={!!game}
          onSubmitEditing={submit}
          testID="save-trainer-id"
        />
        {error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        {save ? (
          <View style={styles.danger}>
            {connected ? (
              <Text style={styles.note}>{t('boxes.session.deleteBlocked')}</Text>
            ) : confirmingDelete ? (
              <Button
                label={
                  boxedCount > 0
                    ? t('saveForm.confirmDeleteWithPokemon', { count: boxedCount })
                    : t('saveForm.confirmDelete')
                }
                disabled={pending}
                onPress={() => deleteSave.mutate(save.id, { onSuccess: () => onDeleted?.() })}
                testID="save-confirm-delete"
              />
            ) : (
              <Button
                label={t('saveForm.delete')}
                variant="secondary"
                onPress={() => setConfirmingDelete(true)}
                testID="save-delete"
              />
            )}
          </View>
        ) : null}
      </ModalBody>
      <ModalFooter>
        <Button label={t('common.cancel')} variant="secondary" onPress={onClose} testID="save-cancel" />
        <Button
          label={t(save ? 'saveForm.update' : 'saveForm.create')}
          onPress={submit}
          disabled={!valid || pending}
          testID="save-submit"
        />
      </ModalFooter>
    </>
  );
}

const NO_POKEMON: readonly OwnedPokemon[] = [];

function isTrainerPokemon(entry: OwnedPokemon, save: Save): boolean {
  return entry.otName === save.trainerName && entry.otId === save.trainerId;
}

function trainerPokemon(boxed: readonly OwnedPokemon[], save: Save): OwnedPokemon[] {
  return boxed.filter((entry) => isTrainerPokemon(entry, save));
}

const styles = StyleSheet.create({
  body: {
    gap: spacing.lg,
  },
  danger: {
    alignItems: 'flex-start',
  },
  error: {
    color: colors.accent,
  },
  note: {
    color: colors.textMuted,
    fontSize: 13,
  },
});
