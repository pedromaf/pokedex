import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { type Box } from '@/data/storage';
import { colors, radius, spacing } from '@/theme';

import { boxName } from './box-name';

type BoxPickerProps = {
  visible: boolean;
  boxes: Box[];
  fill: ReadonlyMap<string, number>;
  slotsPerBox: number;
  currentIndex: number;
  onSelect: (index: number) => void;
  onRename: (box: Box, name: string | null) => void;
  onClose: () => void;
};

export function BoxPicker({
  visible,
  boxes,
  fill,
  slotsPerBox,
  currentIndex,
  onSelect,
  onRename,
  onClose,
}: BoxPickerProps) {
  const { t } = useTranslation();
  const current = boxes[currentIndex];
  const [draft, setDraft] = useState<string | null>(null);
  const name = draft ?? current?.name ?? '';

  function close() {
    setDraft(null);
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => undefined} testID="box-picker">
          <View style={styles.header}>
            <Text style={styles.title}>{t('boxes.pickBox')}</Text>
            <Pressable accessibilityRole="button" onPress={close} hitSlop={12}>
              <Text style={styles.close}>{t('common.close')}</Text>
            </Pressable>
          </View>
          {current ? (
            <View style={styles.rename}>
              <View style={styles.renameField}>
                <TextField
                  label={t('boxes.rename')}
                  value={name}
                  onChangeText={setDraft}
                  placeholder={boxName(current, t)}
                  testID="box-rename"
                />
              </View>
              <Button
                label={t('common.save')}
                variant="secondary"
                onPress={() => {
                  onRename(current, name.trim() || null);
                  setDraft(null);
                }}
                testID="box-rename-save"
              />
            </View>
          ) : null}
          <FlatList
            data={boxes}
            keyExtractor={(box) => box.id}
            numColumns={3}
            initialScrollIndex={Math.floor(currentIndex / 3)}
            getItemLayout={(_data, index) => ({ length: 64, offset: 64 * index, index })}
            renderItem={({ item, index }) => {
              const count = fill.get(item.id) ?? 0;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: index === currentIndex }}
                  onPress={() => {
                    onSelect(index);
                    close();
                  }}
                  style={[styles.box, index === currentIndex && styles.current]}>
                  <Text style={styles.boxName} numberOfLines={1}>
                    {boxName(item, t)}
                  </Text>
                  <Text style={[styles.boxFill, count === slotsPerBox && styles.full]}>
                    {count}/{slotsPerBox}
                  </Text>
                </Pressable>
              );
            }}
          />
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
  sheet: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '85%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  close: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  rename: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  renameField: {
    flex: 1,
  },
  box: {
    flex: 1,
    height: 56,
    margin: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    padding: spacing.sm,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  current: {
    borderColor: colors.accent,
  },
  boxName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  boxFill: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  full: {
    color: colors.caught,
  },
});
