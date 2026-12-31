import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ModalBody, ModalCard, ModalHeader, useModalLayout } from '@/components/modal-card';
import { ShinyIcon } from '@/components/shiny-icon';
import { type Form } from '@/data/reference';
import { type Box, type OwnedPokemon } from '@/data/storage';
import { type DexEntry } from '@/domain/dex';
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

  const stored = entry ? entry.formIds.filter((formId) => obtained.has(formId) && forms.has(formId)) : [];
  if (!entry || stored.length === 0) return null;
  const grid = wide && stored.length > 1;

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
        {stored.map((formId) => {
          const form = forms.get(formId);
          const pokemon = obtained.get(formId);
          if (!form || !pokemon) return null;
          return (
            <View key={formId} style={grid && styles.gridItem}>
              <FormRow form={form} mode={mode} location={locate(pokemon)} onSearch={onSearchForm} />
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
  location: PokemonLocation | null;
  onSearch: (formId: number) => void;
};

function FormRow({ form, mode, location, onSearch }: FormRowProps) {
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
    <View style={styles.row} testID={`living-form-${form.id}`}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('settings.assets.playCry')} onPress={play}>
        <PokemonSprite formId={form.id} shiny={mode === 'shiny'} size={64} />
      </Pressable>
      <View style={styles.rowBody}>
        <Text style={styles.formName}>{formLabel(form, t)}</Text>
        <Text style={styles.status} numberOfLines={2}>
          {location ? locationText(location) : t('boxes.pokemon.unboxed')}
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
