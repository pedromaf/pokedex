import { type ComponentRef, useCallback, useEffect, useId, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useArrowKeys } from '@/components/use-arrow-keys';
import { useHover } from '@/components/use-hover';
import { useWebTitle } from '@/components/use-web-title';
import { type Box, type OwnedPokemon, type Storage } from '@/data/storage';
import { exactPlacements, occupiedInBox } from '@/domain/group-move';
import { boxFill, boxSlots } from '@/domain/layout';
import { slotKey } from '@/domain/sandbox';
import { colors, radius, spacing } from '@/theme';

import { boxName } from './box-name';
import { BoxSlot, type SlotBadge } from './box-slot';
import { type PokemonGroup, useDragApi, useDragState } from './drag-context';
import { useAreaSelection } from './use-area-selection';

export function boxColumns(slotsPerBox: number): number {
  return slotsPerBox % 6 === 0 ? 6 : 5;
}
export const BOX_HEADER_HEIGHT = 40;

type BoxBoardProps = {
  storage: Storage;
  pokemon: OwnedPokemon[];
  boxIndex: number;
  onBoxIndexChange: (update: (index: number) => number) => void;
  slotSize: number;
  zoneId: string;
  active: boolean;
  keyboard: boolean;
  compact: boolean;
  testPrefix: string;
  slotLabel: (pokemon: OwnedPokemon | null, slot: number) => string;
  slotBadge: (pokemon: OwnedPokemon | null) => SlotBadge | null;
  onSlotPress: (box: Box, slot: number, pokemon: OwnedPokemon | null) => void;
  onOpenOverview: () => void;
  onRename: (box: Box) => void;
  changedSlots: ReadonlySet<string> | null;
  focusedId: string | null;
  matches: ReadonlySet<string> | null;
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
  keyboard,
  compact,
  testPrefix,
  slotLabel,
  slotBadge,
  onSlotPress,
  onOpenOverview,
  onRename,
  changedSlots,
  focusedId,
  matches,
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
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  const boxCount = storage.boxes.length;
  const previousTitleRef = useWebTitle(t('boxes.previous'));
  const nextTitleRef = useWebTitle(t('boxes.next'));
  const renameTitleRef = useWebTitle(t('boxes.renameBox'));
  const selectTitleRef = useWebTitle(t('boxes.selectPokemon'));
  const stepBox = useCallback(
    (step: number) => onBoxIndexChange((index) => (index + step + boxCount) % boxCount),
    [boxCount, onBoxIndexChange],
  );
  useArrowKeys(keyboard, stepBox);
  const columns = boxColumns(storage.slotsPerBox);
  const rows = Math.ceil(storage.slotsPerBox / columns);
  const box = storage.boxes[boxIndex];
  const slots = useMemo(
    () => (box ? boxSlots(pokemon, box.id, storage.slotsPerBox) : []),
    [box, pokemon, storage.slotsPerBox],
  );
  const fill = useMemo(() => boxFill(pokemon), [pokemon]);
  const selectedIds = useMemo(() => {
    const present = new Set(slots.flatMap((entry) => (entry ? [entry.id] : [])));
    return selection.filter((id) => present.has(id));
  }, [selection, slots]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const commitArea = useCallback(
    (cells: number[]) => {
      if (!box) return;
      const inside = cells.flatMap((cell) => {
        const entry = slots[cell];
        return entry ? [entry.id] : [];
      });
      onSelectionChange(box.id, [...selectedIds, ...inside.filter((id) => !selectedSet.has(id))]);
    },
    [box, onSelectionChange, selectedIds, selectedSet, slots],
  );
  const area = useAreaSelection(gridRef, columns, rows, commitArea);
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
      columns,
      rows,
      occupied: occupiedInBox(pokemon, box.id),
    });
    return placements ? new Set(placements.map((placement) => placement.slot)) : null;
  }, [box, columns, hover, item, pokemon, rows, zoneId]);

  useEffect(
    () =>
      active ? drag.registerZone(zoneId, { ref: gridRef, columns, rows, accepts: ['pokemon'] }) : undefined,
    [active, columns, drag, rows, zoneId],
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

  useEffect(
    () =>
      active
        ? drag.registerFlipZone(`${zoneId}-title`, { ref: titleRef, onFlip: onOpenOverview })
        : undefined,
    [active, drag, onOpenOverview, zoneId],
  );

  if (!box) return null;
  const currentBox = box;

  function startGesture(slot: number, occupant: OwnedPokemon | null, x: number, y: number) {
    if (selecting && !(occupant && selectedSet.has(occupant.id))) {
      area.start(slot);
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
    if (area.isActive()) area.move(x, y);
    else drag.update(x, y);
  }

  function endGesture(x: number, y: number, canceled: boolean) {
    if (area.isActive()) area.end(canceled);
    else drag.end(x, y, canceled);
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

  const meta = (
    <Text
      style={[styles.boxMeta, compact && styles.boxMetaCompact]}
      numberOfLines={1}
      testID={`${testPrefix}-box-meta`}>
      {selecting
        ? t('boxes.selectedPokemon', { count: selectedIds.length })
        : [
            storage.save?.gameName,
            t('boxes.boxPosition', { current: boxIndex + 1, total: boxCount }),
            `${fill.get(box.id) ?? 0}/${storage.slotsPerBox}`,
          ]
            .filter(Boolean)
            .join(' · ')}
    </Text>
  );
  const toolStyle = compact ? styles.tool : styles.arrow;
  const tools = (
    <>
      <Pressable
        ref={renameTitleRef}
        accessibilityRole="button"
        accessibilityLabel={t('boxes.renameBox')}
        onPress={() => onRename(box)}
        style={toolStyle}
        testID={`${testPrefix}-rename-box`}>
        <Text style={styles.renameGlyph}>✎</Text>
      </Pressable>
      <Pressable
        ref={selectTitleRef}
        accessibilityRole="button"
        accessibilityLabel={t('boxes.selectPokemon')}
        accessibilityState={{ selected: selecting }}
        onPress={onToggleSelecting}
        style={[toolStyle, selecting && styles.toolActive]}
        testID={`${testPrefix}-select-pokemon`}>
        <Text style={styles.toolGlyph}>{selecting ? '☑' : '☐'}</Text>
      </Pressable>
    </>
  );

  return (
    <View style={[styles.board, { width: slotSize * columns }]} testID={`${testPrefix}-board`}>
      <View style={styles.header}>
        <View ref={previousRef} collapsable={false}>
          <Pressable
            ref={previousTitleRef}
            accessibilityRole="button"
            accessibilityLabel={t('boxes.previous')}
            onPress={() => onBoxIndexChange((index) => (index - 1 + boxCount) % boxCount)}
            style={styles.arrow}
            testID={`${testPrefix}-previous-box`}>
            <Text style={styles.arrowGlyph}>‹</Text>
          </Pressable>
        </View>
        <View ref={titleRef} collapsable={false} style={styles.titleFrame}>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('boxes.openOverview')}
            onPress={onOpenOverview}
            {...titleHover.hoverProps}
            style={[styles.boxTitle, titleHover.hovered && styles.boxTitleHovered]}
            testID={`${testPrefix}-box-title`}>
            <Text style={[styles.boxName, compact && styles.boxNameCompact]} numberOfLines={1}>
              {boxName(box, t)}
            </Text>
            {compact ? null : meta}
          </Pressable>
        </View>
        {compact ? null : tools}
        <View ref={nextRef} collapsable={false}>
          <Pressable
            ref={nextTitleRef}
            accessibilityRole="button"
            accessibilityLabel={t('boxes.next')}
            onPress={() => onBoxIndexChange((index) => (index + 1) % boxCount)}
            style={styles.arrow}
            testID={`${testPrefix}-next-box`}>
            <Text style={styles.arrowGlyph}>›</Text>
          </Pressable>
        </View>
      </View>
      {compact ? (
        <View style={styles.subheader}>
          <View style={styles.subheaderMeta}>{meta}</View>
          {tools}
        </View>
      ) : null}
      <View
        ref={gridRef}
        collapsable={false}
        style={[styles.grid, { width: slotSize * columns, height: slotSize * rows }]}
        testID={`${testPrefix}-grid`}>
        {slots.map((occupant, slot) => (
          <BoxSlot
            key={slot}
            pokemon={occupant}
            size={slotSize}
            label={slotLabel(occupant, slot)}
            badge={slotBadge(occupant)}
            hovered={
              preview ? preview.has(slot) : hover !== null && hover.zoneId === zoneId && hover.slot === slot
            }
            dragging={occupant !== null && draggingIds !== null && draggingIds.has(occupant.id)}
            selecting={selecting}
            selected={occupant !== null && selectedSet.has(occupant.id)}
            inArea={area.cells !== null && area.cells.has(slot)}
            changed={changedSlots !== null && changedSlots.has(slotKey(box.id, slot))}
            focused={occupant !== null && occupant.id === focusedId}
            dimmed={occupant !== null && matches !== null && !matches.has(occupant.id)}
            dragSource={item?.sourceKey === `${boardId}:${slot}`}
            onPress={() => pressSlot(slot, occupant)}
            onGestureStart={(x, y) => startGesture(slot, occupant, x, y)}
            onGestureMove={moveGesture}
            onGestureEnd={endGesture}
            isRecentGesture={() => drag.recentlyDragged(`${boardId}:${slot}`) || area.consumeClick()}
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
  titleFrame: {
    flex: 1,
    alignSelf: 'stretch',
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
  tool: {
    width: 36,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subheader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  subheaderMeta: {
    flex: 1,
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
  boxNameCompact: {
    fontSize: 17,
  },
  boxMetaCompact: {
    fontSize: 13,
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
