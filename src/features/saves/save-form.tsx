import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { type SaveInput } from '@/data/saves';
import { type CatalogGame } from '@/domain/catalog';
import {
  digitsOnly,
  SAVE_NAME_MAX_LENGTH,
  TRAINER_ID_MAX_LENGTH,
  TRAINER_NAME_MAX_LENGTH,
} from '@/domain/game-limits';
import { colors, spacing } from '@/theme';

type SaveFormProps = {
  games: CatalogGame[];
  initial?: Partial<SaveInput>;
  submitLabel: string;
  submitting: boolean;
  error: string | null;
  onSubmit: (input: SaveInput) => void;
  footer?: ReactNode;
};

export function SaveForm({ games, initial, submitLabel, submitting, error, onSubmit, footer }: SaveFormProps) {
  const { t } = useTranslation();
  const [gameId, setGameId] = useState(initial?.gameId ?? games[0]?.id);
  const [name, setName] = useState(initial?.name ?? '');
  const [trainerName, setTrainerName] = useState(initial?.trainerName ?? '');
  const [trainerId, setTrainerId] = useState(initial?.trainerId ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const gameName = games.find((game) => game.id === gameId)?.name ?? '';

  function submit() {
    if (gameId === undefined) return;
    onSubmit({
      gameId,
      name: name.trim() || gameName,
      trainerName: trainerName.trim() || null,
      trainerId: trainerId.trim() || null,
      notes: notes.trim() || null,
    });
  }

  return (
    <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
      {games.length > 1 && initial?.gameId === undefined ? (
        <SegmentedControl
          options={games.map((game) => ({ value: String(game.id), label: game.name }))}
          value={String(gameId)}
          onChange={(value) => setGameId(Number(value))}
        />
      ) : null}
      <TextField
        label={t('saveForm.name')}
        value={name}
        onChangeText={setName}
        placeholder={gameName}
        maxLength={SAVE_NAME_MAX_LENGTH}
        testID="save-name"
      />
      <TextField
        label={t('saveForm.trainerName')}
        value={trainerName}
        onChangeText={setTrainerName}
        maxLength={TRAINER_NAME_MAX_LENGTH}
      />
      <TextField
        label={t('saveForm.trainerId')}
        value={trainerId}
        onChangeText={(value) => setTrainerId(digitsOnly(value))}
        inputMode="numeric"
        maxLength={TRAINER_ID_MAX_LENGTH}
      />
      <TextField
        label={t('saveForm.notes')}
        value={notes}
        onChangeText={setNotes}
        multiline
        style={styles.notes}
      />
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button label={submitLabel} onPress={submit} disabled={submitting || gameId === undefined} testID="save-submit" />
      {footer}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
    maxWidth: 560,
    width: '100%',
  },
  notes: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  error: {
    color: colors.accent,
  },
});
