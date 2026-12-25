import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ModalBody, ModalCard, ModalHeader, useModalLayout } from '@/components/modal-card';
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
  const { wide } = useModalLayout();
  if (!visible) return null;

  return (
    <ModalCard visible onRequestClose={onClose} testID="auto-sort-picker">
      <ModalHeader
        title={t('boxes.sandbox.sort.title')}
        subtitle={t('boxes.sandbox.sort.hint')}
        onClose={onClose}
      />
      <ModalBody>
        <View style={[styles.list, wide && styles.grid]}>
          {SORT_STRATEGIES.map((strategy) => (
            <View key={strategy} style={wide && styles.gridItem}>
              <Option strategy={strategy} onPick={onPick} />
            </View>
          ))}
        </View>
      </ModalBody>
    </ModalCard>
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
  list: {
    gap: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    flexBasis: '48%',
    flexGrow: 1,
  },
  option: {
    flexGrow: 1,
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
    fontSize: 13,
    lineHeight: 18,
  },
});
