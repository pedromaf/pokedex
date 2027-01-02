import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GenderSymbol } from '@/components/gender-symbol';
import { ModalBody, ModalFooter, ModalHeader, useModalLayout } from '@/components/modal-card';
import { ShinyIcon } from '@/components/shiny-icon';
import { AlphaIcon, GigantamaxIcon } from '@/components/special-marks';
import { useHover } from '@/components/use-hover';
import { useWebTitle } from '@/components/use-web-title';
import { usePokedataCommon } from '@/data/pokedata';
import { type Game, type ReferenceData } from '@/data/reference';
import { type OwnedPokemon } from '@/data/storage';
import { ballLabelIsHisuian, displayedBallId } from '@/domain/balls';
import { BallIcon } from '@/features/assets/ball-icon';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { openPokedexDetail, PokedexLink } from '@/features/pokedex/pokedex-link';
import { TypeBadge } from '@/features/pokedex/type-badge';
import { colors, fonts, radius, spacing } from '@/theme';

type PokemonSummaryProps = {
  pokemon: OwnedPokemon;
  location: string;
  reference: ReferenceData;
  saveGame?: Game;
  canSendToHome: boolean;
  lockedNote?: string;
  onEdit: () => void;
  onSendToHome: () => void;
  onOpenDetails: (go: () => void) => void;
  onClose: () => void;
};

