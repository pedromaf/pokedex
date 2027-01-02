import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { GenderSymbol, type GenderMark } from '@/components/gender-symbol';
import { type OwnedPokemon } from '@/data/storage';
import { BallIcon } from '@/features/assets/ball-icon';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { colors, radius } from '@/theme';
import { ShinyIcon } from '@/components/shiny-icon';
import { AlphaIcon, GigantamaxIcon } from '@/components/special-marks';

import { DRAG_HOLD_MS, DRAG_MIN_DISTANCE } from './drag-context';

const NAME_MIN_SIZE = 64;
const BADGE_MIN_SIZE = 44;
const GENDER_MIN_SIZE = 72;

export type SlotBadge = {
  origin: string | null;
  number: number | null;
  ball: string | null;
  gender: GenderMark | null;
};

type BoxSlotProps = {
  pokemon: OwnedPokemon | null;
  size: number;
  label: string;
  badge: SlotBadge | null;
  hovered: boolean;
  dragging: boolean;
  selecting: boolean;
  selected: boolean;
  inArea: boolean;
  changed: boolean;
  focused: boolean;
  dimmed: boolean;
  dragSource: boolean;
  onPress: () => void;
  onGestureStart: (x: number, y: number) => void;
  onGestureMove: (x: number, y: number) => void;
  onGestureEnd: (x: number, y: number, canceled: boolean) => void;
  isRecentGesture: () => boolean;
  testID: string;
};

function BoxSlotView({
  pokemon,
  size,
  label,
  badge,
  hovered,
  dragging,
  selecting,
  selected,
  inArea,
  changed,
  focused,
  dimmed,
  dragSource,
  onPress,
  onGestureStart,
  onGestureMove,
  onGestureEnd,
  isRecentGesture,
  testID,
}: BoxSlotProps) {
  const pan = usePanGesture({
    minDistance: DRAG_MIN_DISTANCE,
    activateAfterLongPress: DRAG_HOLD_MS,
    runOnJS: true,
    enabled: pokemon !== null || dragSource || selecting,
    onActivate: (event) => onGestureStart(event.absoluteX, event.absoluteY),
    onUpdate: (event) => onGestureMove(event.absoluteX, event.absoluteY),
    onDeactivate: (event) => onGestureEnd(event.absoluteX, event.absoluteY, event.canceled),
  });
  const markSize = Math.max(11, Math.round(size * 0.16));
  const badgeFont = Math.min(12, Math.max(9, Math.round(size * 0.1)));
  const showRow =
    badge !== null &&
    size >= BADGE_MIN_SIZE &&
    (badge.origin !== null || badge.number !== null || (badge.gender !== null && size >= GENDER_MIN_SIZE));

  return (
    <GestureDetector gesture={pan}>
      <View style={{ width: size, height: size }} collapsable={false}>
        <Pressable
          accessibilityRole={selecting ? 'checkbox' : 'button'}
          accessibilityLabel={label}
          accessibilityState={selecting ? { checked: selected } : undefined}
          onPress={() => {
            if (!isRecentGesture()) onPress();
          }}
          testID={testID}
          style={({ pressed }) => [
            styles.slot,
            changed && styles.changed,
            focused && styles.focused,
            selected && styles.selected,
            inArea && styles.inArea,
            hovered && styles.hovered,
            pressed && styles.pressed,
          ]}>
          {({ hovered: pointerOver }) => (
            <>
              {pokemon ? (
                <View
                  style={[styles.content, dimmed && styles.dimmed, dragging && styles.dragging]}
                  pointerEvents="none">
                  <PokemonSprite formId={pokemon.formId} shiny={pokemon.isShiny} size={size - 6} />
                  {pokemon.isShiny || pokemon.isAlpha || pokemon.hasGigantamax ? (
                    <View style={styles.marks}>
                      {pokemon.isShiny ? <ShinyIcon size={markSize} /> : null}
                      {pokemon.isAlpha ? <AlphaIcon size={markSize} /> : null}
                      {pokemon.hasGigantamax ? <GigantamaxIcon size={markSize} /> : null}
                    </View>
                  ) : null}
                  {badge?.ball ? (
                    <View style={styles.ball}>
                      <BallIcon slug={badge.ball} size={markSize + 3} />
                    </View>
                  ) : null}
                </View>
              ) : null}
              {pokemon && pointerOver && !dragging && size >= NAME_MIN_SIZE ? (
                <Text style={styles.name} numberOfLines={1} pointerEvents="none">
                  {label}
                </Text>
              ) : pokemon && showRow && !dragging ? (
                <View style={styles.badgeRow} pointerEvents="none">
                  {badge.origin !== null || badge.number !== null ? (
                    <Text
                      style={[styles.chip, { fontSize: badgeFont, lineHeight: badgeFont + 3 }]}
                      numberOfLines={1}>
                      {badge.origin}
                      {badge.number !== null ? (
                        <Text style={styles.chipNumber}>{`${badge.origin ? ' ' : ''}#${badge.number}`}</Text>
                      ) : null}
                    </Text>
                  ) : (
                    <View />
                  )}
                  {badge.gender && size >= GENDER_MIN_SIZE ? (
                    <GenderSymbol gender={badge.gender} size={badgeFont + 2} />
                  ) : null}
                </View>
              ) : null}
              {selected ? (
                <View style={styles.check} pointerEvents="none">
                  <Text style={styles.checkGlyph}>✓</Text>
                </View>
              ) : null}
            </>
          )}
        </Pressable>
      </View>
    </GestureDetector>
  );
}

export const BoxSlot = memo(BoxSlotView);

const styles = StyleSheet.create({
  slot: {
    flex: 1,
    margin: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  hovered: {
    borderColor: colors.accent,
    backgroundColor: colors.border,
  },
  selected: {
    borderColor: colors.sandbox,
    backgroundColor: colors.sandboxTint,
  },
  changed: {
    borderColor: colors.sandbox,
  },
  dimmed: {
    opacity: 0.18,
  },
  focused: {
    borderColor: colors.text,
    backgroundColor: colors.accentTint,
  },
  inArea: {
    borderColor: colors.sandbox,
    borderStyle: 'dashed',
    backgroundColor: colors.sandboxTint,
  },
  check: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.sandbox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkGlyph: {
    color: colors.text,
    fontSize: 9,
    lineHeight: 10,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragging: {
    opacity: 0.25,
  },
  name: {
    position: 'absolute',
    left: 3,
    right: 3,
    bottom: 3,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.background,
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    overflow: 'hidden',
  },
  marks: {
    position: 'absolute',
    top: 1,
    right: 1,
    gap: 1,
  },
  ball: {
    position: 'absolute',
    top: 1,
    left: 1,
  },
  badgeRow: {
    position: 'absolute',
    left: 3,
    right: 3,
    bottom: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 2,
  },
  chip: {
    flexShrink: 1,
    paddingHorizontal: 3,
    borderRadius: 4,
    backgroundColor: 'rgba(14, 16, 20, 0.78)',
    color: colors.text,
    fontWeight: '700',
    overflow: 'hidden',
  },
  chipNumber: {
    color: colors.textMuted,
    fontWeight: '600',
  },
});
