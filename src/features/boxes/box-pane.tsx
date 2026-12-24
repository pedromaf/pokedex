import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { SegmentedControl } from '@/components/segmented-control';
import { type Box, type OwnedPokemon, type Storage } from '@/data/storage';
import { activateTab, type BoxTab, closeTab, updateTab, type Workspace } from '@/domain/box-workspace';
import { type StorageKind } from '@/domain/transfer';
import { colors, radius, spacing } from '@/theme';

import { BOX_COLUMNS, BOX_HEADER_HEIGHT, BoxBoard } from './box-board';
import { BoxOverview } from './box-overview';
import { BoxTabStrip, type StripAction, type StripTab } from './box-tab-strip';

export const PANE_PADDING = spacing.md;

type BoxPaneProps = {
  groupIndex: number;
  tab: BoxTab;
  stripTabs: StripTab[];
  actions: StripAction[];
  canCloseTabs: boolean;
  focused: boolean;
  width: number;
  slotSize: number;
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
  width,
  slotSize,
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
  const bodyHeight = BOX_HEADER_HEIGHT + spacing.sm + slotSize * rows;
  const testPrefix = testPrefixFor(tab.kind, groupIndex);

  const change = useCallback(
    (patch: Partial<BoxTab>) => update((workspace) => updateTab(workspace, groupIndex, tab.id, patch)),
    [groupIndex, tab.id, update],
  );

  const changeBoxIndex = useCallback(
    (next: (index: number) => number) =>
      update((workspace) => {
        const current = workspace.groups[groupIndex]?.tabs.find((candidate) => candidate.id === tab.id);
        return current ? updateTab(workspace, groupIndex, tab.id, { boxIndex: next(current.boxIndex) }) : workspace;
      }),
    [groupIndex, tab.id, update],
  );

  function changeKind(kind: StorageKind) {
    const count = storages.find((candidate) => candidate.kind === kind)?.boxes.length ?? 1;
    change({ kind, boxIndex: Math.min(tab.boxIndex, count - 1) });
  }

  return (
    <View style={[styles.pane, { width }, focused && styles.paneFocused]} testID={`box-pane-${groupIndex}`}>
      <BoxTabStrip
        tabs={stripTabs}
        actions={actions}
        canClose={canCloseTabs}
        onActivate={(group, tabId) => update((workspace) => activateTab(workspace, group, tabId))}
        onClose={(group, tabId) => update((workspace) => closeTab(workspace, group, tabId))}
      />
      <View style={styles.body}>
        <SegmentedControl
          options={[
            { value: 'home', label: t('boxes.home') },
            { value: 'bank', label: t('boxes.bank') },
          ]}
          value={tab.kind}
          onChange={changeKind}
        />
        {storage ? (
          tab.mode === 'overview' ? (
            <View style={[styles.boardFrame, { height: bodyHeight }]}>
              <BoxOverview
                key={tab.id}
                storage={storage}
                pokemon={pokemon}
                currentIndex={tab.boxIndex}
                slotSize={slotSize}
                testPrefix={testPrefix}
                onOpenBox={(index) => change({ mode: 'box', boxIndex: index })}
                onBack={() => change({ mode: 'box' })}
              />
            </View>
          ) : (
            <View style={[styles.boardFrame, { height: bodyHeight }]}>
              <BoxBoard
                storage={storage}
                pokemon={pokemon}
                boxIndex={tab.boxIndex}
                onBoxIndexChange={changeBoxIndex}
                slotSize={slotSize}
                zoneId={zoneIdFor(groupIndex)}
                testPrefix={testPrefix}
                slotLabel={slotLabel}
                onSlotPress={(box, slot, entry) => onSlotPress(storage, box, slot, entry)}
                onOpenOverview={() => change({ mode: 'overview' })}
                onRename={onRename}
              />
            </View>
          )
        ) : null}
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
  paneFocused: {
    borderColor: colors.textMuted,
  },
  body: {
    padding: PANE_PADDING,
    gap: spacing.md,
  },
  boardFrame: {
    alignItems: 'center',
  },
});