export function PokemonSummary({
  pokemon,
  location,
  reference,
  saveGame,
  canSendToHome,
  lockedNote,
  onEdit,
  onSendToHome,
  onOpenDetails,
  onClose,
}: PokemonSummaryProps) {
  const { t } = useTranslation();
  const { wide } = useModalLayout();
  const { play } = useCry(pokemon.formId);
  const common = usePokedataCommon();
  const form = reference.forms.get(pokemon.formId);
  const species = form ? reference.species.get(form.speciesId) : undefined;
  const shownBallId =
    pokemon.ballId === null
      ? null
      : displayedBallId(pokemon.ballId, reference, saveGame?.versionGroupId ?? null);
  const ball = reference.balls.find((candidate) => candidate.id === shownBallId);
  const originGame = reference.games.find((game) => game.id === pokemon.originGameId);
  const originDex = reference.pokedexes.find((dex) => dex.id === pokemon.originPokedexId);
  const dexNumber =
    originDex && form ? reference.dexNumbers.get(originDex.id)?.get(form.speciesId) : undefined;
  const variety = form
    ? Object.values(common.data?.varieties ?? {}).find((entry) => entry.slug === form.slug)
    : undefined;
  const typeIds = variety?.types ?? (form ? common.data?.speciesTypes?.[form.speciesId] : undefined) ?? [];
  const types = typeIds
    .map((typeId) => common.data?.types[typeId]?.slug)
    .filter((slug) => slug !== undefined);
  const nickname = pokemon.nickname?.trim();
  const notSet = t('boxes.pokemon.notSet');

  const originDexLabel = pokemon.originDexNational
    ? form
      ? t('boxes.pokemon.nationalDexNumber', { number: form.speciesId })
      : t('boxes.pokemon.nationalDex')
    : originDex
      ? dexNumber === undefined
        ? originDex.name
        : `${originDex.name} · #${dexNumber}`
      : notSet;

  const facts: { key: string; label: string; value: ReactNode }[] = [
    {
      key: 'ball',
      label: t('boxes.pokemon.ball'),
      value: ball ? (
        <View style={styles.inline}>
          <BallIcon slug={ball.slug} size={22} />
          <Text style={styles.value}>
            {ballLabelIsHisuian(ball) ? t('boxes.pokemon.hisuianBall', { name: ball.name }) : ball.name}
          </Text>
        </View>
      ) : (
        notSet
      ),
    },
    {
      key: 'origin',
      label: t('boxes.pokemon.origin'),
      value: originGame
        ? `${originGame.name} · ${t('boxes.pokemon.generation', { number: originGame.generationId })}`
        : notSet,
    },
    { key: 'origin-dex', label: t('boxes.pokemon.originDex'), value: originDexLabel },
    { key: 'ot-name', label: t('boxes.pokemon.otName'), value: pokemon.otName || notSet },
    { key: 'ot-id', label: t('boxes.pokemon.otId'), value: pokemon.otId || notSet },
    { key: 'location', label: t('boxes.pokemon.place'), value: location },
  ];

  const locked = lockedNote !== undefined;

  return (
    <>
      <ModalHeader
        title={nickname || species?.name || ''}
        subtitle={
          <>
            <Text style={styles.subtitle}>
              {[nickname ? species?.name : null, form?.formName ?? null].filter(Boolean).join(' · ')}
            </Text>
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
            <PokemonSprite formId={pokemon.formId} shiny={pokemon.isShiny} size={88} />
            {ball ? (
              <View style={styles.headerBall}>
                <BallIcon slug={ball.slug} size={28} />
              </View>
            ) : null}
          </Pressable>
        }
        trailing={locked ? undefined : <EditButton onPress={onEdit} />}
        onClose={onClose}
        closeTestID="pokemon-sheet-close"
      />
      <ModalBody>
        <View style={styles.badges}>
          <View style={styles.level} testID="pokemon-summary-level">
            <Text style={styles.levelLabel}>{t('boxes.pokemon.levelShort')}</Text>
            <Text style={styles.levelValue}>{pokemon.level ?? '—'}</Text>
          </View>
          {pokemon.gender ? <GenderSymbol gender={pokemon.gender} size={20} /> : null}
          {types.map((slug) => (
            <TypeBadge key={slug} slug={slug} compact />
          ))}
          <View style={styles.marks}>
            {pokemon.isShiny ? <ShinyIcon size={20} /> : null}
            {pokemon.isAlpha ? <AlphaIcon size={22} /> : null}
            {pokemon.hasGigantamax ? <GigantamaxIcon size={22} /> : null}
          </View>
        </View>
        <View style={[styles.facts, wide && styles.factsWide]}>
          {facts.map((fact) => (
            <View
              key={fact.key}
              style={[styles.fact, wide && styles.factWide]}
              testID={`pokemon-summary-${fact.key}`}>
              <Text style={styles.label}>{fact.label}</Text>
              {typeof fact.value === 'string' ? <Text style={styles.value}>{fact.value}</Text> : fact.value}
            </View>
          ))}
        </View>
      </ModalBody>
      {locked || canSendToHome ? (
        <ModalFooter>
          {locked ? (
            <Text style={styles.lockedNote} testID="pokemon-locked">
              {lockedNote}
            </Text>
          ) : (
            <Button
              label={t('boxes.pokemon.sendToHome')}
              variant="secondary"
              onPress={onSendToHome}
              block={!wide}
              testID="pokemon-send-home"
            />
          )}
        </ModalFooter>
      ) : null}
    </>
  );
}

function EditButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const titleRef = useWebTitle(t('boxes.pokemon.edit'));

  return (
    <Pressable
      ref={titleRef}
      accessibilityRole="button"
      accessibilityLabel={t('boxes.pokemon.edit')}
      onPress={onPress}
      testID="pokemon-edit"
      {...hoverProps}
      style={({ pressed }) => [styles.edit, (hovered || pressed) && styles.editActive]}>
      <MaterialCommunityIcons name="pencil" size={18} color={colors.text} />
    </Pressable>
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
  edit: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editActive: {
    borderColor: colors.textMuted,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  level: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
  },
  levelLabel: {
    color: colors.textMuted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  levelValue: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  marks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginLeft: 'auto',
  },
  facts: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  factsWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  fact: {
    gap: 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  factWide: {
    width: '50%',
  },
  label: {
    color: colors.textMuted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  value: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 15,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  lockedNote: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 13,
    paddingVertical: spacing.sm,
  },
});
