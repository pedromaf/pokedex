import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ModalBody, ModalCard, ModalFooter, ModalHeader } from '@/components/modal-card';
import { TextField } from '@/components/text-field';
import { useReferenceData } from '@/data/reference';
import { type Save, useCreateSave, useDeleteSave, useUpdateSave } from '@/data/saves';
import { errorHint } from '@/data/storage';
import {
  digitsOnly,
  MAX_SAVES_PER_GAME,
  trainerIdFits,
  trainerIdMaxLength,
  trainerNameMaxLength,
} from '@/domain/game-limits';
import { colors, spacing } from '@/theme';

type SaveModalProps = {
  game: { id: number; name: string } | null;
  save?: Save;
  boxedCount?: number;
  connected?: boolean;
  onClose: () => void;
  onCreated?: (id: string) => void;
  onDeleted?: () => void;
};

export function SaveModal({
  game,
  save,
  boxedCount = 0,
  connected = false,
  onClose,
  onCreated,
  onDeleted,
}: SaveModalProps) {
  const { t } = useTranslation();
  return (
    <ModalCard visible={game !== null} onRequestClose={onClose} size="sm" testID="save-modal">
      {game ? (
        <SaveModalContent
          key={save?.id ?? game.id}
          game={game}
          save={save}
          boxedCount={boxedCount}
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
  game,
  save,
  boxedCount,
  connected,
  onClose,
  onCreated,
  onDeleted,
  title,
}: Omit<SaveModalProps, 'game'> & {
  game: { id: number; name: string };
  boxedCount: number;
  connected: boolean;
  title: string;
}) {
  const { t } = useTranslation();
  const createSave = useCreateSave();
  const updateSave = useUpdateSave();
  const deleteSave = useDeleteSave();
  const [trainerName, setTrainerName] = useState(save?.trainerName ?? '');
  const [trainerId, setTrainerId] = useState(save?.trainerId ?? '');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const reference = useReferenceData();
  const generationId = reference.data?.games.find((candidate) => candidate.id === game.id)?.generationId;
  const nameLimit = trainerNameMaxLength(generationId);
  const idLimit = trainerIdMaxLength(generationId);
  const idInvalid = !trainerIdFits(trainerId, generationId);
  const nameTooLong = trainerName.trim().length > nameLimit;
  const pending = createSave.isPending || updateSave.isPending || deleteSave.isPending;
  const valid = trainerName.trim() !== '' && trainerId !== '' && !nameTooLong && !idInvalid;
  const failure = createSave.error ?? updateSave.error ?? deleteSave.error;
  const error = failure
    ? errorHint(failure) === 'save_limit'
      ? t('games.saveLimitReached', { max: MAX_SAVES_PER_GAME })
      : errorHint(failure) === 'trainer_name_too_long'
        ? t('saveForm.trainerNameTooLong', { max: nameLimit })
        : errorHint(failure) === 'trainer_id_out_of_range'
          ? t('saveForm.trainerIdOutOfRange')
          : t('common.saveError')
    : null;

  function submit() {
    if (!valid || pending) return;
    const input = { trainerName: trainerName.trim(), trainerId };
    if (save) updateSave.mutate({ id: save.id, ...input }, { onSuccess: onClose });
    else createSave.mutate({ gameId: game.id, ...input }, { onSuccess: (id) => onCreated?.(id) });
  }

  return (
    <>
      <ModalHeader title={title} subtitle={game.name} onClose={onClose} closeTestID="save-modal-close" />
      <ModalBody contentContainerStyle={styles.body}>
        <TextField
          label={t('saveForm.trainerName')}
          value={trainerName}
          onChangeText={setTrainerName}
          maxLength={nameLimit}
          error={nameTooLong ? t('saveForm.trainerNameTooLong', { max: nameLimit }) : null}
          autoFocus
          onSubmitEditing={submit}
          testID="save-trainer-name"
        />
        <TextField
          label={t('saveForm.trainerId')}
          value={trainerId}
          onChangeText={(value) => setTrainerId(digitsOnly(value))}
          inputMode="numeric"
          maxLength={idLimit}
          error={idInvalid ? t('saveForm.trainerIdOutOfRange') : null}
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
