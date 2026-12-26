import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ModalBody, ModalCard, ModalHeader } from '@/components/modal-card';
import {
  BULK_ACTIONS,
  type BulkAction,
  bulkProgress,
  type DexEntry,
  type DexMode,
  type FormChange,
  type ProgressMap,
} from '@/domain/dex';
import { colors, spacing } from '@/theme';

type DexBulkActionsProps = {
  entries: readonly DexEntry[];
  progress: ProgressMap;
  mode: DexMode;
  onApply: (changes: FormChange[]) => void;
};

export function DexBulkActions({ entries, progress, mode, onApply }: DexBulkActionsProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<BulkAction | null>(null);
  const list = t(`dex.bulk.lists.${mode}`);
  const results =
    open || pending ? BULK_ACTIONS.map((action) => bulkProgress(entries, progress, mode, action)) : [];
  const pendingResult = pending ? results[BULK_ACTIONS.indexOf(pending)] : null;

  return (
    <>
      <Chip
        label={t('dex.bulk.open')}
        selected={false}
        onPress={() => setOpen(true)}
        testID="dex-bulk-open"
      />
      <ModalCard visible={open} onRequestClose={() => setOpen(false)} size="sm" testID="dex-bulk-sheet">
        <ModalHeader
          title={t('dex.bulk.title')}
          onClose={() => setOpen(false)}
          closeTestID="dex-bulk-close"
        />
        <ModalBody>
          <Text style={styles.scope}>{t('dex.bulk.scope', { count: entries.length, list })}</Text>
          <View style={styles.actions}>
            {BULK_ACTIONS.map((action, index) => (
              <Button
                key={action}
                label={`${t(`dex.bulk.actions.${action}`)} · ${t('dex.bulk.count', { count: results[index]?.species ?? 0 })}`}
                variant="secondary"
                block
                disabled={!results[index] || results[index].species === 0}
                onPress={() => {
                  setOpen(false);
                  setPending(action);
                }}
                testID={`dex-bulk-${action}`}
              />
            ))}
          </View>
        </ModalBody>
      </ModalCard>
      <ConfirmDialog
        visible={pendingResult !== null}
        title={pending ? t(`dex.bulk.actions.${pending}`) : ''}
        message={
          pending && pendingResult
            ? t(`dex.bulk.confirm.${pending}`, { count: pendingResult.species, list })
            : ''
        }
        confirmLabel={t('dex.bulk.apply')}
        onConfirm={() => {
          if (pendingResult) onApply(pendingResult.changes);
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  scope: {
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  actions: {
    gap: spacing.sm,
  },
});
