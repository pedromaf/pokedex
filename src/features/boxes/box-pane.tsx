import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';

import { SegmentedControl } from '@/components/segmented-control';
import { type Box, type OwnedPokemon, type Storage } from '@/data/storage';
import { type BoxMoveMode } from '@/domain/box-order';
import { activateTab, type BoxTab, closeTab, updateTab, type Workspace } from '@/domain/box-workspace';
import { type StorageKind } from '@/domain/transfer';
import { colors, radius, spacing } from '@/theme';

import { BOX_COLUMNS, BOX_HEADER_HEIGHT, BoxBoard } from './box-board';
import { BoxOverview } from './box-overview';
import { BoxTabStrip, type StripAction, type StripTab } from './box-tab-strip';

export const PANE_PADDING = spacing.md;
const MIN_SLOT = 40;
const MAX_SLOT = 160;
const NO_SELECTION: readonly string[] = [];

type BoxPaneProps = {
  groupIndex: number;
  tab: BoxTab;
  stripTabs: StripTab[];
  actions: StripAction[];
  canCloseTabs: boolean;
  focused: boolean;
  fillHeight: boolean;
  storages: Storage[];
  pokemon: OwnedPokemon[];
  update: (change: (workspace: Workspace) => Workspace) => void;
  slotLabel: (pokemon: OwnedPokemon | null, slot: number) => string;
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
  fillHeight,
  storages,
  pokemon,
  update,
  slotLabel,
  onSlotPress,
  onRename,
}: BoxPaneProps) {
  const { t } = useTranslation();
  const storage = storages.find((candidate) => candidate.kind === tab.kind);
  const rows = storage ? storage.slotsPerBox / BOX_COLUMNS : 5;
  const [frame, setFrame] = useState<{ width: number; height: number } | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selectedBoxes, setSelectedBoxes] = useState<ReadonlySet<string>>(new Set());
  const [moveMode, setMoveMode] = useState<BoxMoveMode>('swap');
  const [selectingPokemon, setSelectingPokemon] = useState(false);
  const [pokemonSelection, setPokemonSelection] = useState<{ boxId: string; ids: string[] } | null>(null);
  const byWidth = frame ? Math.floor(frame.width / BOX_COLUMNS) : 0;
  const byHeight =
    frame && fillHeight ? Math.floor((frame.height - BOX_HEADER_HEIGHT - spacing.sm) / rows) : MAX_SLOT;
  const slotSize = Math.max(MIN_SLOT, Math.min(MAX_SLOT, byWidth, byHeight));

  function measureFrame(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setFrame((current) =>
      current && current.width === width && (!fillHeight || current.height === height)
        ? current
        : { width, height },
    );
  }
  const testPrefix = testPrefixFor(tab.kind, groupIndex);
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

  const currentBoxId = storage?.boxes[tab.boxIndex]?.id;
  const selection =
    pokemonSelection && pokemonSelection.boxId === currentBoxId ? pokemonSelection.ids : NO_SELECTION;

  function changeKind(kind: StorageKind) {
    setSelectedBoxes(new Set());
    setPokemonSelection(null);
    const count = storages.find((candidate) => candidate.kind === kind)?.boxes.length ?? 1;
    change({ kind, boxIndex: Math.min(tab.boxIndex, count - 1) });
  }

  return (
    <View
      style={[styles.pane, fillHeight && styles.fill, focused && styles.paneFocused]}
      testID={`box-pane-${groupIndex}`}>
      <BoxTabStrip
        tabs={stripTabs}
        actions={actions}
        canClose={canCloseTabs}
        onActivate={activate}
        onClose={(group, tabId) => update((workspace) => closeTab(workspace, group, tabId))}
      />
      <View style={[styles.body, fillHeight && styles.fill]}>
        <SegmentedControl
          options={[
            { value: 'home', label: t('boxes.home') },
            { value: 'bank', label: t('boxes.bank') },
          ]}
          value={tab.kind}
          onChange={changeKind}
        />
        <View style={[styles.boardFrame, fillHeight && styles.fill]} onLayout={measureFrame}>
          {storage && frame ? (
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
                  testPrefix={testPrefix}
                  slotLabel={slotLabel}
                  onSlotPress={(box, slot, entry) => onSlotPress(storage, box, slot, entry)}
                  onOpenOverview={openOverview}
                  onRename={onRename}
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
                  slotSize={slotSize}
                  zoneId={zoneIdFor(groupIndex)}
                  testPrefix={testPrefix}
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
  );
}

const styles = StyleSheet.create({
  pane: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  hidden: {
    position: 'absolute',
    opacity: 0,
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
