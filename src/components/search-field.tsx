import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

const webInput = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

type SearchFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  clearLabel: string;
  testID?: string;
};

export function SearchField({ value, onChangeText, placeholder, clearLabel, testID }: SearchFieldProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.field, focused && styles.focused]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        autoCapitalize="none"
        autoCorrect={false}
        inputMode="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, webInput]}
        testID={testID}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          hitSlop={8}
          onPress={() => onChangeText('')}
          style={styles.clear}>
          <Text style={styles.clearGlyph}>×</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
    minWidth: 200,
  },
  focused: {
    borderColor: colors.accent,
  },
  input: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'transparent',
    color: colors.text,
    paddingVertical: spacing.xs + 3,
    paddingHorizontal: spacing.md,
    fontSize: 14,
  },
  clear: {
    paddingHorizontal: spacing.sm,
  },
  clearGlyph: {
    color: colors.textMuted,
    fontSize: 18,
  },
});
