import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

export function PokeballSilhouette({ size, color = colors.border }: { size: number; color?: string }) {
  const line = Math.max(1, Math.round(size / 14));
  const center = size * 0.32;

  return (
    <View
      style={[
        styles.ball,
        { width: size, height: size, borderRadius: size / 2, borderWidth: line, borderColor: color },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View style={[styles.band, { height: line, marginTop: -line / 2, backgroundColor: color }]} />
      <View
        style={[
          styles.center,
          {
            width: center,
            height: center,
            borderRadius: center / 2,
            borderWidth: line,
            marginLeft: -center / 2,
            marginTop: -center / 2,
            borderColor: color,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ball: {
    borderColor: colors.border,
    overflow: 'hidden',
  },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    backgroundColor: colors.border,
  },
  center: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
