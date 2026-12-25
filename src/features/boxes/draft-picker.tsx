import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ModalBody, ModalCard, ModalFooter, ModalHeader } from '@/components/modal-card';
import { useHover } from '@/components/use-hover';
import { type LayoutDraft } from '@/data/layout-drafts';
import { colors, radius, spacing } from '@/theme';

type DraftPickerProps = {
  visible: boolean;
  drafts: LayoutDraft[];
  creating: boolean;
  onOpen: (draft: LayoutDraft) => void;
  onCreate: () => void;
  onDelete: (draft: LayoutDraft) => void;
  onClose: () => void;
};

export function DraftPicker({
  visible,
  drafts,
  creating,
  onOpen,
  onCreate,
  onDelete,
  onClose,
}: DraftPickerProps) {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <ModalCard visible onRequestClose={onClose} size="sm" testID="draft-picker">
      <ModalHeader title={t('boxes.sandbox.pickerTitle')} onClose={onClose} />
      <ModalBody contentContainerStyle={styles.listContent}>
        {drafts.map((draft) => (
          <DraftRow key={draft.id} draft={draft} onOpen={onOpen} onDelete={onDelete} />
        ))}
      </ModalBody>
      <ModalFooter>
        <View style={styles.action}>
          <Button
            label={t('boxes.sandbox.newDraft')}
            onPress={onCreate}
            disabled={creating}
            block
            testID="draft-new"
          />
        </View>
      </ModalFooter>
    </ModalCard>
  );
}

type DraftRowProps = {
  draft: LayoutDraft;
  onOpen: (draft: LayoutDraft) => void;
  onDelete: (draft: LayoutDraft) => void;
};

function DraftRow({ draft, onOpen, onDelete }: DraftRowProps) {
  const { t, i18n } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const date = new Date(draft.updatedAt).toLocaleString(i18n.language, {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  return (
    <View style={[styles.row, hovered && styles.rowHovered]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('boxes.sandbox.open')}
        onPress={() => onOpen(draft)}
        {...hoverProps}
        style={styles.rowMain}
        testID={`draft-open-${draft.id}`}>
        <Text style={styles.rowName} numberOfLines={1}>
          {draft.name}
        </Text>
        <Text style={styles.rowMeta}>{t('boxes.sandbox.updated', { date })}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('boxes.sandbox.remove', { name: draft.name })}
        hitSlop={6}
        onPress={() => onDelete(draft)}
        style={styles.remove}
        testID={`draft-delete-${draft.id}`}>
        <Text style={styles.removeGlyph}>×</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  listContent: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
  },
  rowHovered: {
    backgroundColor: colors.border,
  },
  rowMain: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: 2,
  },
  rowName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  rowMeta: {
    color: colors.textMuted,
    fontSize: 12,
  },
  remove: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeGlyph: {
    color: colors.textMuted,
    fontSize: 20,
  },
  action: {
    flex: 1,
  },
});
