import { type ComponentRef, useEffect, useId, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { type Box, type OwnedPokemon, type Storage } from '@/data/storage';
import { type Frame, slotAtPoint } from '@/domain/grid';
import { exactPlacements, occupiedInBox, slotsInRectangle } from '@/domain/group-move';
import { boxFill, boxSlots } from '@/domain/layout';
import { colors, radius, spacing } from '@/theme';

import { boxName } from './box-name';
import { BoxSlot } from './box-slot';
import { type PokemonGroup, useDragApi, useDragState } from './drag-context';
import { measure } from './measure';

export const BOX_COLUMNS = 6;
export const BOX_HEADER_HEIGHT = 40;
const AREA_CLICK_GUARD_MS = 300;

type AreaSelection = {
  start: number;
  base: string[];
  frame: Frame | null;
};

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
  selecting: boolean;
  selection: readonly string[];
  onToggleSelecting: () => void;
  onSelectionChange: (boxId: string, ids: string[]) => void;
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
  selecting,
  selection,
  onToggleSelecting,
  onSelectionChange,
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
  const area = useRef<AreaSelection | null>(null);
  const areaClickPending = useRef(false);
  const selectedIds = useMemo(() => {
    const present = new Set(slots.flatMap((entry) => (entry ? [entry.id] : [])));
    return selection.filter((id) => present.has(id));
  }, [selection, slots]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const draggingIds = useMemo(() => {
    if (item?.type !== 'pokemon') return null;
    return new Set(item.group ? item.group.members.map((member) => member.id) : [item.pokemonId]);
  }, [item]);
  const preview = useMemo(() => {
    if (!box || !hover || hover.zoneId !== zoneId || item?.type !== 'pokemon' || !item.group) return null;
    const placements = exactPlacements({
      members: item.group.members,
      anchorId: item.pokemonId,
      target: hover.slot,
      columns: BOX_COLUMNS,
      rows,
      occupied: occupiedInBox(pokemon, box.id),
    });
    return placements ? new Set(placements.map((placement) => placement.slot)) : null;
  }, [box, hover, item, pokemon, rows, zoneId]);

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
  const currentBox = box;

  function selectArea(slot: number) {
    const current = area.current;
    if (!current) return;
    const inside = slotsInRectangle(current.start, slot, BOX_COLUMNS).flatMap((index) => {
      const entry = slots[index];
      return entry ? [entry.id] : [];
    });
    const base = new Set(current.base);
    onSelectionChange(currentBox.id, [...current.base, ...inside.filter((id) => !base.has(id))]);
  }

  function startGesture(slot: number, occupant: OwnedPokemon | null, x: number, y: number) {
    if (selecting && !(occupant && selectedSet.has(occupant.id))) {
      area.current = { start: slot, base: selectedIds, frame: null };
      void measure(gridRef.current).then((frame) => {
        if (area.current) area.current.frame = frame;
      });
      selectArea(slot);
      return;
    }
    if (!occupant) return;
    const group: PokemonGroup | null =
      selecting && selectedIds.length > 1
        ? {
            storageId: storage.id,
            boxId: currentBox.id,
            members: selectedIds.map((id) => ({ id, slot: slots.findIndex((entry) => entry?.id === id) })),
          }
        : null;
    drag.begin(
      {
        type: 'pokemon',
        sourceKey: `${boardId}:${slot}`,
        pokemonId: occupant.id,
        formId: occupant.formId,
        shiny: occupant.isShiny,
        group,
      },
      x,
      y,
    );
  }

  function moveGesture(x: number, y: number) {
    const current = area.current;
    if (!current) {
      drag.update(x, y);
      return;
    }
    if (!current.frame) return;
    const slot = slotAtPoint(current.frame, BOX_COLUMNS, rows, x, y);
    if (slot !== null) selectArea(slot);
  }

  function endGesture(x: number, y: number, canceled: boolean) {
    if (area.current) {
      area.current = null;
      areaClickPending.current = true;
      setTimeout(() => {
        areaClickPending.current = false;
      }, AREA_CLICK_GUARD_MS);
      return;
    }
    drag.end(x, y, canceled);
  }

  function consumeAreaClick(): boolean {
    const pending = areaClickPending.current;
    areaClickPending.current = false;
    return pending;
  }

  function pressSlot(slot: number, occupant: OwnedPokemon | null) {
    if (!selecting) {
      onSlotPress(currentBox, slot, occupant);
      return;
    }
    if (!occupant) return;
    onSelectionChange(
      currentBox.id,
      selectedSet.has(occupant.id)
        ? selectedIds.filter((id) => id !== occupant.id)
        : [...selectedIds, occupant.id],
    );
  }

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
            {selecting
              ? t('boxes.selectedPokemon', { count: selectedIds.length })
              : `${t('boxes.boxPosition', { current: boxIndex + 1, total: boxCount })} · ${fill.get(box.id) ?? 0}/${storage.slotsPerBox}`}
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('boxes.selectPokemon')}
          accessibilityState={{ selected: selecting }}
          onPress={onToggleSelecting}
          style={[styles.arrow, selecting && styles.toolActive]}
          testID={`${testPrefix}-select-pokemon`}>
          <Text style={styles.toolGlyph}>{selecting ? '☑' : '☐'}</Text>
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
            hovered={
              preview ? preview.has(slot) : hover !== null && hover.zoneId === zoneId && hover.slot === slot
            }
            dragging={occupant !== null && draggingIds !== null && draggingIds.has(occupant.id)}
            selecting={selecting}
            selected={occupant !== null && selectedSet.has(occupant.id)}
            dragSource={item?.sourceKey === `${boardId}:${slot}`}
            onPress={() => pressSlot(slot, occupant)}
            onGestureStart={(x, y) => startGesture(slot, occupant, x, y)}
            onGestureMove={moveGesture}
            onGestureEnd={endGesture}
            isRecentGesture={() => drag.recentlyDragged(`${boardId}:${slot}`) || consumeAreaClick()}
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
  toolActive: {
    backgroundColor: colors.sandbox,
  },
  toolGlyph: {
    color: colors.text,
    fontSize: 18,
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
