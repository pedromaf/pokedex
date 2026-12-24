import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { type OwnedPokemon } from '@/data/storage';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { colors, radius } from '@/theme';

import { useDragApi } from './drag-context';

type BoxSlotProps = {
  pokemon: OwnedPokemon | null;
  size: number;
  label: string;
  hovered: boolean;
  dragging: boolean;
  sourceKey: string;
  dragSource: boolean;
  onPress: () => void;
  testID: string;
};

function BoxSlotView({
  pokemon,
  size,
  label,
  hovered,
  dragging,
  sourceKey,
  dragSource,
  onPress,
  testID,
}: BoxSlotProps) {
  const drag = useDragApi();
  const pan = usePanGesture({
    minDistance: 4,
    runOnJS: true,
    enabled: pokemon !== null || dragSource,
    onActivate: (event) => {
      if (pokemon) {
        drag.begin(
          { type: 'pokemon', sourceKey, pokemonId: pokemon.id, formId: pokemon.formId, shiny: pokemon.isShiny },
          event.absoluteX,
          event.absoluteY,
        );
      }
    },
    onUpdate: (event) => drag.update(event.absoluteX, event.absoluteY),
    onDeactivate: (event) => drag.end(event.absoluteX, event.absoluteY, event.canceled),
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={{ width: size, height: size }} collapsable={false}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={() => {
            if (!drag.recentlyDragged(sourceKey)) onPress();
          }}
          testID={testID}
          style={({ pressed }) => [
            styles.slot,
            hovered && styles.hovered,
            pressed && styles.pressed,
          ]}>
          {pokemon ? (
            <View style={[styles.content, dragging && styles.dragging]} pointerEvents="none">
              <PokemonSprite formId={pokemon.formId} shiny={pokemon.isShiny} size={size - 6} />
              {pokemon.isShiny ? <Text style={styles.shiny}>★</Text> : null}
            </View>
          ) : null}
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
  shiny: {
    position: 'absolute',
    top: -2,
    right: -2,
    color: colors.shiny,
    fontSize: 11,
  },
});
