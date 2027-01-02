import { type ComponentRef, memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useArrowKeys } from '@/components/use-arrow-keys';
import { useHover } from '@/components/use-hover';
import { useWebTitle } from '@/components/use-web-title';
import { type Box, type OwnedPokemon, type Storage } from '@/data/storage';
import { type BoxMoveMode } from '@/domain/box-order';
import { colors, radius, spacing } from '@/theme';

import { BOX_HEADER_HEIGHT, boxColumns } from './box-board';
import { boxName } from './box-name';
import { DRAG_HOLD_MS, DRAG_MIN_DISTANCE, useDragApi, useDragState } from './drag-context';
import { useAreaSelection } from './use-area-selection';

const HOLD_TO_OPEN_MS = 1500;
const EMPTY_SLOTS: ReadonlySet<number> = new Set();

export function overviewZoneId(zoneId: string, page: number): string {
  return `${zoneId}:overview:${page}`;
}

export function parseOverviewZone(id: string): { zoneId: string; page: number } | null {
  const match = /^(.+):overview:(\d+)$/.exec(id);
  return match ? { zoneId: match[1], page: Number(match[2]) } : null;
}

type BoxOverviewProps = {
  storage: Storage;
  pokemon: OwnedPokemon[];
  currentIndex: number;
  keyboard: boolean;
  compact: boolean;
  slotSize: number;
  zoneId: string;
  testPrefix: string;
  matches: ReadonlySet<string> | null;
  selecting: boolean;
  selected: ReadonlySet<string>;
  moveMode: BoxMoveMode;
  onToggleSelecting: () => void;
  onToggleBox: (boxId: string) => void;
  onSelectBoxes: (boxIds: string[]) => void;
  onMoveModeChange: (mode: BoxMoveMode) => void;
  onOpenBox: (index: number) => void;
  onBack: () => void;
};

