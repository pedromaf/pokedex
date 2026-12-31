import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ModalBody, ModalCard, ModalHeader } from '@/components/modal-card';
import { type HomeDexEntry, type RegisteredSpecies } from '@/domain/home-dex';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { PokedexLink } from '@/features/pokedex/pokedex-link';
import { colors, spacing } from '@/theme';

type SheetProps = {
  entry: HomeDexEntry | null;
  speciesName: string;
  spriteFormId: number;
  record: RegisteredSpecies | undefined;
  originName: string | null;
  onSearchHome: (speciesId: number) => void;
  onOpenDetails: (speciesId: number) => void;
  onRemoveRegistration: (speciesId: number) => void;
  onClose: () => void;
};

export function HomeDexSpeciesSheet({
  entry,
  speciesName,
  spriteFormId,
  record,
  originName,
  onSearchHome,
  onOpenDetails,
  onRemoveRegistration,
  onClose,
}: SheetProps) {
  const { t } = useTranslation();

  if (!entry) return null;

  return (
    <ModalCard visible onRequestClose={onClose} size="sm" testID="home-dex-sheet">
      <ModalHeader
        eyebrow={`#${String(entry.entryNumber).padStart(3, '0')}`}
        title={speciesName}
        subtitle={<PokedexLink onPress={() => onOpenDetails(entry.speciesId)} testID="home-dex-pokedex" />}
        onClose={onClose}
        closeTestID="home-dex-sheet-close"
      />
      <ModalBody contentContainerStyle={styles.body}>
        <View style={styles.row}>
          <View style={!record && styles.unregistered}>
            <PokemonSprite formId={spriteFormId} size={72} />
          </View>
          <View style={styles.text}>
            <Text style={[styles.status, record && styles.registered]} testID="home-dex-sheet-status">
              {t(record ? 'homeDex.status.registered' : 'homeDex.status.missing')}
            </Text>
            <Text style={styles.detail}>
              {record?.copies === 0
                ? t('homeDex.registeredOnly')
                : originName
                  ? record
                    ? t('homeDex.originCopies', { count: record.copies, game: originName })
                    : t('homeDex.notRegisteredOrigin', { game: originName })
                  : record
                    ? t('homeDex.copies', { count: record.copies })
                    : t('homeDex.notRegistered')}
            </Text>
          </View>
        </View>
        {record?.copies === 0 ? (
          <Button
            label={t('homeDex.removeRegistration')}
            variant="secondary"
            onPress={() => onRemoveRegistration(entry.speciesId)}
            testID="home-dex-remove"
          />
        ) : null}
        {record && record.copies > 0 ? (
          <Button
            label={t('homeDex.searchHome')}
            variant="secondary"
            onPress={() => onSearchHome(entry.speciesId)}
            testID="home-dex-search-home"
          />
        ) : null}
      </ModalBody>
    </ModalCard>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  unregistered: {
    opacity: 0.3,
  },
  text: {
    flex: 1,
    gap: spacing.xs,
  },
  status: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '700',
  },
  registered: {
    color: colors.caught,
  },
  detail: {
    color: colors.textMuted,
    fontSize: 13,
  },
});
