import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius, spacing, useLayout } from '@/theme';

import { useHover } from './use-hover';

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
  block?: boolean;
  testID?: string;
};

export function Button({ label, onPress, disabled = false, variant = 'primary', block = false, testID }: ButtonProps) {
  const { desktop } = useLayout();
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      {...hoverProps}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' ? styles.primary : styles.secondary,
        desktop && !block && styles.inline,
        hovered && !disabled && (variant === 'primary' ? styles.primaryHovered : styles.secondaryHovered),
        (pressed || disabled) && styles.dimmed,
      ]}>
      <Text style={[styles.label, variant === 'primary' && styles.labelPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  inline: {
    alignSelf: 'flex-start',
    minWidth: 140,
  },
  primary: {
    backgroundColor: colors.accentFill,
  },
  primaryHovered: {
    backgroundColor: colors.accentFillHovered,
  },
  secondary: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  secondaryHovered: {
    borderColor: colors.textMuted,
  },
  dimmed: {
    opacity: 0.6,
  },
  label: {
    color: colors.text,
    fontWeight: '600',
  },
  labelPrimary: {
    color: colors.onAccent,
  },
});