export function BoxOverview({
  storage,
  pokemon,
  currentIndex,
  keyboard,
  compact,
  slotSize,
  zoneId,
  testPrefix,
  matches,
  selecting,
  selected,
  moveMode,
  onToggleSelecting,
  onToggleBox,
  onSelectBoxes,
  onMoveModeChange,
  onOpenBox,
  onBack,
}: BoxOverviewProps) {
  const drag = useDragApi();
  const { item, hover } = useDragState();
  const overviewId = useId();
  const gridRef = useRef<ComponentRef<typeof View>>(null);
  const previousRef = useRef<ComponentRef<typeof View>>(null);
  const nextRef = useRef<ComponentRef<typeof View>>(null);
  const { t } = useTranslation();
  const titleHover = useHover();
  const previousTitleRef = useWebTitle(t('boxes.previousPage'));
  const nextTitleRef = useWebTitle(t('boxes.nextPage'));
  const moveModeTitleRef = useWebTitle(t('boxes.boxMove.label', { mode: t(`boxes.boxMove.${moveMode}`) }));
  const selectTitleRef = useWebTitle(t('boxes.selectBoxes'));
  const columns = boxColumns(storage.slotsPerBox);
  const rows = Math.ceil(storage.slotsPerBox / columns);
  const pageSize = storage.slotsPerBox;
  const pageCount = Math.max(1, Math.ceil(storage.boxes.length / pageSize));
  const [page, setPage] = useState(() => Math.floor(currentIndex / pageSize));
  const first = page * pageSize;
  const last = Math.min(first + pageSize, storage.boxes.length);
  const cell = Math.max(
    3,
    Math.min(Math.floor((slotSize - 8) / columns), Math.floor((slotSize - 20) / rows)),
  );
  const draggedBoxes = item?.type === 'boxes' ? new Set(item.boxIds) : null;

  const occupied = useMemo(() => {
    const map = new Map<string, Map<number, boolean>>();
    for (const entry of pokemon) {
      if (entry.boxId === null || entry.slot === null) continue;
      const slots = map.get(entry.boxId) ?? new Map<number, boolean>();
      slots.set(entry.slot, entry.isShiny);
      map.set(entry.boxId, slots);
    }
    return map;
  }, [pokemon]);

  const matched = useMemo(() => {
    if (matches === null) return null;
    const map = new Map<string, Set<number>>();
    for (const entry of pokemon) {
      if (entry.boxId === null || entry.slot === null || !matches.has(entry.id)) continue;
      const slots = map.get(entry.boxId) ?? new Set<number>();
      slots.add(entry.slot);
      map.set(entry.boxId, slots);
    }
    return map;
  }, [matches, pokemon]);

  const turn = useCallback(
    (step: number) => setPage((current) => (current + step + pageCount) % pageCount),
    [pageCount],
  );
  useArrowKeys(keyboard, turn);
  const pageZone = overviewZoneId(zoneId, page);

  useEffect(
    () =>
      drag.registerZone(pageZone, {
        ref: gridRef,
        columns,
        rows,
        accepts: ['pokemon', 'boxes'],
      }),
    [columns, drag, pageZone, rows],
  );
  useEffect(
    () => drag.registerFlipZone(`${zoneId}-overview-previous`, { ref: previousRef, onFlip: () => turn(-1) }),
    [drag, turn, zoneId],
  );
  useEffect(
    () => drag.registerFlipZone(`${zoneId}-overview-next`, { ref: nextRef, onFlip: () => turn(1) }),
    [drag, turn, zoneId],
  );

  const startDrag = useCallback(
    (box: Box, sourceKey: string, x: number, y: number) => {
      const boxIds =
        selecting && selected.has(box.id)
          ? storage.boxes.filter((candidate) => selected.has(candidate.id)).map((candidate) => candidate.id)
          : [box.id];
      drag.begin(
        {
          type: 'boxes',
          sourceKey,
          storageId: storage.id,
          boxIds,
          anchorId: box.id,
          mode: moveMode,
          label: boxName(box, t),
        },
        x,
        y,
      );
    },
    [drag, moveMode, selected, selecting, storage, t],
  );

  const commitArea = useCallback(
    (cells: number[]) => {
      const boxIds = cells.flatMap((cell) => {
        const box = storage.boxes[first + cell];
        return box ? [box.id] : [];
      });
      if (boxIds.length > 0) onSelectBoxes(boxIds);
    },
    [first, onSelectBoxes, storage.boxes],
  );
  const {
    cells: areaCells,
    isActive: areaActive,
    start: startArea,
    move: moveArea,
    end: endArea,
    consumeClick,
  } = useAreaSelection(gridRef, columns, rows, commitArea);

  const startGesture = useCallback(
    (box: Box | null, offset: number, sourceKey: string, x: number, y: number) => {
      if (selecting && !(box && selected.has(box.id))) startArea(offset);
      else if (box) startDrag(box, sourceKey, x, y);
    },
    [selected, selecting, startArea, startDrag],
  );

  const moveGesture = useCallback(
    (x: number, y: number) => (areaActive() ? moveArea(x, y) : drag.update(x, y)),
    [areaActive, drag, moveArea],
  );

  const endGesture = useCallback(
    (x: number, y: number, canceled: boolean) =>
      areaActive() ? endArea(canceled) : drag.end(x, y, canceled),
    [areaActive, drag, endArea],
  );

  const isRecentGesture = useCallback(
    (sourceKey: string) => drag.recentlyDragged(sourceKey) || consumeClick(),
    [consumeClick, drag],
  );

  const holdOffset =
    item?.type === 'pokemon' &&
    hover !== null &&
    hover.zoneId === pageZone &&
    storage.boxes[first + hover.slot]
      ? hover.slot
      : null;

  useEffect(() => {
    if (holdOffset === null) return undefined;
    const timer = setTimeout(() => onOpenBox(first + holdOffset), HOLD_TO_OPEN_MS);
    return () => clearTimeout(timer);
  }, [first, holdOffset, onOpenBox]);

  const pressBox = useCallback(
    (box: Box, index: number) => (selecting ? onToggleBox(box.id) : onOpenBox(index)),
    [onOpenBox, onToggleBox, selecting],
  );

  const meta = (
    <Text
      style={[styles.meta, compact && styles.metaCompact]}
      numberOfLines={1}
      testID={`${testPrefix}-overview-meta`}>
      {selecting
        ? t('boxes.selectedCount', { count: selected.size })
        : [storage.save?.gameName, t('boxes.overviewPage', { current: page + 1, total: pageCount })]
            .filter(Boolean)
            .join(' · ')}
    </Text>
  );
  const toolStyle = compact ? [styles.tool, styles.toolCompact] : styles.tool;
  const tools = (
    <>
      <Pressable
        ref={moveModeTitleRef}
        accessibilityRole="button"
        accessibilityLabel={t('boxes.boxMove.label', { mode: t(`boxes.boxMove.${moveMode}`) })}
        onPress={() => onMoveModeChange(moveMode === 'swap' ? 'reorder' : 'swap')}
        style={toolStyle}
        testID={`${testPrefix}-box-move-mode`}>
        <Text style={styles.toolText} numberOfLines={1}>
          {t(`boxes.boxMove.${moveMode}`)}
        </Text>
      </Pressable>
      <Pressable
        ref={selectTitleRef}
        accessibilityRole="button"
        accessibilityLabel={t('boxes.selectBoxes')}
        accessibilityState={{ selected: selecting }}
        onPress={onToggleSelecting}
        style={[toolStyle, selecting && styles.toolActive]}
        testID={`${testPrefix}-select-boxes`}>
        <Text style={styles.toolText}>{selecting ? '☑' : '☐'}</Text>
      </Pressable>
    </>
  );

  return (
    <View style={[styles.container, { width: slotSize * columns }]} testID={`${testPrefix}-overview`}>
      <View style={styles.header}>
        <View ref={previousRef} collapsable={false}>
          <Pressable
            ref={previousTitleRef}
            accessibilityRole="button"
            accessibilityLabel={t('boxes.previousPage')}
            onPress={() => turn(-1)}
            style={styles.arrow}
            testID={`${testPrefix}-overview-previous`}>
            <Text style={styles.arrowGlyph}>‹</Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('boxes.backToBox')}
          onPress={onBack}
          {...titleHover.hoverProps}
          style={[styles.title, titleHover.hovered && styles.titleHovered]}
          testID={`${testPrefix}-overview-title`}>
          <Text style={[styles.titleText, compact && styles.titleTextCompact]} numberOfLines={1}>
            {t('boxes.overviewRange', { from: first + 1, to: last })}
          </Text>
          {compact ? null : meta}
        </Pressable>
        {compact ? null : tools}
        <View ref={nextRef} collapsable={false}>
          <Pressable
            ref={nextTitleRef}
            accessibilityRole="button"
            accessibilityLabel={t('boxes.nextPage')}
            onPress={() => turn(1)}
            style={styles.arrow}
            testID={`${testPrefix}-overview-next`}>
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
      <View ref={gridRef} collapsable={false} style={[styles.grid, { height: slotSize * rows }]}>
        {Array.from({ length: pageSize }, (_value, offset) => {
          const index = first + offset;
          const box = storage.boxes[index] ?? null;
          const sourceKey = `${overviewId}:${offset}`;
          return (
            <BoxTile
              key={offset}
              box={box}
              index={index}
              offset={offset}
              occupied={box ? occupied.get(box.id) : undefined}
              matched={matched === null ? null : ((box ? matched.get(box.id) : undefined) ?? EMPTY_SLOTS)}
              slotsPerBox={storage.slotsPerBox}
              current={index === currentIndex}
              targeted={hover !== null && hover.zoneId === pageZone && hover.slot === offset}
              selecting={selecting}
              selected={box !== null && selected.has(box.id)}
              inArea={areaCells !== null && areaCells.has(offset)}
              holding={holdOffset === offset}
              dragging={box !== null && draggedBoxes !== null && draggedBoxes.has(box.id)}
              dragSource={item?.sourceKey === sourceKey}
              sourceKey={sourceKey}
              size={slotSize}
              cell={cell}
              testID={`${testPrefix}-overview-box-${index}`}
              onPress={pressBox}
              onGestureStart={startGesture}
              onGestureMove={moveGesture}
              onGestureEnd={endGesture}
              isRecentGesture={isRecentGesture}
            />
          );
        })}
      </View>
    </View>
  );
}

