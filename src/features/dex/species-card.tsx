import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useWebContextMenu } from '@/components/use-web-context-menu';
import { useWebTitle } from '@/components/use-web-title';
import { type DexEntry, type EntryStatus } from '@/domain/dex';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { colors, radius, spacing } from '@/theme';

type SpeciesCardProps = {
  entry: DexEntry;
  name: string;
  status: EntryStatus;
  spriteFormId: number;
  formsDone: number;
  shiny: boolean;
  spriteShiny?: boolean;
  onPress: (entry: DexEntry) => void;
  onLongPress: (entry: DexEntry) => void;
};

function SpeciesCardView({
  entry,
  name,
  status,
  spriteFormId,
  formsDone,
  shiny,
  spriteShiny = false,
  onPress,
  onLongPress,
}: SpeciesCardProps) {
  const { t } = useTranslation();
  const formsTotal = entry.formIds.length;
  const multiForm = formsTotal > 1;
  const partial = multiForm && status === 'caught' && formsDone < formsTotal;
  const menuRef = useWebContextMenu(() => onLongPress(entry));
  useWebTitle(`${name} · ${t(status === 'none' ? 'dex.status.unmarked' : `dex.status.${status}`)}`, menuRef);

  return (
    <Pressable
      ref={menuRef}
      accessibilityRole="button"
      accessibilityLabel={status === 'none' ? name : `${name}, ${t(`dex.status.${status}`)}`}
      onPress={() => onPress(entry)}
      onLongPress={() => onLongPress(entry)}
      testID={`species-card-${entry.speciesId}`}
      style={({ pressed }) => [
        styles.card,
        status === 'caught' && (partial ? styles.partial : styles.caught),
        pressed && styles.pressed,
      ]}>
      <View style={styles.top}>
        <Text style={styles.number}>{String(entry.entryNumber).padStart(3, '0')}</Text>
        {shiny ? <Text style={styles.shiny}>★</Text> : null}
      </View>
      <View style={[styles.sprite, status === 'none' && styles.unseen, status === 'seen' && styles.seen]}>
        <PokemonSprite formId={spriteFormId} shiny={spriteShiny} size={64} />
      </View>
      <Text style={[styles.name, status === 'none' && styles.mutedName]} numberOfLines={1}>
        {name}
      </Text>
      <View style={styles.bottom}>
        {multiForm ? (
          <Text style={[styles.forms, formsDone === formsTotal && styles.formsComplete]}>
            ◈ {formsDone}/{formsTotal}
          </Text>
        ) : (
          <View />
        )}
        <View
          style={[
            styles.dot,
            status === 'seen' && styles.dotSeen,
            status === 'caught' && (partial ? styles.dotPartial : styles.dotCaught),
          ]}
        />
      </View>
    </Pressable>
  );
}

export const SpeciesCard = memo(SpeciesCardView);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    margin: spacing.xs,
    padding: spacing.sm,
    gap: 2,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  caught: {
    borderColor: colors.caught,
  },
  partial: {
    borderColor: colors.partial,
  },
  pressed: {
    opacity: 0.7,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  number: {
    color: colors.textMuted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  shiny: {
    color: colors.shiny,
    fontSize: 12,
  },
  sprite: {
    alignItems: 'center',
  },
  unseen: {
    opacity: 0.3,
  },
  seen: {
    opacity: 0.65,
  },
  name: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  mutedName: {
    color: colors.textMuted,
  },
  bottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 14,
  },
  forms: {
    color: colors.textMuted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  formsComplete: {
    color: colors.caught,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  dotSeen: {
    borderColor: colors.textMuted,
    backgroundColor: colors.textMuted,
  },
  dotCaught: {
    borderColor: colors.caught,
    backgroundColor: colors.caught,
  },
  dotPartial: {
    borderColor: colors.partial,
    backgroundColor: colors.partial,
  },
});
