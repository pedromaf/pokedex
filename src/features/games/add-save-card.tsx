import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useHover } from '@/components/use-hover';
import { colors, fonts, radius, spacing } from '@/theme';

export function AddSaveCard({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const color = hovered ? colors.accent : colors.textMuted;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      {...hoverProps}
      style={({ pressed }) => [styles.card, hovered && styles.hovered, pressed && styles.pressed]}
      testID="games-add-save">
      <MaterialCommunityIcons name="plus" size={16} color={color} />
      <Text style={[styles.label, { color }]}>{t('games.addSave')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.input,
  },
  hovered: {
    borderColor: colors.accent,
    backgroundColor: colors.accentTint,
  },
  pressed: {
    opacity: 0.7,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 14,
  },
});
