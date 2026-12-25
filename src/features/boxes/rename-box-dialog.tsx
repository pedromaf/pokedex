import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { type Box, BOX_NAME_MAX_LENGTH } from '@/data/storage';
import { colors, radius, spacing } from '@/theme';

import { boxName } from './box-name';

type RenameBoxDialogProps = {
  box: Box | null;
  onRename: (box: Box, name: string | null) => void;
  onClose: () => void;
};

export function RenameBoxDialog({ box, onRename, onClose }: RenameBoxDialogProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<string | null>(null);
  const name = draft ?? box?.name ?? '';

  function close() {
    setDraft(null);
    onClose();
  }

  function save() {
    if (box) onRename(box, name.trim() || null);
    close();
  }

  return (
    <Modal visible={box !== null} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.dialog} onPress={() => undefined} testID="box-rename-dialog">
          <Text style={styles.title}>{t('boxes.renameBox')}</Text>
          {box ? (
            <TextField
              label={t('boxes.rename')}
              value={name}
              onChangeText={setDraft}
              placeholder={boxName(box, t)}
              maxLength={BOX_NAME_MAX_LENGTH}
              onSubmitEditing={save}
              autoFocus
              selectTextOnFocus
              testID="box-rename"
            />
          ) : null}
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button label={t('common.cancel')} variant="secondary" onPress={close} block />
            </View>
            <View style={styles.action}>
              <Button label={t('common.save')} onPress={save} block testID="box-rename-save" />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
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
    maxWidth: 400,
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
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
  },
});
