import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { type Box, type OwnedPokemon, type Storage } from '@/data/storage';
import { colors, radius, spacing } from '@/theme';

import { BOX_COLUMNS } from './box-board';
import { boxName } from './box-name';

const TILE_MIN_WIDTH = 112;
const TILE_GAP = spacing.sm;
const TILE_PADDING = spacing.sm;
const HEADER_HEIGHT = 40;

type BoxOverviewProps = {
  storage: Storage;
  pokemon: OwnedPokemon[];
  currentIndex: number;
  width: number;
  height: number;
  testPrefix: string;
  onOpenBox: (index: number) => void;
  onBack: () => void;
};

export function BoxOverview({
  storage,
  pokemon,
  currentIndex,
  width,
  height,
  testPrefix,
  onOpenBox,
  onBack,
}: BoxOverviewProps) {
  const { t } = useTranslation();
  const columns = Math.max(2, Math.floor((width + TILE_GAP) / (TILE_MIN_WIDTH + TILE_GAP)));
  const tileWidth = (width - TILE_GAP * (columns - 1)) / columns;
  const rows = storage.slotsPerBox / BOX_COLUMNS;
  const dot = Math.max(4, Math.min(12, Math.floor((tileWidth - TILE_PADDING * 2) / BOX_COLUMNS) - 2));
  const tileHeight = TILE_PADDING * 2 + 18 + 4 + rows * (dot + 2) + 4 + 14;
  const rowLength = tileHeight + TILE_GAP;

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

  return (
    <View style={[styles.container, { width, height }]} testID={`${testPrefix}-overview`}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('boxes.backToBox')}
          onPress={onBack}
          style={styles.back}
          testID={`${testPrefix}-overview-back`}>
          <Text style={styles.backGlyph}>‹</Text>
        </Pressable>
        <Text style={styles.title}>{t('boxes.overview')}</Text>
        <Text style={styles.count}>{t('boxes.boxCount', { count: storage.boxes.length })}</Text>
      </View>
      <FlatList
        key={columns}
        data={storage.boxes}
        keyExtractor={(box) => box.id}
        numColumns={columns}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.list}
        initialScrollIndex={Math.max(0, Math.floor(currentIndex / columns) - 1)}
        getItemLayout={(_data, index) => ({ length: rowLength, offset: rowLength * index, index })}
        initialNumToRender={columns * 6}
        renderItem={({ item, index }) => (
          <BoxTile
            box={item}
            index={index}
            occupied={occupied.get(item.id)}
            slotsPerBox={storage.slotsPerBox}
            current={index === currentIndex}
            width={tileWidth}
            height={tileHeight}
            dot={dot}
            testID={`${testPrefix}-overview-box-${index}`}
            onPress={onOpenBox}
          />
        )}
      />
    </View>
  );
}

type BoxTileProps = {
  box: Box;
  index: number;
  occupied: Set<number> | undefined;
  slotsPerBox: number;
  current: boolean;
  width: number;
  height: number;
  dot: number;
  testID: string;
  onPress: (index: number) => void;
};

const BoxTile = memo(function BoxTile({
  box,
  index,
  occupied,
  slotsPerBox,
  current,
  width,
  height,
  dot,
  testID,
  onPress,
}: BoxTileProps) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const count = occupied?.size ?? 0;
  const name = boxName(box, t);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${count}/${slotsPerBox}`}
      accessibilityState={{ selected: current }}
      onPress={() => onPress(index)}
      {...hoverProps}
      style={[styles.tile, { width, height }, hovered && styles.tileHovered, current && styles.tileCurrent]}
      testID={testID}>
      <Text style={styles.tileName} numberOfLines={1}>
        {name}
      </Text>
      <View style={[styles.dots, { width: BOX_COLUMNS * (dot + 2) }]}>
        {Array.from({ length: slotsPerBox }, (_value, slot) => (
          <View
            key={slot}
            style={[
              styles.dot,
              { width: dot, height: dot, borderRadius: dot / 3 },
              occupied?.has(slot) && styles.dotFilled,
            ]}
          />
        ))}
      </View>
      <Text style={[styles.tileCount, count === slotsPerBox && styles.full]}>
        {count}/{slotsPerBox}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  header: {
    height: HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backGlyph: {
    color: colors.text,
    fontSize: 26,
    lineHeight: 28,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  count: {
    color: colors.textMuted,
    fontSize: 12,
  },
  list: {
    gap: TILE_GAP,
    paddingBottom: spacing.sm,
  },
  row: {
    gap: TILE_GAP,
  },
  tile: {
    padding: TILE_PADDING,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    gap: 4,
  },
  tileHovered: {
    borderColor: colors.textMuted,
  },
  tileCurrent: {
    borderColor: colors.accent,
  },
  tileName: {
    alignSelf: 'stretch',
    textAlign: 'center',
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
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
  tileCount: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
  },
  full: {
    color: colors.partial,
  },
});
