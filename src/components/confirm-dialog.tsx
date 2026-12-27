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
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  hideCancel = false,
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  if (!visible) return null;
  return (
    <ModalCard visible onRequestClose={onCancel} size="sm" testID="confirm-dialog">
      <View style={styles.dialog}>
        <Text style={styles.title}>{title}</Text>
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
  title: {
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
