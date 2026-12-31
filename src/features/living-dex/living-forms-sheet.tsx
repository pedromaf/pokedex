import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ModalBody, ModalCard, ModalHeader, useModalLayout } from '@/components/modal-card';
import { ShinyIcon } from '@/components/shiny-icon';
import { type Form, useReferenceData } from '@/data/reference';
import { type Box, findFirstFreeSlot, type OwnedPokemon, useCreatePokemon } from '@/data/storage';
import { useStorageSessionActive } from '@/data/transfer-session';
import { defaultBallId } from '@/domain/balls';
import { type DexEntry } from '@/domain/dex';
import { DEFAULT_LEVEL } from '@/domain/game-limits';
import { type LivingDexMode } from '@/domain/living-dex';
import { type Connection } from '@/domain/transfer';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { openPokedexDetail, PokedexLink } from '@/features/pokedex/pokedex-link';
import { boxName } from '@/features/boxes/box-name';
import { formLabel } from '@/features/dex/form-label';
import { colors, radius, spacing, useLayout } from '@/theme';

export type PokemonLocation = {
  pokemonId: string;
  kind: Connection;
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
  onSearchForm: (formId: number) => void;
  onSearchSpecies: (speciesId: number) => void;
  onClose: () => void;
};

export function LivingFormsSheet({
  entry,
  speciesName,
  mode,
  forms,
  obtained,
  locate,
  onSearchForm,
  onSearchSpecies,
  onClose,
}: SheetProps) {
  const { t } = useTranslation();
  const { wide } = useModalLayout();

  if (!entry) return null;
  const grid = wide && entry.formIds.length > 1;

  return (
    <ModalCard visible onRequestClose={onClose} size={grid ? 'lg' : 'md'} testID="living-forms-sheet">
      <ModalHeader
        eyebrow={`#${String(entry.entryNumber).padStart(3, '0')}`}
        title={
          <>
            {speciesName}
            {mode === 'shiny' ? (
              <>
                {' '}
                <ShinyIcon size={18} />
              </>
            ) : null}
          </>
        }
        subtitle={
          <PokedexLink
            onPress={() => {
              onClose();
              openPokedexDetail(entry.speciesId);
            }}
            testID="living-forms-pokedex"
          />
        }
        onClose={onClose}
        closeTestID="living-forms-close">
        <View style={styles.headerActions}>
          {entry.formIds.some((formId) => obtained.has(formId)) ? (
            <View style={styles.bulk}>
              <Button
                label={t('livingDex.searchSpecies')}
                variant="secondary"
                onPress={() => onSearchSpecies(entry.speciesId)}
                testID="living-search-species"
              />
            </View>
          ) : null}
          <AddMissing
            forms={entry.formIds.flatMap((formId) => {
              const form = forms.get(formId);
              return form && !obtained.has(formId) ? [form] : [];
            })}
            mode={mode}
          />
        </View>
      </ModalHeader>
      <ModalBody contentContainerStyle={[styles.list, grid && styles.grid]}>
        {entry.formIds.map((formId) => {
          const form = forms.get(formId);
          if (!form) return null;
          const pokemon = obtained.get(formId);
          return (
            <View key={formId} style={grid && styles.gridItem}>
              <FormRow
                form={form}
                mode={mode}
                pokemon={pokemon}
                location={pokemon ? locate(pokemon) : null}
                onSearch={onSearchForm}
                compact={grid}
              />
            </View>
          );
        })}
      </ModalBody>
    </ModalCard>
  );
}

function AddMissing({ forms, mode }: { forms: Form[]; mode: LivingDexMode }) {
  const { t } = useTranslation();
  const createPokemon = useCreatePokemon();
  const reference = useReferenceData();
  const homeLocked = useStorageSessionActive('home');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (forms.length < 2) return null;

  async function addAll() {
    if (homeLocked) {
      setMessage(t('boxes.session.homeBlocked'));
      return;
    }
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
          level: DEFAULT_LEVEL,
          ballId: defaultBallId(reference.data?.balls ?? []),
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
  onSearch: (formId: number) => void;
  compact: boolean;
};

const NARROW_ROW = 480;

function FormRow({ form, mode, pokemon, location, onSearch, compact }: FormRowProps) {
  const { t } = useTranslation();
  const { contentWidth } = useLayout();
  const { play } = useCry(form.id);
  const createPokemon = useCreatePokemon();
  const homeLocked = useStorageSessionActive('home');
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
    if (homeLocked) {
      setMessage(t('boxes.session.homeBlocked'));
      return;
    }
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
      <View>
        {location ? (
          <Button
            label={t('livingDex.searchForm')}
            variant="secondary"
            onPress={() => onSearch(form.id)}
            testID={`living-search-${form.id}`}
          />
        ) : !pokemon ? (
          <Button
            label={t(compact || contentWidth < NARROW_ROW ? 'livingDex.addShort' : 'livingDex.add')}
            onPress={add}
            disabled={busy}
            testID={`living-add-${form.id}`}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bulk: {
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  list: {
    gap: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    flexBasis: '48%',
    flexGrow: 1,
  },
  row: {
    flexGrow: 1,
    minHeight: 84,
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
