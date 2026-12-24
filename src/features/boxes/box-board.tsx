import { type ComponentRef, useEffect, useId, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { type Box, type OwnedPokemon, type Storage } from '@/data/storage';
import { boxFill, boxSlots } from '@/domain/layout';
import { colors, radius, spacing } from '@/theme';

import { boxName } from './box-name';
import { BoxSlot } from './box-slot';
import { useDragApi, useDragState } from './drag-context';

export const BOX_COLUMNS = 6;
export const BOX_HEADER_HEIGHT = 40;

type BoxBoardProps = {
  storage: Storage;
  pokemon: OwnedPokemon[];
  boxIndex: number;
  onBoxIndexChange: (update: (index: number) => number) => void;
  slotSize: number;
  zoneId: string;
  active: boolean;
  testPrefix: string;
  slotLabel: (pokemon: OwnedPokemon | null, slot: number) => string;
  onSlotPress: (box: Box, slot: number, pokemon: OwnedPokemon | null) => void;
  onOpenOverview: () => void;
  onRename: (box: Box) => void;
};

export function BoxBoard({
  storage,
  pokemon,
  boxIndex,
  onBoxIndexChange,
  slotSize,
  zoneId,
  active,
  testPrefix,
  slotLabel,
  onSlotPress,
  onOpenOverview,
  onRename,
}: BoxBoardProps) {
  const { t } = useTranslation();
  const drag = useDragApi();
  const { item, hover } = useDragState();
  const titleHover = useHover();
  const boardId = useId();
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

  useEffect(
    () => (active
        ? drag.registerZone(zoneId, { ref: gridRef, columns: BOX_COLUMNS, rows, accepts: ['pokemon'] })
        : undefined),
    [active, drag, rows, zoneId],
  );
  useEffect(
    () =>
      active
        ? drag.registerFlipZone(`${zoneId}-previous`, {
            ref: previousRef,
            onFlip: () => onBoxIndexChange((index) => (index - 1 + boxCount) % boxCount),
          })
        : undefined,
    [active, boxCount, drag, onBoxIndexChange, zoneId],
  );
  useEffect(
    () =>
      active
        ? drag.registerFlipZone(`${zoneId}-next`, {
            ref: nextRef,
            onFlip: () => onBoxIndexChange((index) => (index + 1) % boxCount),
          })
        : undefined,
    [active, boxCount, drag, onBoxIndexChange, zoneId],
  );

  if (!box) return null;

  return (
    <View style={[styles.board, { width: slotSize * BOX_COLUMNS }]} testID={`${testPrefix}-board`}>
      <View style={styles.header}>
        <View ref={previousRef} collapsable={false}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('boxes.previous')}
            onPress={() => onBoxIndexChange((index) => (index - 1 + boxCount) % boxCount)}
            style={styles.arrow}
            testID={`${testPrefix}-previous-box`}>
            <Text style={styles.arrowGlyph}>‹</Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('boxes.openOverview')}
          onPress={onOpenOverview}
          {...titleHover.hoverProps}
          style={[styles.boxTitle, titleHover.hovered && styles.boxTitleHovered]}
          testID={`${testPrefix}-box-title`}>
          <Text style={styles.boxName} numberOfLines={1}>
            {boxName(box, t)}
          </Text>
          <Text style={styles.boxMeta}>
            {t('boxes.boxPosition', { current: boxIndex + 1, total: boxCount })} ·{' '}
            {fill.get(box.id) ?? 0}/{storage.slotsPerBox}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('boxes.renameBox')}
          onPress={() => onRename(box)}
          style={styles.arrow}
          testID={`${testPrefix}-rename-box`}>
          <Text style={styles.renameGlyph}>✎</Text>
        </Pressable>
        <View ref={nextRef} collapsable={false}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('boxes.next')}
            onPress={() => onBoxIndexChange((index) => (index + 1) % boxCount)}
            style={styles.arrow}
            testID={`${testPrefix}-next-box`}>
            <Text style={styles.arrowGlyph}>›</Text>
          </Pressable>
        </View>
      </View>
      <View
        ref={gridRef}
        collapsable={false}
        style={[styles.grid, { width: slotSize * BOX_COLUMNS, height: slotSize * rows }]}
        testID={`${testPrefix}-grid`}>
        {slots.map((occupant, slot) => (
          <BoxSlot
            key={slot}
            pokemon={occupant}
            size={slotSize}
            label={slotLabel(occupant, slot)}
            hovered={hover !== null && hover.zoneId === zoneId && hover.slot === slot}
            dragging={occupant !== null && item?.type === 'pokemon' && item.pokemonId === occupant.id}
            sourceKey={`${boardId}:${slot}`}
            dragSource={item?.sourceKey === `${boardId}:${slot}`}
            onPress={() => onSlotPress(box, slot, occupant)}
            testID={`${testPrefix}-slot-${slot}`}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    gap: spacing.sm,
  },
  header: {
    height: BOX_HEADER_HEIGHT,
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
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  boxTitleHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  renameGlyph: {
    color: colors.textMuted,
    fontSize: 16,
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
