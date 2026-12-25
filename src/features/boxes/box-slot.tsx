import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { type OwnedPokemon } from '@/data/storage';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { colors, radius } from '@/theme';
import { ShinyIcon } from '@/components/shiny-icon';

const NAME_MIN_SIZE = 64;

type BoxSlotProps = {
  pokemon: OwnedPokemon | null;
  size: number;
  label: string;
  hovered: boolean;
  dragging: boolean;
  selecting: boolean;
  selected: boolean;
  inArea: boolean;
  changed: boolean;
  focused: boolean;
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
  hovered,
  dragging,
  selecting,
  selected,
  inArea,
  changed,
  focused,
  dragSource,
  onPress,
  onGestureStart,
  onGestureMove,
  onGestureEnd,
  isRecentGesture,
  testID,
}: BoxSlotProps) {
  const pan = usePanGesture({
    minDistance: 4,
    runOnJS: true,
    enabled: pokemon !== null || dragSource || selecting,
    onActivate: (event) => onGestureStart(event.absoluteX, event.absoluteY),
    onUpdate: (event) => onGestureMove(event.absoluteX, event.absoluteY),
    onDeactivate: (event) => onGestureEnd(event.absoluteX, event.absoluteY, event.canceled),
  });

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
                <View style={[styles.content, dragging && styles.dragging]} pointerEvents="none">
                  <PokemonSprite formId={pokemon.formId} shiny={pokemon.isShiny} size={size - 6} />
                  {pokemon.isShiny ? (
                    <View style={styles.shiny}>
                      <ShinyIcon size={Math.max(11, Math.round(size * 0.16))} />
                    </View>
                  ) : null}
                </View>
              ) : null}
              {pokemon && pointerOver && !dragging && size >= NAME_MIN_SIZE ? (
                <Text style={styles.name} numberOfLines={1} pointerEvents="none">
                  {label}
                </Text>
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
  shiny: {
    position: 'absolute',
    top: 1,
    right: 1,
  },
});
