import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ModalBody, ModalCard, ModalHeader } from '@/components/modal-card';
import { ShinyIcon } from '@/components/shiny-icon';
import { AlphaIcon, GigantamaxIcon } from '@/components/special-marks';
import { useHover } from '@/components/use-hover';
import { type ReferenceData } from '@/data/reference';
import { type OwnedPokemon, type Storage } from '@/data/storage';
import { type SearchResult } from '@/domain/box-search';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { formLabel } from '@/features/dex/form-label';
import { colors, radius, spacing } from '@/theme';

import { boxName } from './box-name';

type BoxSearchResultsProps = {
  visible: boolean;
  storage: Storage;
  storageLabel: string;
  results: SearchResult<OwnedPokemon>[];
  reference: ReferenceData;
  onPick: (result: SearchResult<OwnedPokemon>) => void;
  onClose: () => void;
};

export function BoxSearchResults({
  visible,
  storage,
  storageLabel,
  results,
  reference,
  onPick,
  onClose,
}: BoxSearchResultsProps) {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <ModalCard visible onRequestClose={onClose} size="md" testID="box-search-results-sheet">
      <ModalHeader
        title={t('boxes.search.resultsTitle')}
        subtitle={t('boxes.search.resultsCount', { count: results.length })}
        onClose={onClose}
        closeTestID="box-search-results-close"
      />
      <ModalBody contentContainerStyle={styles.list}>
        {results.length === 0 ? (
          <Text style={styles.empty} testID="box-search-empty">
            {t('boxes.search.empty')}
          </Text>
        ) : (
          results.map((result) => {
            const box = storage.boxes[result.boxIndex];
            return (
              <ResultRow
                key={result.pokemon.id}
                result={result}
                reference={reference}
                location={t('boxes.pokemon.location', {
                  storage: storageLabel,
                  box: box ? boxName(box, t) : '',
                  slot: result.slot + 1,
                })}
                onPick={onPick}
              />
            );
          })
        )}
      </ModalBody>
    </ModalCard>
  );
}

type ResultRowProps = {
  result: SearchResult<OwnedPokemon>;
  reference: ReferenceData;
  location: string;
  onPick: (result: SearchResult<OwnedPokemon>) => void;
};

function ResultRow({ result, reference, location, onPick }: ResultRowProps) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const { pokemon } = result;
  const form = reference.forms.get(pokemon.formId);
  const name = form ? (reference.species.get(form.speciesId)?.name ?? '') : '';
  const variant = form && (form.formName !== null || form.gender !== null) ? formLabel(form, t) : null;
  const details = [
    pokemon.nickname ? name : null,
    variant,
    pokemon.level !== null ? t('boxes.search.level', { level: pokemon.level }) : null,
  ].filter((part) => part !== null);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPick(result)}
      {...hoverProps}
      style={[styles.row, hovered && styles.rowHovered]}
      testID={`box-search-result-${pokemon.id}`}>
      <PokemonSprite formId={pokemon.formId} shiny={pokemon.isShiny} size={44} />
      <View style={styles.rowText}>
        <View style={styles.nameLine}>
          <Text style={styles.name} numberOfLines={1}>
            {pokemon.nickname ?? name}
          </Text>
          {pokemon.isShiny ? <ShinyIcon size={14} /> : null}
          {pokemon.isAlpha ? <AlphaIcon size={14} /> : null}
          {pokemon.hasGigantamax ? <GigantamaxIcon size={14} /> : null}
        </View>
        {details.length > 0 ? (
          <Text style={styles.detail} numberOfLines={1}>
            {details.join(' · ')}
          </Text>
        ) : null}
        <Text style={styles.location} numberOfLines={1}>
          {location}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.xs,
  },
  empty: {
    color: colors.textMuted,
    fontSize: 14,
    paddingVertical: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
  },
  rowHovered: {
    backgroundColor: colors.border,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    flexShrink: 1,
  },
  detail: {
    color: colors.textMuted,
    fontSize: 12,
  },
  location: {
    color: colors.accent,
    fontSize: 12,
  },
});
