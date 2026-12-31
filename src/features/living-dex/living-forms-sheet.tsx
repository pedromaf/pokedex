import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ModalBody, ModalCard, ModalHeader, useModalLayout } from '@/components/modal-card';
import { ShinyIcon } from '@/components/shiny-icon';
import { type Form } from '@/data/reference';
import { type Box, type OwnedPokemon } from '@/data/storage';
import { type DexEntry } from '@/domain/dex';
import { type FormSet } from '@/domain/home-registry';
import { type LivingDexMode } from '@/domain/living-dex';
import { type Connection } from '@/domain/transfer';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { useCry } from '@/features/assets/use-cry';
import { openPokedexDetail, PokedexLink } from '@/features/pokedex/pokedex-link';
import { boxName } from '@/features/boxes/box-name';
import { formLabel } from '@/features/dex/form-label';
import { colors, radius, spacing } from '@/theme';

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
  registered: FormSet | null;
  locate: (pokemon: OwnedPokemon) => PokemonLocation | null;
  onRemoveRegistration: (formId: number) => void;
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
  registered,
  locate,
  onRemoveRegistration,
  onSearchForm,
  onSearchSpecies,
  onClose,
}: SheetProps) {
  const { t } = useTranslation();
  const { wide } = useModalLayout();

  const listed = entry
    ? entry.formIds.filter((formId) => (obtained.has(formId) || registered?.has(formId)) && forms.has(formId))
    : [];
  if (!entry || listed.length === 0) return null;
  const grid = wide && listed.length > 1;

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
          <Button
            label={t('livingDex.searchSpecies')}
            variant="secondary"
            onPress={() => onSearchSpecies(entry.speciesId)}
            testID="living-search-species"
          />
        </View>
      </ModalHeader>
      <ModalBody contentContainerStyle={[styles.list, grid && styles.grid]}>
        {listed.map((formId) => {
          const form = forms.get(formId);
          if (!form) return null;
          const pokemon = obtained.get(formId);
          return (
            <View key={formId} style={grid && styles.gridItem}>
              <FormRow
                form={form}
                mode={mode}
                stored={pokemon !== undefined}
                location={pokemon ? locate(pokemon) : null}
                onSearch={onSearchForm}
                onRemove={onRemoveRegistration}
              />
            </View>
          );
        })}
      </ModalBody>
    </ModalCard>
  );
}

type FormRowProps = {
  form: Form;
  mode: LivingDexMode;
  stored: boolean;
  location: PokemonLocation | null;
  onSearch: (formId: number) => void;
  onRemove: (formId: number) => void;
};

function FormRow({ form, mode, stored, location, onSearch, onRemove }: FormRowProps) {
  const { t } = useTranslation();
  const { play } = useCry(form.id);

  function locationText(where: PokemonLocation): string {
    return t('boxes.pokemon.location', {
      storage: t(`boxes.${where.kind}`),
      box: boxName(where.box, t),
      slot: where.slot + 1,
    });
  }

  return (
    <View style={[styles.row, !stored && styles.rowRegistered]} testID={`living-form-${form.id}`}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('settings.assets.playCry')} onPress={play}>
        <PokemonSprite formId={form.id} shiny={mode === 'shiny'} size={64} />
      </Pressable>
      <View style={styles.rowBody}>
        <Text style={styles.formName}>{formLabel(form, t)}</Text>
        <Text style={[styles.status, !stored && styles.statusRegistered]} numberOfLines={2}>
          {!stored
            ? t('livingDex.registeredOnly')
            : location
              ? locationText(location)
              : t('boxes.pokemon.unboxed')}
        </Text>
      </View>
      <View>
        {location ? (
          <Button
            label={t('livingDex.searchForm')}
            variant="secondary"
            onPress={() => onSearch(form.id)}
            testID={`living-search-${form.id}`}
          />
        ) : null}
        {stored ? null : (
          <Button
            label={t('livingDex.removeRegistration')}
            variant="secondary"
            onPress={() => onRemove(form.id)}
            testID={`living-remove-${form.id}`}
          />
        )}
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
    borderColor: colors.caught,
    padding: spacing.sm,
  },
  rowRegistered: {
    borderColor: colors.border,
  },
  statusRegistered: {
    color: colors.textMuted,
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
    color: colors.caught,
    fontSize: 13,
  },
});
