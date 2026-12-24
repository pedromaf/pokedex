import { type ComponentRef, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { type Box, type OwnedPokemon, type Storage } from '@/data/storage';
import { colors, radius, spacing } from '@/theme';

import { BOX_COLUMNS, BOX_HEADER_HEIGHT } from './box-board';
import { boxName } from './box-name';
import { useDragApi, useDragState } from './drag-context';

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
  slotSize: number;
  zoneId: string;
  testPrefix: string;
  onOpenBox: (index: number) => void;
  onBack: () => void;
};

export function BoxOverview({
  storage,
  pokemon,
  currentIndex,
  slotSize,
  zoneId,
  testPrefix,
  onOpenBox,
  onBack,
}: BoxOverviewProps) {
  const drag = useDragApi();
  const { hover } = useDragState();
  const gridRef = useRef<ComponentRef<typeof View>>(null);
  const previousRef = useRef<ComponentRef<typeof View>>(null);
  const nextRef = useRef<ComponentRef<typeof View>>(null);
  const { t } = useTranslation();
  const titleHover = useHover();
  const rows = storage.slotsPerBox / BOX_COLUMNS;
  const pageSize = BOX_COLUMNS * rows;
  const pageCount = Math.max(1, Math.ceil(storage.boxes.length / pageSize));
  const [page, setPage] = useState(() => Math.floor(currentIndex / pageSize));
  const first = page * pageSize;
  const last = Math.min(first + pageSize, storage.boxes.length);
  const cell = Math.max(3, Math.min(Math.floor((slotSize - 8) / BOX_COLUMNS), Math.floor((slotSize - 20) / rows)));

  const occupied = useMemo(() => {
    const map = new Map<string, Set<number>>();
    for (const entry of pokemon) {
      if (entry.boxId === null || entry.slot === null) continue;
      const slots = map.get(entry.boxId) ?? new Set<number>();
      slots.add(entry.slot);
      map.set(entry.boxId, slots);
    }
    return map;
  }, [pokemon]);

  const turn = useCallback(
    (step: number) => setPage((current) => (current + step + pageCount) % pageCount),
    [pageCount],
  );
  const pageZone = overviewZoneId(zoneId, page);

  useEffect(
    () => drag.registerZone(pageZone, { ref: gridRef, columns: BOX_COLUMNS, rows }),
    [drag, pageZone, rows],
  );
  useEffect(
    () => drag.registerFlipZone(`${zoneId}-overview-previous`, { ref: previousRef, onFlip: () => turn(-1) }),
    [drag, turn, zoneId],
  );
  useEffect(
    () => drag.registerFlipZone(`${zoneId}-overview-next`, { ref: nextRef, onFlip: () => turn(1) }),
    [drag, turn, zoneId],
  );

  return (
    <View style={[styles.container, { width: slotSize * BOX_COLUMNS }]} testID={`${testPrefix}-overview`}>
      <View style={styles.header}>
        <View ref={previousRef} collapsable={false}>
          <Pressable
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
          <Text style={styles.titleText}>{t('boxes.overviewRange', { from: first + 1, to: last })}</Text>
          <Text style={styles.meta}>{t('boxes.overviewPage', { current: page + 1, total: pageCount })}</Text>
        </Pressable>
        <View ref={nextRef} collapsable={false}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('boxes.nextPage')}
            onPress={() => turn(1)}
            style={styles.arrow}
            testID={`${testPrefix}-overview-next`}>
            <Text style={styles.arrowGlyph}>›</Text>
          </Pressable>
        </View>
      </View>
      <View ref={gridRef} collapsable={false} style={[styles.grid, { height: slotSize * rows }]}>
        {Array.from({ length: pageSize }, (_value, offset) => {
          const index = first + offset;
          const box = storage.boxes[index];
          if (!box) return <View key={offset} style={{ width: slotSize, height: slotSize }} />;
          return (
            <BoxTile
              key={box.id}
              box={box}
              index={index}
              occupied={occupied.get(box.id)}
              slotsPerBox={storage.slotsPerBox}
              current={index === currentIndex}
              targeted={hover !== null && hover.zoneId === pageZone && hover.slot === offset}
              size={slotSize}
              cell={cell}
              testID={`${testPrefix}-overview-box-${index}`}
              onPress={onOpenBox}
            />
          );
        })}
      </View>
    </View>
  );
}

type BoxTileProps = {
  box: Box;
  index: number;
  occupied: Set<number> | undefined;
  slotsPerBox: number;
  current: boolean;
  targeted: boolean;
  size: number;
  cell: number;
  testID: string;
  onPress: (index: number) => void;
};

const BoxTile = memo(function BoxTile({
  box,
  index,
  occupied,
  slotsPerBox,
  current,
  targeted,
  size,
  cell,
  testID,
  onPress,
}: BoxTileProps) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const count = occupied?.size ?? 0;
  const name = boxName(box, t);

  return (
    <View style={{ width: size, height: size, padding: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${count}/${slotsPerBox}`}
        accessibilityState={{ selected: current }}
        onPress={() => onPress(index)}
        {...hoverProps}
        style={[
          styles.tile,
          hovered && styles.tileHovered,
          current && styles.tileCurrent,
          targeted && styles.tileTargeted,
        ]}
        testID={testID}>
        <Text style={styles.tileName} numberOfLines={1}>
          {name}
        </Text>
        <View style={[styles.dots, { width: BOX_COLUMNS * cell }]}>
          {Array.from({ length: slotsPerBox }, (_value, slot) => (
            <View
              key={slot}
              style={[
                styles.dot,
                { width: cell - 2, height: cell - 2, borderRadius: (cell - 2) / 3 },
                occupied?.has(slot) && styles.dotFilled,
              ]}
            />
          ))}
        </View>
      </Pressable>
    </View>
  );
});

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
    backgroundColor: colors.border,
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
});
