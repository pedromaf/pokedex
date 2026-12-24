import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type Box, type OwnedPokemon, type Storage, useRenameBox } from '@/data/storage';
import { boxFill, boxSlots } from '@/domain/layout';
import { colors, radius, spacing } from '@/theme';

import { boxName } from './box-name';
import { BoxPicker } from './box-picker';
import { BoxSlot } from './box-slot';
import { useDragApi, useDragState } from './drag-context';

export const BOX_COLUMNS = 6;

type BoxBoardProps = {
  storage: Storage;
  pokemon: OwnedPokemon[];
  boxIndex: number;
  onBoxIndexChange: (update: (index: number) => number) => void;
  slotSize: number;
  title: string;
  slotLabel: (pokemon: OwnedPokemon | null, slot: number) => string;
  onSlotPress: (box: Box, slot: number, pokemon: OwnedPokemon | null) => void;
};

export function BoxBoard({
  storage,
  pokemon,
  boxIndex,
  onBoxIndexChange,
  slotSize,
  title,
  slotLabel,
  onSlotPress,
}: BoxBoardProps) {
  const { t } = useTranslation();
  const drag = useDragApi();
  const { item, hover } = useDragState();
  const renameBox = useRenameBox();
  const [pickerOpen, setPickerOpen] = useState(false);
  const gridRef = useRef<ComponentRef<typeof View>>(null);
  const previousRef = useRef<ComponentRef<typeof View>>(null);
  const nextRef = useRef<ComponentRef<typeof View>>(null);
  const boxCount = storage.boxes.length;
  const rows = storage.slotsPerBox / BOX_COLUMNS;
  const box = storage.boxes[boxIndex];
  const slots = useMemo(
    () => (box ? boxSlots(pokemon, box.id, storage.slotsPerBox) : []),
    [box, pokemon, storage.slotsPerBox],
  );
  const fill = useMemo(() => boxFill(pokemon), [pokemon]);

  useEffect(() => drag.registerZone(storage.kind, { ref: gridRef, columns: BOX_COLUMNS, rows }), [drag, rows, storage.kind]);
  useEffect(
    () =>
      drag.registerFlipZone(`${storage.kind}-previous`, {
        ref: previousRef,
        onFlip: () => onBoxIndexChange((index) => (index - 1 + boxCount) % boxCount),
      }),
    [boxCount, drag, onBoxIndexChange, storage.kind],
  );
  useEffect(
    () =>
      drag.registerFlipZone(`${storage.kind}-next`, {
        ref: nextRef,
        onFlip: () => onBoxIndexChange((index) => (index + 1) % boxCount),
      }),
    [boxCount, drag, onBoxIndexChange, storage.kind],
  );

  if (!box) return null;

  return (
    <View style={[styles.board, { width: slotSize * BOX_COLUMNS + spacing.md * 2 }]} testID={`board-${storage.kind}`}>
      <Text style={styles.storageTitle}>{title}</Text>
      <View style={styles.header}>
        <View ref={previousRef} collapsable={false}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('boxes.previous')}
            onPress={() => onBoxIndexChange((index) => (index - 1 + boxCount) % boxCount)}
            style={styles.arrow}
            testID={`${storage.kind}-previous-box`}>
            <Text style={styles.arrowGlyph}>‹</Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => setPickerOpen(true)}
          style={styles.boxTitle}
          testID={`${storage.kind}-box-title`}>
          <Text style={styles.boxName} numberOfLines={1}>
            {boxName(box, t)}
          </Text>
          <Text style={styles.boxMeta}>
            {t('boxes.boxPosition', { current: boxIndex + 1, total: boxCount })} ·{' '}
            {fill.get(box.id) ?? 0}/{storage.slotsPerBox}
          </Text>
        </Pressable>
        <View ref={nextRef} collapsable={false}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('boxes.next')}
            onPress={() => onBoxIndexChange((index) => (index + 1) % boxCount)}
            style={styles.arrow}
            testID={`${storage.kind}-next-box`}>
            <Text style={styles.arrowGlyph}>›</Text>
          </Pressable>
        </View>
      </View>
      <View
        ref={gridRef}
        collapsable={false}
        style={[styles.grid, { width: slotSize * BOX_COLUMNS, height: slotSize * rows }]}
        testID={`${storage.kind}-grid`}>
        {slots.map((occupant, slot) => (
          <BoxSlot
            key={slot}
            pokemon={occupant}
            size={slotSize}
            label={slotLabel(occupant, slot)}
            hovered={hover?.zoneId === storage.kind && hover.slot === slot}
            dragging={occupant !== null && item?.pokemonId === occupant.id}
            onPress={() => onSlotPress(box, slot, occupant)}
            testID={`${storage.kind}-slot-${slot}`}
          />
        ))}
      </View>
      <BoxPicker
        visible={pickerOpen}
        boxes={storage.boxes}
        fill={fill}
        slotsPerBox={storage.slotsPerBox}
        currentIndex={boxIndex}
        onSelect={(index) => onBoxIndexChange(() => index)}
        onRename={(target, name) => renameBox.mutate({ boxId: target.id, name })}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  storageTitle: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  arrow: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowGlyph: {
    color: colors.text,
    fontSize: 26,
    lineHeight: 28,
  },
  boxTitle: {
    flex: 1,
    alignItems: 'center',
  },
  boxName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  boxMeta: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
