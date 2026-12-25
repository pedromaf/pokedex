import { StyleSheet, Text, type TextStyle, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, spacing } from '@/theme';

function sparkle(cx: number, cy: number, r: number) {
  return `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`;
}

const SPARKLES = `${sparkle(9.5, 14, 9)}${sparkle(19.5, 5, 4.5)}`;

type ShinyIconProps = {
  size?: number;
  color?: string;
};

export function ShinyIcon({ size = 14, color = colors.shiny }: ShinyIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={SPARKLES} fill={color} />
    </Svg>
  );
}

type ShinyLabelProps = {
  label: string;
  active?: boolean;
  size?: number;
  style?: TextStyle;
};

export function ShinyLabel({ label, active = true, size = 14, style }: ShinyLabelProps) {
  const color = active ? colors.shiny : colors.textMuted;
  return (
    <View style={styles.row}>
      <ShinyIcon size={size} color={color} />
      <Text style={[styles.label, style, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  label: {
    color: colors.shiny,
  },
});
