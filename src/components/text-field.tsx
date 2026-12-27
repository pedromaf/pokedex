import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

type TextFieldProps = TextInputProps & {
  label: string;
  error?: string | null;
};

const webInput = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

export function TextField({ label, error, style, onFocus, onBlur, ...props }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const disabled = props.editable === false;

  return (
    <View style={[styles.field, disabled && styles.disabled]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        aria-disabled={disabled}
        focusable={!disabled}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        style={[styles.input, webInput, focused && styles.focused, error ? styles.invalid : null, style]}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        {...props}
      />
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
  label: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.4,
    pointerEvents: 'none',
  },
  input: {
    color: colors.text,
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    fontSize: 16,
  },
  focused: {
    borderColor: colors.accent,
  },
  invalid: {
    borderColor: colors.accent,
  },
  error: {
    color: colors.accent,
    fontSize: 12,
  },
});
