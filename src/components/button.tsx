import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, fonts, radius, spacing, useLayout } from '@/theme';

import { useHover } from './use-hover';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
  block?: boolean;
  icon?: IconName;
  testID?: string;
};

export function Button({
  label,
  onPress,
  disabled = false,
  variant = 'primary',
  block = false,
  icon,
  testID,
}: ButtonProps) {
  const { desktop } = useLayout();
  const { hovered, hoverProps } = useHover();
  const primary = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      {...hoverProps}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.primary : styles.secondary,
        desktop && !block && styles.inline,
        hovered && !disabled && (primary ? styles.primaryHovered : styles.secondaryHovered),
        (pressed || disabled) && styles.dimmed,
      ]}>
      {icon ? (
        <MaterialCommunityIcons name={icon} size={16} color={primary ? colors.onAccent : colors.text} />
      ) : null}
      <Text style={[styles.label, primary && styles.labelPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 36,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inline: {
    alignSelf: 'flex-start',
    minWidth: 120,
  },
  primary: {
    backgroundColor: colors.accentFill,
  },
  primaryHovered: {
    backgroundColor: colors.accentFillHovered,
  },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.input,
  },
  secondaryHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  dimmed: {
    opacity: 0.6,
  },
  label: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  labelPrimary: {
    color: colors.onAccent,
  },
});
