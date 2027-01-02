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
import { useHover } from '@/components/use-hover';
import { useWebTitle } from '@/components/use-web-title';
import { ShinyIcon } from '@/components/shiny-icon';
import { AlphaIcon, GigantamaxIcon } from '@/components/special-marks';
import { type Ball, type FormGender, type Game, type ReferenceData } from '@/data/reference';
import { usePokedataCommon } from '@/data/pokedata';
import { type OwnedPokemon, type PokemonDetails } from '@/data/storage';
import {
  DEFAULT_LEVEL,
  digitsOnly,
  levelInput,
  parseLevel,
  NICKNAME_MAX_LENGTH,
  trainerIdFits,
  trainerIdMaxLength,
  trainerNameMaxLength,
} from '@/domain/game-limits';
import { ballLabelIsHisuian, ballsForGame, defaultBallId, displayedBallId } from '@/domain/balls';
import { originDexOptions, type OriginPokedex } from '@/domain/origin';
import { ALPHA_ORIGIN_GROUPS, canOriginateIn } from '@/domain/origin-availability';
import { BallIcon } from '@/features/assets/ball-icon';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { formLabel } from '@/features/dex/form-label';
import { openPokedexDetail, PokedexLink } from '@/features/pokedex/pokedex-link';
import { useTrainerFields, useTrainerPairs } from '@/features/saves/use-trainer-fields';
import { colors, fonts, radius, spacing } from '@/theme';

import { PokemonSummary } from './pokemon-summary';

type PokemonSheetProps = {
  pokemon: OwnedPokemon | null;
  location: string;
  reference: ReferenceData;
  saveGame?: Game;
  canSendToHome: boolean;
  lockedNote?: string;
  startEditing: boolean;
  onSave: (details: Partial<PokemonDetails>) => void;
  onSendToHome: () => void;
  onDelete: () => void;
  onClose: () => void;
};

