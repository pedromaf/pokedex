import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { useHover } from '@/components/use-hover';
import { SORT_STRATEGIES, type SortStrategy } from '@/domain/auto-sort';
import { colors, radius, spacing } from '@/theme';

type AutoSortPickerProps = {
  visible: boolean;
  onPick: (strategy: SortStrategy) => void;
  onClose: () => void;
};

export function AutoSortPicker({ visible, onPick, onClose }: AutoSortPickerProps) {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.dialog} onPress={() => undefined} testID="auto-sort-picker">
          <Text style={styles.title}>{t('boxes.sandbox.sort.title')}</Text>
          <Text style={styles.hint}>{t('boxes.sandbox.sort.hint')}</Text>
          <View style={styles.list}>
            {SORT_STRATEGIES.map((strategy) => (
              <Option key={strategy} strategy={strategy} onPick={onPick} />
            ))}
          </View>
          <Button label={t('common.cancel')} variant="secondary" onPress={onClose} block />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Option({ strategy, onPick }: { strategy: SortStrategy; onPick: (strategy: SortStrategy) => void }) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPick(strategy)}
      {...hoverProps}
      style={({ pressed }) => [styles.option, hovered && styles.optionHovered, pressed && styles.pressed]}
      testID={`sort-${strategy}`}>
      <Text style={styles.optionTitle}>{t(`boxes.sandbox.sort.strategies.${strategy}.title`)}</Text>
      <Text style={styles.optionHint}>{t(`boxes.sandbox.sort.strategies.${strategy}.hint`)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  hint: {
    color: colors.textMuted,
    fontSize: 13,
  },
  list: {
    gap: spacing.xs,
  },
  option: {
    padding: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 2,
  },
  optionHovered: {
    borderColor: colors.sandbox,
  },
  pressed: {
    opacity: 0.8,
  },
  optionTitle: {
    color: colors.text,
    fontWeight: '600',
  },
  optionHint: {
    color: colors.textMuted,
    fontSize: 12,
  },
});