type BoxTileProps = {
  box: Box | null;
  index: number;
  offset: number;
  occupied: Map<number, boolean> | undefined;
  matched: ReadonlySet<number> | null;
  slotsPerBox: number;
  current: boolean;
  targeted: boolean;
  selecting: boolean;
  selected: boolean;
  inArea: boolean;
  holding: boolean;
  dragging: boolean;
  dragSource: boolean;
  sourceKey: string;
  size: number;
  cell: number;
  testID: string;
  onPress: (box: Box, index: number) => void;
  onGestureStart: (box: Box | null, offset: number, sourceKey: string, x: number, y: number) => void;
  onGestureMove: (x: number, y: number) => void;
  onGestureEnd: (x: number, y: number, canceled: boolean) => void;
  isRecentGesture: (sourceKey: string) => boolean;
};

const BoxTile = memo(function BoxTile({
  box,
  index,
  offset,
  occupied,
  matched,
  slotsPerBox,
  current,
  targeted,
  selecting,
  selected,
  inArea,
  holding,
  dragging,
  dragSource,
  sourceKey,
  size,
  cell,
  testID,
  onPress,
  onGestureStart,
  onGestureMove,
  onGestureEnd,
  isRecentGesture,
}: BoxTileProps) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const pan = usePanGesture({
    minDistance: DRAG_MIN_DISTANCE,
    activateAfterLongPress: DRAG_HOLD_MS,
    runOnJS: true,
    enabled: box !== null || dragSource || selecting,
    onActivate: (event) => onGestureStart(box, offset, sourceKey, event.absoluteX, event.absoluteY),
    onUpdate: (event) => onGestureMove(event.absoluteX, event.absoluteY),
    onDeactivate: (event) => onGestureEnd(event.absoluteX, event.absoluteY, event.canceled),
  });

  if (!box) {
    return (
      <GestureDetector gesture={pan}>
        <View style={[{ width: size, height: size }, inArea && styles.emptyInArea]} collapsable={false} />
      </GestureDetector>
    );
  }

  const count = occupied?.size ?? 0;
  const name = boxName(box, t);

  return (
    <GestureDetector gesture={pan}>
      <View style={{ width: size, height: size, padding: 1 }} collapsable={false}>
        <Pressable
          accessibilityRole={selecting ? 'checkbox' : 'button'}
          accessibilityLabel={`${name}, ${count}/${slotsPerBox}`}
          accessibilityState={selecting ? { checked: selected } : { selected: current }}
          onPress={() => {
            if (!isRecentGesture(sourceKey)) onPress(box, index);
          }}
          {...hoverProps}
          style={[
            styles.tile,
            hovered && styles.tileHovered,
            current && !selecting && styles.tileCurrent,
            selected && styles.tileSelected,
            inArea && styles.tileInArea,
            targeted && styles.tileTargeted,
            dragging && styles.tileDragging,
            matched !== null && matched.size === 0 && styles.tileUnmatched,
          ]}
          testID={testID}>
          <View style={styles.tileContent} pointerEvents="none">
            <Text style={styles.tileName} numberOfLines={1}>
              {name}
            </Text>
            <View style={[styles.dots, { width: boxColumns(slotsPerBox) * cell }]}>
              {Array.from({ length: slotsPerBox }, (_value, slot) => (
                <View
                  key={slot}
                  style={[
                    styles.dot,
                    { width: cell - 2, height: cell - 2, borderRadius: (cell - 2) / 3 },
                    occupied?.has(slot) && styles.dotFilled,
                    occupied?.get(slot) && styles.dotShiny,
                    matched !== null && occupied?.has(slot) && !matched.has(slot) && styles.dotUnmatched,
                    matched?.has(slot) && styles.dotMatched,
                  ]}
                />
              ))}
            </View>
            {matched !== null && matched.size > 0 ? (
              <View style={styles.matchCount} testID={`${testID}-matches`}>
                <Text style={styles.matchCountText}>{matched.size}</Text>
              </View>
            ) : null}
            {selected ? (
              <View style={styles.check}>
                <Text style={styles.checkGlyph}>✓</Text>
              </View>
            ) : null}
          </View>
          {holding ? <HoldProgress testID={`${testID}-hold`} /> : null}
        </Pressable>
      </View>
    </GestureDetector>
  );
});

