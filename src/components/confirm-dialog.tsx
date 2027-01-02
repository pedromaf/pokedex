import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { Button } from './button';
import { ModalCard } from './modal-card';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  hideCancel?: boolean;
  tone?: 'default' | 'warning';
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  hideCancel = false,
  tone = 'default',
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  if (!visible) return null;
  return (
    <ModalCard visible onRequestClose={onCancel} size="sm" testID="confirm-dialog">
      <View style={styles.dialog}>
        <View style={styles.heading}>
          {tone === 'warning' ? (
            <MaterialCommunityIcons name="alert" size={22} color={colors.partial} testID="confirm-warning" />
          ) : null}
          <Text style={styles.title}>{title}</Text>
        </View>
        <Text style={styles.message}>{message}</Text>
        <View style={styles.actions}>
          {hideCancel ? null : (
            <View style={styles.action}>
              <Button
                label={t('common.cancel')}
                variant="secondary"
                onPress={onCancel}
                block
                testID="confirm-cancel"
              />
            </View>
          )}
          <View style={styles.action}>
            <Button label={confirmLabel} onPress={onConfirm} block testID="confirm-accept" />
          </View>
        </View>
      </View>
    </ModalCard>
  );
}

const styles = StyleSheet.create({
  dialog: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    flexShrink: 1,
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  message: {
    color: colors.textMuted,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  action: {
    flex: 1,
  },
});
