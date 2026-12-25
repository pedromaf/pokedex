import { type StyleProp, StyleSheet, Text, type TextStyle } from 'react-native';

import { colors } from '@/theme';

export type GenderMark = 'male' | 'female' | 'genderless';

const glyphs: Record<GenderMark, string> = {
  male: '♂',
  female: '♀',
  genderless: '⚲',
};

const tints: Record<GenderMark, string> = {
  male: colors.male,
  female: colors.female,
  genderless: colors.textMuted,
};

export function genderGlyph(gender: GenderMark): string {
  return glyphs[gender];
}

export function GenderSymbol({
  gender,
  size = 14,
  style,
}: {
  gender: GenderMark;
  size?: number;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text style={[styles.symbol, { color: tints[gender], fontSize: size, lineHeight: size + 2 }, style]}>
      {glyphs[gender]}
    </Text>
  );
}

const styles = StyleSheet.create({
  symbol: {
    fontWeight: '700',
  },
});
