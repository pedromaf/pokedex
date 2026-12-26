import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PokeballSilhouette } from '@/components/pokeball-silhouette';
import { useWebContextMenu } from '@/components/use-web-context-menu';
import { useWebTitle } from '@/components/use-web-title';
import { ShinyIcon } from '@/components/shiny-icon';
import { type DexEntry, type DexStatus, type EntryStatus } from '@/domain/dex';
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
  statusLabel?: string;
  corner?: ReactNode;
  onPress: (entry: DexEntry) => void;
  onLongPress: (entry: DexEntry) => void;
  onToggle?: (entry: DexEntry, status: DexStatus) => void;
};

function SpeciesCardView({
  entry,
  name,
  status,
  spriteFormId,
  formsDone,
  shiny,
  spriteShiny = false,
  statusLabel,
  corner,
  onPress,
  onLongPress,
  onToggle,
}: SpeciesCardProps) {
  const { t } = useTranslation();
  const formsTotal = entry.formIds.length;
  const multiForm = formsTotal > 1;
  const partial = multiForm && status === 'caught' && formsDone < formsTotal;
  const menuRef = useWebContextMenu(() => onLongPress(entry));
  const label = statusLabel ?? t(status === 'none' ? 'dex.status.unmarked' : `dex.status.${status}`);
  useWebTitle(`${name} · ${label}`, menuRef);

  return (
    <Pressable
      ref={menuRef}
      accessibilityRole="button"
      accessibilityLabel={status === 'none' && !statusLabel ? name : `${name}, ${label}`}
      onPress={() => onPress(entry)}
      onLongPress={() => onLongPress(entry)}
      testID={`species-card-${entry.speciesId}`}
      style={({ pressed }) => [
        styles.card,
        status === 'caught' && (partial ? styles.partial : styles.caught),
        pressed && styles.pressed,
      ]}>
      <View style={styles.top}>
        {corner ?? <Text style={styles.number}>{String(entry.entryNumber).padStart(3, '0')}</Text>}
        {shiny ? <ShinyIcon size={13} /> : null}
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
        {onToggle ? (
          <View style={styles.toggles}>
            <StatusToggle
              status="seen"
              active={status !== 'none'}
              name={name}
              onPress={() => onToggle(entry, 'seen')}
              testID={`species-seen-${entry.speciesId}`}
            />
            <StatusToggle
              status="caught"
              active={status === 'caught'}
              name={name}
              onPress={() => onToggle(entry, 'caught')}
              testID={`species-caught-${entry.speciesId}`}
            />
          </View>
        ) : (
          <View
            style={[
              styles.dot,
              status === 'seen' && styles.dotSeen,
              status === 'caught' && (partial ? styles.dotPartial : styles.dotCaught),
            ]}
          />
        )}
      </View>
    </Pressable>
  );
}

export const SpeciesCard = memo(SpeciesCardView);

type StatusToggleProps = {
  status: DexStatus;
  active: boolean;
  name: string;
  onPress: () => void;
  testID: string;
};

function StatusToggle({ status, active, name, onPress, testID }: StatusToggleProps) {
  const { t } = useTranslation();
  const label = t(`dex.toggle.${status}.${active ? 'off' : 'on'}`, { name });
  const ref = useWebTitle(label);

  return (
    <Pressable
      ref={ref}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: active }}
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
      {status === 'seen' ? (
        <MaterialCommunityIcons
          name={active ? 'eye' : 'eye-outline'}
          size={17}
          color={active ? colors.text : colors.textMuted}
        />
      ) : active ? (
        <MaterialCommunityIcons name="pokeball" size={17} color={colors.text} />
      ) : (
        <PokeballSilhouette size={14} color={colors.textMuted} />
      )}
    </Pressable>
  );
}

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
  toggles: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  toggle: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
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
