import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ModalBody, ModalCard, ModalHeader } from '@/components/modal-card';
import { useHover } from '@/components/use-hover';
import { type Storage } from '@/data/storage';
import { type Connection } from '@/domain/transfer';
import { GameCover } from '@/features/assets/game-cover';
import { colors, radius, spacing } from '@/theme';

type SavePickerProps = {
  visible: boolean;
  kind: Connection;
  saves: Storage[];
  connectedId: string | undefined;
  occupancy: (storage: Storage) => number;
  onPick: (storage: Storage) => void;
  onClose: () => void;
};

export function SavePicker({
  visible,
  kind,
  saves,
  connectedId,
  occupancy,
  onPick,
  onClose,
}: SavePickerProps) {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <ModalCard visible onRequestClose={onClose} size="sm" testID="save-picker">
      <ModalHeader title={t('boxes.connect.title')} onClose={onClose} />
      <ModalBody contentContainerStyle={styles.listContent}>
        {saves.length === 0 ? (
          <Text style={styles.empty} testID="save-picker-empty">
            {t(kind === 'home' ? 'boxes.connect.emptyHome' : 'boxes.connect.emptyBank')}
          </Text>
        ) : (
          <>
            <Text style={styles.hint}>{t('boxes.connect.hint')}</Text>
            {saves.map((storage) => (
              <SaveRow
                key={storage.id}
                storage={storage}
                connected={storage.id === connectedId}
                occupied={occupancy(storage)}
                onPick={onPick}
              />
            ))}
          </>
        )}
      </ModalBody>
    </ModalCard>
  );
}

type SaveRowProps = {
  storage: Storage;
  connected: boolean;
  occupied: number;
  onPick: (storage: Storage) => void;
};

function SaveRow({ storage, connected, occupied, onPick }: SaveRowProps) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const save = storage.save;
  if (!save) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: connected }}
      onPress={() => onPick(storage)}
      {...hoverProps}
      style={[styles.row, hovered && styles.rowHovered, connected && styles.rowConnected]}
      testID={`save-pick-${save.id}`}>
      <GameCover slug={save.gameSlug} name={save.gameName} size={44} />
      <View style={styles.rowText}>
        <Text style={styles.rowName} numberOfLines={1}>
          {save.name}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {[
            save.gameName,
            t('boxes.connect.boxes', { count: storage.boxes.length }),
            t('boxes.connect.occupied', { count: occupied }),
          ].join(' · ')}
        </Text>
      </View>
      {connected ? <Text style={styles.connected}>{t('boxes.connect.connected')}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  listContent: {
    gap: spacing.xs,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 13,
    marginBottom: spacing.xs,
  },
  empty: {
    color: colors.textMuted,
    fontSize: 14,
    paddingVertical: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
  },
  rowHovered: {
    backgroundColor: colors.border,
  },
  rowConnected: {
    borderWidth: 1,
    borderColor: colors.accent,
  },
  connected: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  rowText: {
    flex: 1,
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
});
