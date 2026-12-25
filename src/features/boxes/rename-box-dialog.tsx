import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ModalCard } from '@/components/modal-card';
import { TextField } from '@/components/text-field';
import { type Box, BOX_NAME_MAX_LENGTH } from '@/data/storage';
import { colors, spacing } from '@/theme';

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
    <ModalCard visible={box !== null} onRequestClose={close} size="sm" testID="box-rename-dialog">
      <View style={styles.dialog}>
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
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  action: {
    flex: 1,
  },
});
