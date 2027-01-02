import {
  type ComponentRef,
  createContext,
  type PropsWithChildren,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { type BoxMoveMode } from '@/domain/box-order';
import { type GroupMember } from '@/domain/group-move';
import { contains, type Frame, slotAtPoint } from '@/domain/grid';
import { PokemonSprite } from '@/features/assets/pokemon-sprite';
import { colors, radius } from '@/theme';

import { type Measurable, measure } from './measure';

export type PokemonDragItem = {
  type: 'pokemon';
  sourceKey: string;
  pokemonId: string;
  formId: number;
  shiny: boolean;
  group: PokemonGroup | null;
};

export type PokemonGroup = {
  storageId: string;
  boxId: string;
  members: GroupMember[];
};

export type BoxDragItem = {
  type: 'boxes';
  sourceKey: string;
  storageId: string;
  boxIds: string[];
  anchorId: string;
  mode: BoxMoveMode;
  label: string;
};

export type DragItem = PokemonDragItem | BoxDragItem;

export type DropTarget = {
  zoneId: string;
  slot: number;
};

type Zone = {
  ref: RefObject<Measurable | null>;
  columns: number;
  rows: number;
  accepts: DragItem['type'][];
  priority?: number;
};

type FlipZone = {
  ref: RefObject<Measurable | null>;
  onFlip: () => void;
};

type DragState = {
  item: DragItem | null;
  hover: DropTarget | null;
};

type DragApi = {
  registerZone: (id: string, zone: Zone) => () => void;
  registerFlipZone: (id: string, zone: FlipZone) => () => void;
  begin: (item: DragItem, x: number, y: number) => void;
  update: (x: number, y: number) => void;
  end: (x: number, y: number, canceled: boolean) => void;
  recentlyDragged: (sourceKey: string) => boolean;
};

const DragStateContext = createContext<DragState>({ item: null, hover: null });
const DragApiContext = createContext<DragApi | null>(null);

const FLIP_DELAY_MS = 550;
const CLICK_GUARD_MS = 300;
const OVERLAY_SIZE = 72;

export const DRAG_HOLD_MS = Platform.OS === 'web' ? undefined : 500;

type DragProviderProps = PropsWithChildren<{
  onDrop: (item: DragItem, target: DropTarget) => void;
}>;

export function DragProvider({ onDrop, children }: DragProviderProps) {
  const [state, setState] = useState<DragState>({ item: null, hover: null });
  const zones = useRef(new Map<string, Zone>());
  const flipZones = useRef(new Map<string, FlipZone>());
  const frames = useRef(new Map<string, Frame>());
  const flipFrames = useRef(new Map<string, Frame>());
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const flipTimer = useRef<{ id: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const endedAt = useRef(0);
  const lastSource = useRef<string | null>(null);
  const item = useRef<DragItem | null>(null);
  const hover = useRef<DropTarget | null>(null);
  const onDropRef = useRef(onDrop);
  const pointerX = useSharedValue(0);
  const pointerY = useSharedValue(0);
  const rootX = useSharedValue(0);
  const rootY = useSharedValue(0);

  useEffect(() => {
    onDropRef.current = onDrop;
  }, [onDrop]);

  const measureAll = useCallback(async () => {
    const [root, zoneFrames, flipZoneFrames] = await Promise.all([
      measure(rootRef.current),
      Promise.all([...zones.current].map(async ([id, zone]) => [id, await measure(zone.ref.current)] as const)),
      Promise.all([...flipZones.current].map(async ([id, zone]) => [id, await measure(zone.ref.current)] as const)),
    ]);
    if (root) {
      rootX.set(root.x);
      rootY.set(root.y);
    }
    frames.current = new Map(zoneFrames.filter((entry): entry is [string, Frame] => entry[1] !== null));
    flipFrames.current = new Map(flipZoneFrames.filter((entry): entry is [string, Frame] => entry[1] !== null));
  }, [rootX, rootY]);

  const targetAt = useCallback((x: number, y: number): DropTarget | null => {
    const type = item.current?.type;
    const ordered = [...frames.current].sort(
      ([a], [b]) => (zones.current.get(b)?.priority ?? 0) - (zones.current.get(a)?.priority ?? 0),
    );
    for (const [zoneId, frame] of ordered) {
      const zone = zones.current.get(zoneId);
      if (!zone || !type || !zone.accepts.includes(type)) continue;
      const slot = slotAtPoint(frame, zone.columns, zone.rows, x, y);
      if (slot !== null) return { zoneId, slot };
    }
    return null;
  }, []);

  const clearFlip = useCallback(() => {
    if (flipTimer.current) clearTimeout(flipTimer.current.timer);
    flipTimer.current = null;
  }, []);

  const trackFlip = useCallback(
    (x: number, y: number) => {
      const hit = [...flipFrames.current].find(([, frame]) => contains(frame, x, y))?.[0];
      if (!hit) {
        clearFlip();
        return;
      }
      if (flipTimer.current?.id === hit) return;
      clearFlip();
      const schedule = () => {
        flipTimer.current = {
          id: hit,
          timer: setTimeout(() => {
            flipZones.current.get(hit)?.onFlip();
            schedule();
          }, FLIP_DELAY_MS),
        };
      };
      schedule();
    },
    [clearFlip],
  );

  const setHover = useCallback((next: DropTarget | null) => {
    const current = hover.current;
    if (current?.zoneId === next?.zoneId && current?.slot === next?.slot) return;
    hover.current = next;
    setState((previous) => ({ ...previous, hover: next }));
  }, []);

  const api = useMemo<DragApi>(
    () => ({
      registerZone: (id, zone) => {
        zones.current.set(id, zone);
        if (item.current) void measureAll();
        return () => {
          zones.current.delete(id);
          frames.current.delete(id);
        };
      },
      registerFlipZone: (id, zone) => {
        flipZones.current.set(id, zone);
        if (item.current) void measureAll();
        return () => {
          flipZones.current.delete(id);
          flipFrames.current.delete(id);
        };
      },
      begin: (next, x, y) => {
        item.current = next;
        pointerX.set(x);
        pointerY.set(y);
        hover.current = null;
        setState({ item: next, hover: null });
        void measureAll();
      },
      update: (x, y) => {
        if (!item.current) return;
        pointerX.set(x);
        pointerY.set(y);
        setHover(targetAt(x, y));
        trackFlip(x, y);
      },
      end: (x, y, canceled) => {
        const dragged = item.current;
        const target = canceled || !dragged ? null : targetAt(x, y);
        clearFlip();
        item.current = null;
        hover.current = null;
        endedAt.current = Date.now();
        lastSource.current = dragged?.sourceKey ?? null;
        setState({ item: null, hover: null });
        if (dragged && target) onDropRef.current(dragged, target);
      },
      recentlyDragged: (sourceKey) => {
        if (item.current !== null) return true;
        if (lastSource.current !== sourceKey) return false;
        lastSource.current = null;
        return Date.now() - endedAt.current < CLICK_GUARD_MS;
      },
    }),
    [clearFlip, measureAll, pointerX, pointerY, setHover, targetAt, trackFlip],
  );

  const overlayStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: pointerX.get() - rootX.get() - OVERLAY_SIZE / 2 },
      { translateY: pointerY.get() - rootY.get() - OVERLAY_SIZE / 2 },
    ],
  }));

  return (
    <DragApiContext value={api}>
      <DragStateContext value={state}>
        <View ref={rootRef} style={styles.root} collapsable={false}>
          {children}
          {state.item ? (
            <Animated.View pointerEvents="none" style={[styles.overlay, overlayStyle]} testID="drag-overlay">
              {state.item.type === 'pokemon' ? (
                <>
                  <PokemonSprite formId={state.item.formId} shiny={state.item.shiny} size={OVERLAY_SIZE} />
                  {state.item.group ? (
                    <Text style={styles.groupCount} testID="drag-overlay-count">
                      ×{state.item.group.members.length}
                    </Text>
                  ) : null}
                </>
              ) : (
                <View style={styles.boxOverlay}>
                  <Text style={styles.boxOverlayLabel} numberOfLines={2}>
                    {state.item.label}
                  </Text>
                  {state.item.boxIds.length > 1 ? (
                    <Text style={styles.boxOverlayCount}>×{state.item.boxIds.length}</Text>
                  ) : null}
                </View>
              )}
            </Animated.View>
          ) : null}
        </View>
      </DragStateContext>
    </DragApiContext>
  );
}

export function useDragState(): DragState {
  return use(DragStateContext);
}

export function useDragApi(): DragApi {
  const api = use(DragApiContext);
  if (!api) throw new Error('useDragApi must be used inside DragProvider');
  return api;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  boxOverlay: {
    flex: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  boxOverlayLabel: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  groupCount: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    minWidth: 24,
    paddingHorizontal: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.sandbox,
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    overflow: 'hidden',
  },
  boxOverlayCount: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  overlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: OVERLAY_SIZE,
    height: OVERLAY_SIZE,
    opacity: 0.9,
  },
});
