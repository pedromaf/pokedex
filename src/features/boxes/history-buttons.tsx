import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { useWebTitle } from '@/components/use-web-title';
import { colors, radius, spacing } from '@/theme';

type HistoryButtonsProps = {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
};

export function HistoryButtons({ canUndo, canRedo, onUndo, onRedo }: HistoryButtonsProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.row}>
      <HistoryButton
        icon="undo"
        label={t('boxes.history.undo')}
        enabled={canUndo}
        onPress={onUndo}
        testID="history-undo"
      />
      <HistoryButton
        icon="redo"
        label={t('boxes.history.redo')}
        enabled={canRedo}
        onPress={onRedo}
        testID="history-redo"
      />
    </View>
  );
}

type HistoryButtonProps = {
  icon: 'undo' | 'redo';
  label: string;
  enabled: boolean;
  onPress: () => void;
  testID: string;
};

function HistoryButton({ icon, label, enabled, onPress, testID }: HistoryButtonProps) {
  const { hovered, hoverProps } = useHover();
  const titleRef = useWebTitle(label);

  return (
    <Pressable
      ref={titleRef}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onPress}
      {...hoverProps}
      style={[styles.button, hovered && enabled && styles.hovered, !enabled && styles.disabled]}
      testID={testID}>
      <MaterialCommunityIcons name={icon} size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  button: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hovered: {
    backgroundColor: colors.surfaceRaised,
  },
  disabled: {
    opacity: 0.35,
  },
});