function HoldProgress({ testID }: { testID: string }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(1, { duration: HOLD_TO_OPEN_MS, easing: Easing.linear }));
  }, [progress]);
  const style = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  return <Animated.View pointerEvents="none" style={[styles.holdBar, style]} testID={testID} />;
}

const styles = StyleSheet.create({
  container: {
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
  title: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  titleHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  titleText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  titleTextCompact: {
    fontSize: 17,
  },
  metaCompact: {
    fontSize: 13,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tile: {
    flex: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tileHovered: {
    borderColor: colors.textMuted,
  },
  tileCurrent: {
    borderColor: colors.accent,
  },
  tileTargeted: {
    borderColor: colors.accent,
    backgroundColor: colors.accentTint,
  },
  tileSelected: {
    borderColor: colors.sandbox,
    backgroundColor: colors.sandboxTint,
  },
  tileInArea: {
    borderColor: colors.sandbox,
    borderStyle: 'dashed',
    backgroundColor: colors.sandboxTint,
  },
  emptyInArea: {
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.sandbox,
    borderStyle: 'dashed',
  },
  holdBar: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  tileDragging: {
    opacity: 0.35,
  },
  tileContent: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  check: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.sandbox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkGlyph: {
    color: colors.text,
    fontSize: 9,
    lineHeight: 10,
    fontWeight: '700',
  },
  tool: {
    height: 40,
    minWidth: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolCompact: {
    height: 32,
    minWidth: 36,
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
  toolText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  tileName: {
    alignSelf: 'stretch',
    textAlign: 'center',
    color: colors.text,
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 12,
    paddingHorizontal: 2,
  },
  dots: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dot: {
    margin: 1,
    backgroundColor: colors.border,
  },
  dotFilled: {
    backgroundColor: colors.caught,
  },
  dotShiny: {
    backgroundColor: colors.shiny,
  },
  dotUnmatched: {
    opacity: 0.25,
  },
  dotMatched: {
    backgroundColor: colors.text,
  },
  tileUnmatched: {
    opacity: 0.4,
  },
  matchCount: {
    position: 'absolute',
    top: 1,
    right: 1,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchCountText: {
    color: colors.text,
    fontSize: 10,
    fontWeight: '700',
  },
});
