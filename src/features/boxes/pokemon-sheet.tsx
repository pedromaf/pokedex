import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { genderGlyph } from '@/components/gender-symbol';
import { ModalBody, ModalCard, ModalFooter, ModalHeader, useModalLayout } from '@/components/modal-card';
import { SegmentedControl } from '@/components/segmented-control';
import { SelectField } from '@/components/select-field';
import { TextField } from '@/components/text-field';
import { Toggle } from '@/components/toggle';
import { useHover } from '@/components/use-hover';
import { useWebTitle } from '@/components/use-web-title';
import { ShinyIcon } from '@/components/shiny-icon';
import { AlphaIcon, GigantamaxIcon } from '@/components/special-marks';
import { type FormGender, type ReferenceData } from '@/data/reference';
import { usePokedataCommon } from '@/data/pokedata';
import { type OwnedPokemon, type PokemonDetails } from '@/data/storage';
import {
  digitsOnly,
  levelInput,
  parseLevel,
  NICKNAME_MAX_LENGTH,
  TRAINER_ID_MAX_LENGTH,
  TRAINER_NAME_MAX_LENGTH,
} from '@/domain/game-limits';
import { originDexOptions, type OriginPokedex } from '@/domain/origin';
import { ALPHA_ORIGIN_GROUPS, canOriginateIn } from '@/domain/origin-availability';
import { BallIcon } from '@/features/assets/ball-icon';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { formLabel } from '@/features/dex/form-label';
import { openPokedexDetail, PokedexLink } from '@/features/pokedex/pokedex-link';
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
  const pendingDetails = useRef<(() => void) | null>(null);

  function openDetails(go: () => void) {
    if (dirty.current) {
      pendingDetails.current = go;
      setConfirmingDiscard(true);
      return;
    }
    props.onClose();
    go();
  }

  function requestClose() {
    if (dirty.current) setConfirmingDiscard(true);
    else props.onClose();
  }

  function discard() {
    setConfirmingDiscard(false);
    dirty.current = false;
    props.onClose();
    pendingDetails.current?.();
    pendingDetails.current = null;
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
          onCancel={() => {
            pendingDetails.current = null;
            setConfirmingDiscard(false);
          }}
        />
      }>
      {props.pokemon ? (
        <PokemonDetailsForm
          key={props.pokemon.id}
          {...props}
          pokemon={props.pokemon}
          onClose={requestClose}
          onOpenDetails={openDetails}
          onDirtyChange={(value) => {
            dirty.current = value;
          }}
        />
      ) : null}
    </ModalCard>
  );
}

const NATIONAL_DEX = -1;

type GenderOption = FormGender | 'unknown';

type SheetField = {
  key: string;
  node: ReactNode;
};

