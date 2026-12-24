import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { SegmentedControl } from '@/components/segmented-control';
import { SelectField } from '@/components/select-field';
import { TextField } from '@/components/text-field';
import { type FormGender, type ReferenceData } from '@/data/reference';
import { type OwnedPokemon, type PokemonDetails } from '@/data/storage';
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
  return (
    <Modal visible={props.pokemon !== null} transparent animationType="fade" onRequestClose={props.onClose}>
      <Pressable style={styles.backdrop} onPress={props.onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined} testID="pokemon-sheet">
          {props.pokemon ? <PokemonDetailsForm key={props.pokemon.id} {...props} pokemon={props.pokemon} /> : null}
        </Pressable>
      </Pressable>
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
}: PokemonSheetProps & { pokemon: OwnedPokemon }) {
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
        <Pressable accessibilityRole="button" accessibilityLabel={t('settings.assets.playCry')} onPress={play}>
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
        <TextField label={t('boxes.pokemon.nickname')} value={nickname} onChangeText={setNickname} />
        <View style={styles.switchRow}>
          <Text style={[styles.switchLabel, isShiny && styles.shinyOn]}>★ {t('boxes.pokemon.shiny')}</Text>
          <Switch
            value={isShiny}
            onValueChange={setIsShiny}
            trackColor={{ true: colors.shiny, false: colors.border }}
            thumbColor={colors.text}
          />
        </View>
        {chooseGender ? (
          <SegmentedControl<GenderOption>
            options={[
              { value: 'male', label: t('dex.forms.male') },
              { value: 'female', label: t('dex.forms.female') },
              { value: 'unknown', label: t('boxes.pokemon.genderUnknown') },
            ]}
            value={gender ?? 'unknown'}
            onChange={(value) => setGender(value === 'unknown' ? null : value)}
          />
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
        <TextField label={t('boxes.pokemon.otName')} value={otName} onChangeText={setOtName} />
        <TextField label={t('boxes.pokemon.otId')} value={otId} onChangeText={setOtId} inputMode="numeric" />
        <TextField label={t('boxes.pokemon.notes')} value={notes} onChangeText={setNotes} multiline style={styles.notes} />
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t('boxes.pokemon.countsForLivingDex')}</Text>
          <Switch
            value={countsForLivingDex}
            onValueChange={setCountsForLivingDex}
            trackColor={{ true: colors.caught, false: colors.border }}
            thumbColor={colors.text}
          />
        </View>
        <Button label={t('common.save')} onPress={save} testID="pokemon-save" />
        {canSendToHome ? (
          <Button label={t('boxes.pokemon.sendToHome')} variant="secondary" onPress={onSendToHome} testID="pokemon-send-home" />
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
      </ScrollView>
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
