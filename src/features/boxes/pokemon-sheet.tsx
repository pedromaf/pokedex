import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ModalBody, ModalCard, ModalFooter, ModalHeader, useModalLayout } from '@/components/modal-card';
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
import { colors, spacing } from '@/theme';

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
    <ModalCard
      visible={props.pokemon !== null}
      onRequestClose={requestClose}
      testID="pokemon-sheet"
      overlay={
        <ConfirmDialog
          visible={confirmingDiscard}
          title={t('boxes.pokemon.discard.title')}
          message={t('boxes.pokemon.discard.message')}
          confirmLabel={t('boxes.pokemon.discard.confirm')}
          onConfirm={discard}
          onCancel={() => setConfirmingDiscard(false)}
        />
      }>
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
    </ModalCard>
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
  const { wide } = useModalLayout();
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

  const sideActions = (
    <>
      {canSendToHome ? (
        <Button
          label={t('boxes.pokemon.sendToHome')}
          variant="secondary"
          onPress={onSendToHome}
          testID="pokemon-send-home"
        />
      ) : null}
      {confirmingDelete ? (
        <Button label={t('boxes.pokemon.confirmDelete')} onPress={onDelete} testID="pokemon-confirm-delete" />
      ) : (
        <Button
          label={t('boxes.pokemon.delete')}
          variant="secondary"
          onPress={() => setConfirmingDelete(true)}
          testID="pokemon-delete"
        />
      )}
    </>
  );
  const pair = wide ? styles.pair : styles.stack;
  const half = wide ? styles.half : null;

  return (
    <>
      <ModalHeader
        title={nickname.trim() || species?.name || ''}
        subtitle={
          <>
            {form ? <Text style={styles.subtitle}>{formLabel(form, t)}</Text> : null}
            <Text style={styles.location}>{location}</Text>
          </>
        }
        leading={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('settings.assets.playCry')}
            onPress={play}>
            <PokemonSprite formId={pokemon.formId} shiny={isShiny} size={88} />
          </Pressable>
        }
        onClose={onClose}
        closeTestID="pokemon-sheet-close"
      />
      <ModalBody>
        <View style={pair}>
          <View style={half}>
            <TextField
              label={t('boxes.pokemon.nickname')}
              value={nickname}
              onChangeText={setNickname}
              maxLength={NICKNAME_MAX_LENGTH}
            />
          </View>
          {chooseGender ? (
            <View style={[styles.field, half]}>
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
          ) : wide ? (
            <View style={half} />
          ) : null}
        </View>
        <View style={pair}>
          <View style={half}>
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
          </View>
          <View style={half}>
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
          </View>
        </View>
        <View style={pair}>
          <View style={half}>
            <TextField
              label={t('boxes.pokemon.otName')}
              value={otName}
              onChangeText={setOtName}
              maxLength={TRAINER_NAME_MAX_LENGTH}
            />
          </View>
          <View style={half}>
            <TextField
              label={t('boxes.pokemon.otId')}
              value={otId}
              onChangeText={(value) => setOtId(digitsOnly(value))}
              inputMode="numeric"
              maxLength={TRAINER_ID_MAX_LENGTH}
            />
          </View>
        </View>
        <TextField
          label={t('boxes.pokemon.notes')}
          value={notes}
          onChangeText={setNotes}
          multiline
          style={styles.notes}
        />
        <View style={pair}>
          <View style={[styles.switchRow, half]}>
            <Text style={[styles.switchLabel, isShiny && styles.shinyOn]}>★ {t('boxes.pokemon.shiny')}</Text>
            <Toggle
              value={isShiny}
              onValueChange={setIsShiny}
              color={colors.shiny}
              accessibilityLabel={t('boxes.pokemon.shiny')}
            />
          </View>
          <View style={[styles.switchRow, half]}>
            <Text style={styles.switchLabel}>{t('boxes.pokemon.countsForLivingDex')}</Text>
            <Toggle
              value={countsForLivingDex}
              onValueChange={setCountsForLivingDex}
              accessibilityLabel={t('boxes.pokemon.countsForLivingDex')}
            />
          </View>
        </View>
        {wide ? null : sideActions}
      </ModalBody>
      <ModalFooter>
        {wide ? (
          <>
            {sideActions}
            <View style={styles.spacer} />
            <Button label={t('common.save')} onPress={save} testID="pokemon-save" />
          </>
        ) : (
          <View style={styles.spacer}>
            <Button label={t('common.save')} onPress={save} block testID="pokemon-save" />
          </View>
        )}
      </ModalFooter>
    </>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    color: colors.textMuted,
  },
  location: {
    color: colors.textMuted,
    fontSize: 12,
  },
  field: {
    gap: spacing.xs,
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  pair: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'flex-start',
  },
  stack: {
    gap: spacing.md,
  },
  half: {
    flex: 1,
  },
  spacer: {
    flex: 1,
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