function pairUp(fields: SheetField[], wide: boolean): SheetField[][] {
  if (!wide) return fields.map((field) => [field]);
  const rows: SheetField[][] = [];
  for (let index = 0; index < fields.length; index += 2) rows.push(fields.slice(index, index + 2));
  return rows;
}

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
  onOpenDetails,
}: PokemonSheetProps & {
  pokemon: OwnedPokemon;
  onDirtyChange: (dirty: boolean) => void;
  onOpenDetails: (go: () => void) => void;
}) {
  const { t } = useTranslation();
  const { wide } = useModalLayout();
  const form = reference.forms.get(pokemon.formId);
  const species = form ? reference.species.get(form.speciesId) : undefined;
  const { play } = useCry(pokemon.formId);
  const common = usePokedataCommon();
  const [nickname, setNickname] = useState(pokemon.nickname ?? '');
  const [isShiny, setIsShiny] = useState(pokemon.isShiny);
  const [level, setLevel] = useState(pokemon.level === null ? '' : String(pokemon.level));
  const [isAlpha, setIsAlpha] = useState(pokemon.isAlpha);
  const [hasGigantamax, setHasGigantamax] = useState(pokemon.hasGigantamax);
  const [gender, setGender] = useState<FormGender | null>(pokemon.gender);
  const [ballId, setBallId] = useState(pokemon.ballId);
  const [originGameId, setOriginGameId] = useState(pokemon.originGameId);
  const [originPokedexId, setOriginPokedexId] = useState(pokemon.originPokedexId);
  const [originDexNational, setOriginDexNational] = useState(pokemon.originDexNational);
  const [otName, setOtName] = useState(pokemon.otName ?? '');
  const [otId, setOtId] = useState(pokemon.otId ?? '');
  const [notes, setNotes] = useState(pokemon.notes ?? '');
  const [countsForLivingDex, setCountsForLivingDex] = useState(pokemon.countsForLivingDex);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const ball = reference.balls.find((candidate) => candidate.id === ballId);

  const dirty =
    nickname !== (pokemon.nickname ?? '') ||
    isShiny !== pokemon.isShiny ||
    parseLevel(level) !== pokemon.level ||
    isAlpha !== pokemon.isAlpha ||
    hasGigantamax !== pokemon.hasGigantamax ||
    gender !== pokemon.gender ||
    ballId !== pokemon.ballId ||
    originGameId !== pokemon.originGameId ||
    originPokedexId !== pokemon.originPokedexId ||
    originDexNational !== pokemon.originDexNational ||
    otName !== (pokemon.otName ?? '') ||
    otId !== (pokemon.otId ?? '') ||
    notes !== (pokemon.notes ?? '') ||
    countsForLivingDex !== pokemon.countsForLivingDex;

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const genderRate = species?.genderRate ?? -1;
  const chooseGender = form?.gender === null && genderRate > 0 && genderRate < 8;
  const canGigantamax = form !== undefined && reference.gigantamaxSpecies.has(form.speciesId);
  const originGame = reference.games.find((game) => game.id === originGameId);
  const alphaAllowed =
    form !== undefined &&
    reference.alphaSpecies.has(form.speciesId) &&
    (originGame === undefined || ALPHA_ORIGIN_GROUPS.has(originGame.versionGroupId));
  const canAlpha = alphaAllowed || isAlpha;
  const availability = {
    formGroups: reference.formGroups,
    dexedGroups: reference.dexedGroups,
    catchable: common.data?.catchable ?? null,
  };
  const originGames = form
    ? reference.games.filter(
        (game) =>
          game.id === pokemon.originGameId ||
          canOriginateIn(
            { id: form.id, speciesId: form.speciesId, regional: form.kind === 'regional' },
            game.versionGroupId,
            availability,
          ),
      )
    : reference.games;
  const dexOptions =
    originGame && form
      ? originDexOptions(reference.pokedexes, reference.dexNumbers, originGame.versionGroupId, form.speciesId)
      : [];
  const useNational = dexOptions.length > 0 && originDexNational;

  function dexLabel(dex: OriginPokedex) {
    const number = form ? reference.dexNumbers.get(dex.id)?.get(form.speciesId) : undefined;
    return number === undefined ? dex.name : `${dex.name} · #${String(number).padStart(3, '0')}`;
  }

  function save() {
    onSave({
      nickname: nickname.trim() || null,
      isShiny,
      level: parseLevel(level),
      isAlpha,
      hasGigantamax: canGigantamax && hasGigantamax,
      gender,
      ballId,
      originGameId,
      originPokedexId:
        !useNational && dexOptions.some((dex) => dex.id === originPokedexId) ? originPokedexId : null,
      originDexNational: useNational,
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

  const fields: SheetField[] = [
    {
      key: 'nickname',
      node: (
        <TextField
          label={t('boxes.pokemon.nickname')}
          value={nickname}
          onChangeText={setNickname}
          maxLength={NICKNAME_MAX_LENGTH}
        />
      ),
    },
    {
      key: 'level',
      node: (
        <TextField
          label={t('boxes.pokemon.level')}
          value={level}
          onChangeText={(value) => setLevel(levelInput(value))}
          inputMode="numeric"
          maxLength={3}
          placeholder={t('boxes.pokemon.levelPlaceholder')}
          testID="pokemon-level"
        />
      ),
    },
  ];
  if (chooseGender) {
    fields.push({
      key: 'gender',
      node: (
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>{t('boxes.pokemon.gender')}</Text>
          <SegmentedControl<GenderOption>
            options={[
              { value: 'male', label: `${genderGlyph('male')} ${t('dex.forms.male')}` },
              { value: 'female', label: `${genderGlyph('female')} ${t('dex.forms.female')}` },
              { value: 'unknown', label: t('boxes.pokemon.genderUnknown') },
            ]}
            value={gender ?? 'unknown'}
            onChange={(value) => setGender(value === 'unknown' ? null : value)}
          />
        </View>
      ),
    });
  }
  fields.push(
    {
      key: 'ball',
      node: (
        <SelectField
          label={t('boxes.pokemon.ball')}
          value={ballId}
          placeholder={t('boxes.pokemon.notSet')}
          options={reference.balls.map((ball) => ({
            value: ball.id,
            label: ball.isHisuian ? t('boxes.pokemon.hisuianBall', { name: ball.name }) : ball.name,
            icon: <BallIcon slug={ball.slug} size={22} />,
          }))}
          onChange={setBallId}
          testID="pokemon-ball"
        />
      ),
    },
    {
      key: 'origin',
      node: (
        <SelectField
          label={t('boxes.pokemon.origin')}
          value={originGameId}
          placeholder={t('boxes.pokemon.notSet')}
          options={originGames.map((game) => ({
            value: game.id,
            label: game.name,
            detail: t('boxes.pokemon.generation', { number: game.generationId }),
          }))}
          onChange={(value) => {
            setOriginGameId(value);
            const group = reference.games.find((game) => game.id === value)?.versionGroupId;
            if (group !== undefined && !ALPHA_ORIGIN_GROUPS.has(group)) setIsAlpha(false);
            setOriginPokedexId(null);
            setOriginDexNational(false);
          }}
          testID="pokemon-origin"
        />
      ),
    },
  );
  if (dexOptions.length > 0) {
    fields.push({
      key: 'origin-dex',
      node: (
        <SelectField
          label={t('boxes.pokemon.originDex')}
          value={useNational ? NATIONAL_DEX : originPokedexId}
          placeholder={t('boxes.pokemon.originDexAuto', {
            dex: dexLabel(dexOptions[0]),
          })}
          options={[
            ...dexOptions.map((dex) => ({ value: dex.id, label: dexLabel(dex) })),
            {
              value: NATIONAL_DEX,
              label: form
                ? t('boxes.pokemon.nationalDexNumber', { number: String(form.speciesId).padStart(4, '0') })
                : t('boxes.pokemon.nationalDex'),
            },
          ]}
          onChange={(value) => {
            setOriginDexNational(value === NATIONAL_DEX);
            setOriginPokedexId(value === NATIONAL_DEX ? null : value);
          }}
          testID="pokemon-origin-dex"
        />
      ),
    });
  }
  fields.push(
    {
      key: 'ot-name',
      node: (
        <TextField
          label={t('boxes.pokemon.otName')}
          value={otName}
          onChangeText={setOtName}
          maxLength={TRAINER_NAME_MAX_LENGTH}
        />
      ),
    },
    {
      key: 'ot-id',
      node: (
        <TextField
          label={t('boxes.pokemon.otId')}
          value={otId}
          onChangeText={(value) => setOtId(digitsOnly(value))}
          inputMode="numeric"
          maxLength={TRAINER_ID_MAX_LENGTH}
        />
      ),
    },
  );

  const markToggles = (
    <View style={styles.marks}>
      <MarkToggle
        label={t('boxes.pokemon.shiny')}
        active={isShiny}
        tint={colors.shiny}
        onPress={() => setIsShiny((value) => !value)}
        testID="pokemon-shiny">
        <ShinyIcon size={20} color={isShiny ? colors.shiny : colors.textMuted} />
      </MarkToggle>
      {canAlpha ? (
        <MarkToggle
          label={t('boxes.pokemon.alpha')}
          active={isAlpha}
          tint={colors.alpha}
          onPress={() => setIsAlpha((value) => !value)}
          testID="pokemon-alpha">
          <AlphaIcon size={22} muted={!isAlpha} />
        </MarkToggle>
      ) : null}
      {canGigantamax ? (
        <MarkToggle
          label={t('boxes.pokemon.gigantamax')}
          active={hasGigantamax}
          tint={colors.gigantamax}
          onPress={() => setHasGigantamax((value) => !value)}
          testID="pokemon-gigantamax">
          <GigantamaxIcon size={22} muted={!hasGigantamax} />
        </MarkToggle>
      ) : null}
    </View>
  );

  const switches: SheetField[] = [];
  switches.push({
    key: 'living-dex',
    node: (
      <>
        <Text style={styles.switchLabel}>{t('boxes.pokemon.countsForLivingDex')}</Text>
        <Toggle
          value={countsForLivingDex}
          onValueChange={setCountsForLivingDex}
          accessibilityLabel={t('boxes.pokemon.countsForLivingDex')}
        />
      </>
    ),
  });

  return (
    <>
      <ModalHeader
        title={nickname.trim() || species?.name || ''}
        subtitle={
          <>
            {form ? <Text style={styles.subtitle}>{formLabel(form, t)}</Text> : null}
            <Text style={styles.location}>{location}</Text>
            {form ? (
              <PokedexLink
                onPress={() => onOpenDetails(() => openPokedexDetail(form.speciesId, form.slug))}
                testID="pokemon-sheet-pokedex"
              />
            ) : null}
          </>
        }
        leading={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('settings.assets.playCry')}
            onPress={play}>
            <PokemonSprite formId={pokemon.formId} shiny={isShiny} size={88} />
            {ball ? (
              <View style={styles.headerBall}>
                <BallIcon slug={ball.slug} size={28} />
              </View>
            ) : null}
          </Pressable>
        }
        trailing={wide ? markToggles : undefined}
        onClose={onClose}
        closeTestID="pokemon-sheet-close">
        {wide ? null : markToggles}
      </ModalHeader>
      <ModalBody>
        {pairUp(fields, wide).map((row) => (
          <View key={row.map((field) => field.key).join('-')} style={pair}>
            {row.map((field) => (
              <View key={field.key} style={half}>
                {field.node}
              </View>
            ))}
            {wide && row.length === 1 ? <View style={half} /> : null}
          </View>
        ))}
        <TextField
          label={t('boxes.pokemon.notes')}
          value={notes}
          onChangeText={setNotes}
          multiline
          style={styles.notes}
        />
        {pairUp(switches, wide).map((row) => (
          <View key={row.map((field) => field.key).join('-')} style={pair}>
            {row.map((field) => (
              <View key={field.key} style={[styles.switchRow, half]}>
                {field.node}
              </View>
            ))}
            {wide && row.length === 1 ? <View style={half} /> : null}
          </View>
        ))}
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
  headerBall: {
    position: 'absolute',
    right: -4,
    bottom: -2,
  },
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
  marks: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  markToggle: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markToggleHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  notes: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
});

type MarkToggleProps = {
  label: string;
  active: boolean;
  tint: string;
  onPress: () => void;
  testID: string;
  children: ReactNode;
};

function MarkToggle({ label, active, tint, onPress, testID, children }: MarkToggleProps) {
  const { hovered, hoverProps } = useHover();
  const titleRef = useWebTitle(label);

  return (
    <Pressable
      ref={titleRef}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: active }}
      onPress={onPress}
      testID={testID}
      {...hoverProps}
      style={[
        styles.markToggle,
        hovered && styles.markToggleHovered,
        active && { borderColor: tint, backgroundColor: `${tint}26` },
      ]}>
      {children}
    </Pressable>
  );
}