export function PokemonSheet(props: PokemonSheetProps) {
  const { t } = useTranslation();
  const dirty = useRef(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const pendingDetails = useRef<(() => void) | null>(null);
  const pokemonId = props.pokemon?.id ?? null;
  const editing = pokemonId !== null && (props.startEditing || editingId === pokemonId);
  const backToSummary = editing && !props.startEditing;

  function leave() {
    dirty.current = false;
    if (backToSummary) setEditingId(null);
    else props.onClose();
  }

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
    else leave();
  }

  function discard() {
    setConfirmingDiscard(false);
    const go = pendingDetails.current;
    pendingDetails.current = null;
    dirty.current = false;
    if (go) {
      props.onClose();
      go();
    } else leave();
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
      {props.pokemon && !editing ? (
        <PokemonSummary
          pokemon={props.pokemon}
          location={props.location}
          reference={props.reference}
          saveGame={props.saveGame}
          canSendToHome={props.canSendToHome}
          lockedNote={props.lockedNote}
          onEdit={() => setEditingId(props.pokemon?.id ?? null)}
          onSendToHome={props.onSendToHome}
          onOpenDetails={openDetails}
          onClose={props.onClose}
        />
      ) : null}
      {props.pokemon && editing ? (
        <PokemonDetailsForm
          key={props.pokemon.id}
          {...props}
          pokemon={props.pokemon}
          onSave={(details) => {
            dirty.current = false;
            props.onSave(details);
            if (backToSummary) setEditingId(null);
          }}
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

type GenderOption = FormGender | 'none';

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
  saveGame,
  canSendToHome,
  lockedNote,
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
  const initialLevel = String(pokemon.level ?? DEFAULT_LEVEL);
  const initialBallId = pokemon.ballId ?? defaultBallId(reference.balls);
  const [level, setLevel] = useState(initialLevel);
  const [isAlpha, setIsAlpha] = useState(pokemon.isAlpha);
  const [hasGigantamax, setHasGigantamax] = useState(pokemon.hasGigantamax);
  const [gender, setGender] = useState<FormGender | null>(pokemon.gender);
  const [ballId, setBallId] = useState(initialBallId);
  const [originGameId, setOriginGameId] = useState(pokemon.originGameId);
  const [originPokedexId, setOriginPokedexId] = useState(pokemon.originPokedexId);
  const [originDexNational, setOriginDexNational] = useState(pokemon.originDexNational);
  const trainerPairs = useTrainerPairs({ skipPokemon: (entry) => entry.id === pokemon.id });
  const trainer = useTrainerFields(pokemon.otName ?? '', pokemon.otId ?? '', trainerPairs);
  const { name: otName, id: otId } = trainer;
  const [showRequired, setShowRequired] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const shownBallId = displayedBallId(ballId, reference, saveGame?.versionGroupId ?? null);
  const ball = reference.balls.find((candidate) => candidate.id === shownBallId);
  const trueBall =
    shownBallId !== ballId ? reference.balls.find((candidate) => candidate.id === ballId) : undefined;

  const dirty =
    nickname !== (pokemon.nickname ?? '') ||
    isShiny !== pokemon.isShiny ||
    level !== initialLevel ||
    isAlpha !== pokemon.isAlpha ||
    hasGigantamax !== pokemon.hasGigantamax ||
    gender !== pokemon.gender ||
    ballId !== initialBallId ||
    originGameId !== pokemon.originGameId ||
    originPokedexId !== pokemon.originPokedexId ||
    originDexNational !== pokemon.originDexNational ||
    otName !== (pokemon.otName ?? '') ||
    otId !== (pokemon.otId ?? '');

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const genderRate = species?.genderRate ?? -1;
  const chooseGender = form?.gender === null && genderRate > 0 && genderRate < 8;
  const canGigantamax = form !== undefined && reference.gigantamaxSpecies.has(form.speciesId);
  const originGame = reference.games.find((game) => game.id === originGameId);
  const otLimit = trainerNameMaxLength(originGame?.generationId);
  const otTooLong = otName.trim().length > otLimit;
  const otIdInvalid = !trainerIdFits(otId.trim(), originGame?.generationId);
  const detailsInvalid = otTooLong || otIdInvalid || trainer.taken !== null;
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
          (game.offeredAsOrigin &&
            canOriginateIn(
              { id: form.id, speciesId: form.speciesId, regional: form.kind === 'regional' },
              game.versionGroupId,
              availability,
            )),
      )
    : reference.games.filter((game) => game.id === pokemon.originGameId || game.offeredAsOrigin);
  const inSave = saveGame !== undefined;
  const dexOptionsFor = (versionGroupId: number | undefined) =>
    versionGroupId !== undefined && form
      ? originDexOptions(reference.pokedexes, reference.dexNumbers, versionGroupId, form.speciesId)
      : [];
  const baseDexOptions = dexOptionsFor(inSave ? saveGame.versionGroupId : originGame?.versionGroupId);
  const currentDex = reference.pokedexes.find(
    (dex) =>
      dex.id === pokemon.originPokedexId &&
      form !== undefined &&
      reference.dexNumbers.get(dex.id)?.has(form.speciesId) === true,
  );
  const dexOptions =
    !inSave && currentDex && !baseDexOptions.includes(currentDex)
      ? [...baseDexOptions, currentDex]
      : baseDexOptions;
  const chosenDex = dexOptions.some((dex) => dex.id === originPokedexId) ? originPokedexId : null;
  const useNational = !inSave && (originDexNational || chosenDex === null);
  const dexValue = useNational ? NATIONAL_DEX : (chosenDex ?? dexOptions[0]?.id ?? null);
  const missing = {
    level: parseLevel(level) === null,
    origin: originGameId === null,
    gender: chooseGender && gender === null,
    ball: ballId === null,
    otName: otName.trim() === '',
    otId: otId.trim() === '',
  };
  const incomplete = Object.values(missing).some(Boolean);
  const requiredError = (field: keyof typeof missing) =>
    showRequired && missing[field] ? t('boxes.pokemon.required') : null;
  const keptBallId = displayedBallId(initialBallId, reference, saveGame?.versionGroupId ?? null);
  const ballOptions = ballsForGame(reference.balls, reference, saveGame?.versionGroupId ?? null, keptBallId);
  const ballName = (option: Ball) =>
    ballLabelIsHisuian(option) ? t('boxes.pokemon.hisuianBall', { name: option.name }) : option.name;

  function dexLabel(dex: OriginPokedex) {
    const number = form ? reference.dexNumbers.get(dex.id)?.get(form.speciesId) : undefined;
    return number === undefined ? dex.name : `${dex.name} · #${number}`;
  }

  function save() {
    if (incomplete) {
      setShowRequired(true);
      return;
    }
    onSave({
      nickname: nickname.trim() || null,
      isShiny,
      level: parseLevel(level),
      isAlpha,
      hasGigantamax: canGigantamax && hasGigantamax,
      gender,
      ballId,
      originGameId,
      originPokedexId: useNational ? null : dexValue,
      originDexNational: useNational,
      otName: otName.trim(),
      otId: otId.trim(),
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
          required
          error={requiredError('level')}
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
          <Text style={styles.fieldLabel}>
            {t('boxes.pokemon.gender')}
            <Text style={styles.required}> *</Text>
          </Text>
          <SegmentedControl<GenderOption>
            options={[
              {
                value: 'male',
                label: `${genderGlyph('male')} ${t('dex.forms.male')}`,
                testID: 'pokemon-gender-male',
              },
              {
                value: 'female',
                label: `${genderGlyph('female')} ${t('dex.forms.female')}`,
                testID: 'pokemon-gender-female',
              },
            ]}
            value={gender ?? 'none'}
            onChange={(value) => setGender(value === 'none' ? null : value)}
          />
          {requiredError('gender') ? (
            <Text style={styles.error} accessibilityRole="alert">
              {requiredError('gender')}
            </Text>
          ) : null}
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
          value={shownBallId}
          placeholder={t('boxes.pokemon.notSet')}
          hint={trueBall ? t('boxes.pokemon.originalBall', { name: ballName(trueBall) }) : undefined}
          clearable={false}
          required
          options={ballOptions.map((ball) => ({
            value: ball.id,
            label: ballName(ball),
            icon: <BallIcon slug={ball.slug} size={22} />,
          }))}
          onChange={(value) => setBallId(value === keptBallId ? initialBallId : value)}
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
          clearable={false}
          required
          error={requiredError('origin')}
          options={originGames.map((game) => ({
            value: game.id,
            label: game.name,
            detail: t('boxes.pokemon.generation', { number: game.generationId }),
          }))}
          onChange={(value) => {
            setOriginGameId(value);
            const group = reference.games.find((game) => game.id === value)?.versionGroupId;
            if (group !== undefined && !ALPHA_ORIGIN_GROUPS.has(group)) setIsAlpha(false);
            if (inSave) return;
            const first = dexOptionsFor(group)[0];
            setOriginPokedexId(first?.id ?? null);
            setOriginDexNational(first === undefined);
          }}
          testID="pokemon-origin"
        />
      ),
    },
  );
  if (inSave ? dexOptions.length > 0 : form !== undefined) {
    fields.push({
      key: 'origin-dex',
      node: (
        <SelectField
          label={t('boxes.pokemon.originDex')}
          value={dexValue}
          placeholder={t('boxes.pokemon.noDex')}
          clearable={false}
          required
          options={[
            ...dexOptions.map((dex) => ({ value: dex.id, label: dexLabel(dex) })),
            ...(inSave
              ? []
              : [
                  {
                    value: NATIONAL_DEX,
                    label: form
                      ? t('boxes.pokemon.nationalDexNumber', { number: form.speciesId })
                      : t('boxes.pokemon.nationalDex'),
                  },
                ]),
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
          onChangeText={trainer.changeName}
          maxLength={otLimit}
          required
          error={otTooLong ? t('saveForm.trainerNameTooLong', { max: otLimit }) : requiredError('otName')}
          testID="pokemon-ot-name"
        />
      ),
    },
    {
      key: 'ot-id',
      node: (
        <TextField
          label={t('boxes.pokemon.otId')}
          value={otId}
          onChangeText={(value) => trainer.changeId(digitsOnly(value))}
          inputMode="numeric"
          maxLength={trainerIdMaxLength(originGame?.generationId)}
          required
          error={
            otIdInvalid
              ? t('saveForm.trainerIdOutOfRange')
              : trainer.taken
                ? t('saveForm.trainerIdTaken', { name: trainer.taken })
                : requiredError('otId')
          }
          testID="pokemon-ot-id"
        />
      ),
    },
  );

  const locked = lockedNote !== undefined;
  const markToggles = (
    <View style={styles.marks} pointerEvents={locked ? 'none' : 'auto'}>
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
          <View
            key={row.map((field) => field.key).join('-')}
            style={pair}
            pointerEvents={locked ? 'none' : 'auto'}>
            {row.map((field) => (
              <View key={field.key} style={half}>
                {field.node}
              </View>
            ))}
            {wide && row.length === 1 ? <View style={half} /> : null}
          </View>
        ))}
        {wide || locked ? null : sideActions}
      </ModalBody>
      <ModalFooter>
        {locked ? (
          <Text style={styles.lockedNote} testID="pokemon-locked">
            {lockedNote}
          </Text>
        ) : wide ? (
          <>
            {sideActions}
            <View style={styles.spacer} />
            <Button label={t('common.save')} onPress={save} disabled={detailsInvalid} testID="pokemon-save" />
          </>
        ) : (
          <View style={styles.spacer}>
            <Button
              label={t('common.save')}
              onPress={save}
              disabled={detailsInvalid}
              block
              testID="pokemon-save"
            />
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
  lockedNote: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 13,
    paddingVertical: spacing.sm,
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
    fontFamily: fonts.medium,
  },
  required: {
    color: colors.accent,
  },
  error: {
    color: colors.accent,
    fontFamily: fonts.regular,
    fontSize: 12,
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
