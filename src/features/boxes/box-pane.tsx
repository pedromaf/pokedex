import { useCallback, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';

import { type Box, type OwnedPokemon, type Storage } from '@/data/storage';
import { type BoxMoveMode } from '@/domain/box-order';
import { activateTab, type BoxTab, closeTab, updateTab, type Workspace } from '@/domain/box-workspace';
import { type StorageKind } from '@/domain/transfer';
import { colors, radius, spacing } from '@/theme';

import { BOX_HEADER_HEIGHT, BoxBoard, boxColumns } from './box-board';
import { BoxOverview } from './box-overview';
import { type SlotBadge } from './box-slot';
import { BoxTabStrip, type StripAction, type StripTab } from './box-tab-strip';

export const PANE_PADDING = spacing.md;
const MIN_SLOT = 40;
const MAX_SLOT = 160;
const NO_SELECTION: readonly string[] = [];
const PANE_BORDER = 1;

type BoxPaneProps = {
  groupIndex: number;
  tab: BoxTab;
  stripTabs: StripTab[];
  actions: StripAction[];
  canCloseTabs: boolean;
  focused: boolean;
  keyboard: boolean;
  fillHeight: boolean;
  storage: Storage;
  sandbox: boolean;
  changedSlots: ReadonlySet<string> | null;
  focusedId: string | null;
  matches: ReadonlySet<string> | null;
  pokemon: OwnedPokemon[];
  update: (change: (workspace: Workspace) => Workspace) => void;
  slotLabel: (pokemon: OwnedPokemon | null, slot: number) => string;
  slotBadge: (pokemon: OwnedPokemon | null) => SlotBadge | null;
  onSlotPress: (storage: Storage, box: Box, slot: number, pokemon: OwnedPokemon | null) => void;
  onRename: (box: Box) => void;
};

export function testPrefixFor(kind: StorageKind, groupIndex: number): string {
  return groupIndex === 0 ? kind : `${kind}-split`;
}

export function zoneIdFor(groupIndex: number): string {
  return `pane-${groupIndex}`;
}

export function BoxPane({
  groupIndex,
  tab,
  stripTabs,
  actions,
  canCloseTabs,
  focused,
  keyboard,
  fillHeight,
  storage,
  sandbox,
  changedSlots,
  focusedId,
  matches,
  pokemon,
  update,
  slotLabel,
  slotBadge,
  onSlotPress,
  onRename,
}: BoxPaneProps) {
  const columns = boxColumns(storage.slotsPerBox);
  const rows = Math.ceil(storage.slotsPerBox / columns);
  const [space, setSpace] = useState<{ width: number; height: number } | null>(null);
  const [stripHeight, setStripHeight] = useState<number | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selectedBoxes, setSelectedBoxes] = useState<ReadonlySet<string>>(new Set());
  const [moveMode, setMoveMode] = useState<BoxMoveMode>('swap');
  const [selectingPokemon, setSelectingPokemon] = useState(false);
  const [pokemonSelection, setPokemonSelection] = useState<{ boxId: string; ids: string[] } | null>(null);
  const chrome = 2 * (PANE_PADDING + PANE_BORDER);
  const measured = space !== null && stripHeight !== null;
  const byWidth = space ? Math.floor((space.width - chrome) / columns) : 0;
  const byHeight =
    space && fillHeight
      ? Math.floor((space.height - (stripHeight ?? 0) - chrome - BOX_HEADER_HEIGHT - spacing.sm) / rows)
      : MAX_SLOT;
  const slotSize = Math.max(MIN_SLOT, Math.min(MAX_SLOT, byWidth, byHeight));

  function measureSpace(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setSpace((current) =>
      current && current.width === width && (!fillHeight || current.height === height)
        ? current
        : { width, height },
    );
  }

  function measureStrip(event: LayoutChangeEvent) {
    const { height } = event.nativeEvent.layout;
    setStripHeight((current) => (current === height ? current : height));
  }
  const testPrefix = testPrefixFor(storage.kind, groupIndex);
  const overview = tab.mode === 'overview';

  const change = useCallback(
    (patch: Partial<BoxTab>) => update((workspace) => updateTab(workspace, groupIndex, tab.id, patch)),
    [groupIndex, tab.id, update],
  );

  const changeBoxIndex = useCallback(
    (next: (index: number) => number) =>
      update((workspace) => {
        const current = workspace.groups[groupIndex]?.tabs.find((candidate) => candidate.id === tab.id);
        return current
          ? updateTab(workspace, groupIndex, tab.id, { boxIndex: next(current.boxIndex) })
          : workspace;
      }),
    [groupIndex, tab.id, update],
  );

  const activate = useCallback(
    (group: number, tabId: string) => update((workspace) => activateTab(workspace, group, tabId)),
    [update],
  );

  const toggleSelecting = useCallback(() => {
    setSelecting((current) => !current);
    setSelectedBoxes(new Set());
  }, []);

  const toggleBox = useCallback(
    (boxId: string) =>
      setSelectedBoxes((current) => {
        const next = new Set(current);
        if (next.has(boxId)) next.delete(boxId);
        else next.add(boxId);
        return next;
      }),
    [],
  );

  const selectBoxes = useCallback(
    (boxIds: string[]) => setSelectedBoxes((current) => new Set([...current, ...boxIds])),
    [],
  );

  const openOverview = useCallback(() => change({ mode: 'overview' }), [change]);
  const openBox = useCallback((index: number) => change({ mode: 'box', boxIndex: index }), [change]);
  const backToBox = useCallback(() => change({ mode: 'box' }), [change]);

  const toggleSelectingPokemon = useCallback(() => {
    setSelectingPokemon((current) => !current);
    setPokemonSelection(null);
  }, []);

  const changePokemonSelection = useCallback(
    (boxId: string, ids: string[]) => setPokemonSelection({ boxId, ids }),
    [],
  );

  const currentBoxId = storage.boxes[tab.boxIndex]?.id;
  const selection =
    pokemonSelection && pokemonSelection.boxId === currentBoxId ? pokemonSelection.ids : NO_SELECTION;

  return (
    <View style={fillHeight && styles.fill} onLayout={measureSpace}>
      <View
        style={[styles.pane, focused && styles.paneFocused, sandbox && styles.paneSandbox]}
        testID={`box-pane-${groupIndex}`}>
        <View onLayout={measureStrip}>
          <BoxTabStrip
            tabs={stripTabs}
            actions={actions}
            canClose={canCloseTabs}
            onActivate={activate}
            onClose={(group, tabId) => update((workspace) => closeTab(workspace, group, tabId))}
          />
        </View>
        <View style={styles.body}>
          <View style={styles.boardFrame}>
            {measured ? (
              <>
                <View
                  style={overview && styles.hidden}
                  pointerEvents={overview ? 'none' : 'auto'}
                  accessibilityElementsHidden={overview}
                  importantForAccessibility={overview ? 'no-hide-descendants' : 'auto'}>
                  <BoxBoard
                    storage={storage}
                    pokemon={pokemon}
                    boxIndex={tab.boxIndex}
                    onBoxIndexChange={changeBoxIndex}
                    slotSize={slotSize}
                    zoneId={zoneIdFor(groupIndex)}
                    active={!overview}
                    keyboard={keyboard && !overview}
                    compact={!fillHeight}
                    testPrefix={testPrefix}
                    slotLabel={slotLabel}
                    slotBadge={slotBadge}
                    onSlotPress={(box, slot, entry) => onSlotPress(storage, box, slot, entry)}
                    onOpenOverview={openOverview}
                    onRename={onRename}
                    changedSlots={changedSlots}
                    focusedId={focusedId}
                    matches={matches}
                    selecting={selectingPokemon}
                    selection={selection}
                    onToggleSelecting={toggleSelectingPokemon}
                    onSelectionChange={changePokemonSelection}
                  />
                </View>
                {overview ? (
                  <BoxOverview
                    key={tab.id}
                    storage={storage}
                    pokemon={pokemon}
                    currentIndex={tab.boxIndex}
                    keyboard={keyboard}
                    compact={!fillHeight}
                    slotSize={slotSize}
                    zoneId={zoneIdFor(groupIndex)}
                    testPrefix={testPrefix}
                    matches={matches}
                    selecting={selecting}
                    selected={selectedBoxes}
                    moveMode={moveMode}
                    onToggleSelecting={toggleSelecting}
                    onToggleBox={toggleBox}
                    onSelectBoxes={selectBoxes}
                    onMoveModeChange={setMoveMode}
                    onOpenBox={openBox}
                    onBack={backToBox}
                  />
                ) : null}
              </>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: PANE_BORDER,
    borderColor: colors.border,
    overflow: 'hidden',
    flexShrink: 1,
  },
  hidden: {
    position: 'absolute',
    opacity: 0,
  },
  paneSandbox: {
    borderColor: colors.sandbox,
  },
  paneFocused: {
    borderColor: colors.textMuted,
  },
  fill: {
    flex: 1,
  },
  body: {
    padding: PANE_PADDING,
    gap: spacing.sm,
  },
  boardFrame: {
    alignItems: 'center',
  },
});
