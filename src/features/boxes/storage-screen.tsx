import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Notice, useNotice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { getBoxWorkspace, setBoxWorkspace, useBoxWorkspace } from '@/data/box-workspace';
import { type LayoutDraft, useApplyDraft, useCreateDraft, useDeleteDraft } from '@/data/layout-drafts';
import { setPreferences } from '@/data/preferences';
import { useReferenceData } from '@/data/reference';
import {
  type Box,
  errorHint,
  findFirstFreeSlot,
  type OwnedPokemon,
  type Storage,
  useCreatePokemon,
  useDeletePokemon,
  useMovePokemon,
  useMovePokemonGroup,
  useOwnedPokemon,
  useRenameBox,
  useSetBoxOrder,
  useStorages,
  useUpdatePokemon,
} from '@/data/storage';
import {
  activeTab,
  type BoxTab,
  type Workspace,
  canOpenTab,
  canSplit,
  clampWorkspace,
  moveTabToGroup,
  openTab,
  splitRight,
  tabCount,
} from '@/domain/box-workspace';
import { moveBoxes } from '@/domain/box-order';
import {
  applyGroupPlacements,
  freeSlotPlacements,
  type GroupPlacement,
  occupiedInBox,
  planGroupMove,
} from '@/domain/group-move';
import { applyMove, findAt, firstFreeSlotInBox, type SlotRef } from '@/domain/layout';
import {
  isOneWayTransfer,
  type MoveBlock,
  moveBlock,
  moveBlockFromHint,
  type PlacementFacts,
  type StorageKind,
} from '@/domain/transfer';
import { AddPokemonSheet } from '@/features/boxes/add-pokemon-sheet';
import { BoxPane } from '@/features/boxes/box-pane';
import { useSlotBadges } from '@/features/boxes/use-slot-badges';
import { type StripAction, type StripTab } from '@/features/boxes/box-tab-strip';
import { boxName } from '@/features/boxes/box-name';
import { StorageNav } from '@/features/boxes/storage-nav';
import { parseOverviewZone } from '@/features/boxes/box-overview';
import { BOX_COLUMNS } from '@/features/boxes/box-board';
import {
  type BoxDragItem,
  type DragItem,
  DragProvider,
  type DropTarget,
  type PokemonGroup,
} from '@/features/boxes/drag-context';
import { DraftPicker } from '@/features/boxes/draft-picker';
import { PokemonSheet } from '@/features/boxes/pokemon-sheet';
import { describeChanges, SandboxBar } from '@/features/boxes/sandbox-bar';
import { TRASH_ZONE_ID, TrashZone } from '@/features/boxes/trash-zone';
import { useSandbox } from '@/features/boxes/use-sandbox';
import { AutoSortPicker } from '@/features/boxes/auto-sort-picker';
import { useAutoSort } from '@/features/boxes/use-auto-sort';
import { type SortStrategy } from '@/domain/auto-sort';
import { RenameBoxDialog } from '@/features/boxes/rename-box-dialog';
import { Button } from '@/components/button';
import { useUndoKeys } from '@/components/use-undo-keys';
import { clearHistory } from '@/data/undo-history';
import { useBoxHistory } from '@/data/use-box-history';
import { HistoryButtons } from '@/features/boxes/history-buttons';
import { colors, spacing, useLayout } from '@/theme';

type AddTarget = { kind: StorageKind; target: SlotRef };
type PendingMove = { pokemonId: string; target: SlotRef };
type GroupMove = { boxId: string; placements: GroupPlacement[] };
type ApplyStep = 'confirm' | 'conflict';

const FOCUS_MS = 2500;

export function StorageScreen({ kind }: { kind: StorageKind }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const savedWorkspace = useBoxWorkspace(kind);
  const reference = useReferenceData();
  const storages = useStorages();
  const owned = useOwnedPokemon();
  const movePokemon = useMovePokemon();
  const movePokemonGroup = useMovePokemonGroup();
  const createPokemon = useCreatePokemon();
  const updatePokemon = useUpdatePokemon();
  const deletePokemon = useDeletePokemon();
  const renameBox = useRenameBox();
  const setBoxOrder = useSetBoxOrder();
  const notice = useNotice();
  const history = useBoxHistory(kind);
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const [adding, setAdding] = useState<AddTarget | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [pendingGroup, setPendingGroup] = useState<GroupMove | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string[] | null>(null);
  const [renaming, setRenaming] = useState<Box | null>(null);
  const [picking, setPicking] = useState(false);
  const [applyStep, setApplyStep] = useState<ApplyStep | null>(null);
  const [discarding, setDiscarding] = useState<LayoutDraft | null>(null);
  const [sorting, setSorting] = useState(false);
  const sortPokemon = useAutoSort();
  const createDraft = useCreateDraft();
  const deleteDraft = useDeleteDraft();
  const applyDraft = useApplyDraft();

  useEffect(() => {
    if (!focus) return;
    const timer = setTimeout(() => router.setParams({ focus: undefined }), FOCUS_MS);
    return () => clearTimeout(timer);
  }, [focus]);

  const realPokemon = useMemo(() => owned.data ?? [], [owned.data]);
  const storageList = useMemo(() => storages.data ?? [], [storages.data]);
  const current = useMemo(() => storageList.find((storage) => storage.kind === kind), [kind, storageList]);
  const sandbox = useSandbox(kind, current, realPokemon);
  const pokemon = sandbox.view?.pokemon ?? realPokemon;
  const shown = sandbox.view?.storage ?? current;
  const drafting = sandbox.draft !== null;
  const { showOriginBadges, slotBadge } = useSlotBadges(pokemon, reference.data);
  const storageEmpty = useMemo(() => {
    if (!current) return false;
    const boxIds = new Set(current.boxes.map((box) => box.id));
    return !realPokemon.some((entry) => entry.boxId !== null && boxIds.has(entry.boxId));
  }, [current, realPokemon]);
  const { commit: commitDraft } = sandbox;
  const showSaveError = useCallback(() => notice.show(t('boxes.sandbox.saveError')), [notice, t]);
  const { undo: runUndo, redo: runRedo } = history;
  const undo = useCallback(() => {
    void runUndo().then((done) => {
      if (!done) notice.show(t('boxes.history.conflict'));
    });
  }, [notice, runUndo, t]);
  const redo = useCallback(() => {
    void runRedo().then((done) => {
      if (!done) notice.show(t('boxes.history.conflict'));
    });
  }, [notice, runRedo, t]);
  useUndoKeys(!drafting, undo, redo);
  const workspace = useMemo(
    () => clampWorkspace(savedWorkspace, current?.boxes.length ?? 0),
    [current, savedWorkspace],
  );
  const update = useCallback(
    (change: (workspace: Workspace) => Workspace) => setBoxWorkspace(kind, change),
    [kind],
  );
  const split = desktop && workspace.groups.length > 1;

  const boxKinds = useMemo(
    () =>
      new Map(storageList.flatMap((storage) => storage.boxes.map((box) => [box.id, storage.kind] as const))),
    [storageList],
  );

  const blockMessage = useCallback(
    (block: MoveBlock | null) => (block ? t(`boxes.blocks.${block}`) : t('boxes.moveError')),
    [t],
  );

  const facts = useCallback(
    (entry: OwnedPokemon): PlacementFacts => {
      const origin =
        entry.originGameId === null
          ? null
          : reference.data?.games.find((game) => game.id === entry.originGameId);
      return {
        formBankCompatible: reference.data?.forms.get(entry.formId)?.bankCompatible ?? false,
        originBankCompatible: entry.originGameId === null ? null : (origin?.bankCompatible ?? false),
        reachedHome: entry.reachedHome,
        currentKind: entry.boxId ? (boxKinds.get(entry.boxId) ?? null) : null,
      };
    },
    [boxKinds, reference.data],
  );

  const runMove = useCallback(
    (pokemonId: string, target: SlotRef) => {
      if (drafting) {
        commitDraft(applyMove(pokemon, pokemonId, target), undefined, showSaveError);
        return;
      }
      const targetStorage = storageList.find((candidate) =>
        candidate.boxes.some((box) => box.id === target.boxId),
      );
      const targetBox = targetStorage?.boxes.find((box) => box.id === target.boxId);
      movePokemon.mutate(
        { pokemonId, target },
        {
          onSuccess: () => {
            if (!targetStorage || !targetBox || targetStorage.kind === kind) return;
            notice.show(
              t('boxes.sentTo', {
                location: t('boxes.pokemon.location', {
                  storage: t(targetStorage.kind === 'home' ? 'boxes.home' : 'boxes.bank'),
                  box: boxName(targetBox, t),
                  slot: target.slot + 1,
                }),
              }),
            );
          },
          onError: (error) => notice.show(blockMessage(moveBlockFromHint(errorHint(error)))),
        },
      );
    },
    [blockMessage, commitDraft, drafting, kind, movePokemon, notice, pokemon, showSaveError, storageList, t],
  );

  const requestMove = useCallback(
    (pokemonId: string, target: SlotRef, targetKind: StorageKind) => {
      const moving = pokemon.find((entry) => entry.id === pokemonId);
      if (!moving) return;
      const occupant = findAt(pokemon, target);
      if (occupant?.id === pokemonId) return;
      const block = moveBlock(facts(moving), targetKind, occupant ? facts(occupant) : null);
      if (block) {
        notice.show(blockMessage(block));
        return;
      }
      if (isOneWayTransfer(facts(moving).currentKind, targetKind)) {
        setPendingMove({ pokemonId, target });
        return;
      }
      runMove(pokemonId, target);
    },
    [blockMessage, facts, notice, pokemon, runMove],
  );

  const runGroupMove = useCallback(
    (move: GroupMove) => {
      if (drafting) {
        commitDraft(applyGroupPlacements(pokemon, move.boxId, move.placements), undefined, showSaveError);
        return;
      }
      movePokemonGroup.mutate(move, {
        onError: (error) =>
          notice.show(
            errorHint(error) === 'slot_occupied' ? t('boxes.groupMove.failed') : t('boxes.moveError'),
          ),
      });
    },
    [commitDraft, drafting, movePokemonGroup, notice, pokemon, showSaveError, t],
  );

  const dropGroup = useCallback(
    (group: PokemonGroup, anchorId: string, storage: Storage, boxId: string, target: number | null) => {
      if (storage.id !== group.storageId) {
        notice.show(t('boxes.groupMove.otherStorage'));
        return;
      }
      const occupied = occupiedInBox(pokemon, boxId);
      if (target === null) {
        if (boxId === group.boxId) return;
        const placements = freeSlotPlacements(group.members, storage.slotsPerBox, occupied);
        if (placements) runGroupMove({ boxId, placements });
        else notice.show(t('boxes.groupMove.noRoom'));
        return;
      }
      const plan = planGroupMove({
        members: group.members,
        anchorId,
        target,
        columns: BOX_COLUMNS,
        rows: storage.slotsPerBox / BOX_COLUMNS,
        occupied,
      });
      if (plan.kind === 'noRoom') {
        notice.show(t('boxes.groupMove.noRoom'));
        return;
      }
      if (plan.kind === 'freeSlots') {
        setPendingGroup({ boxId, placements: plan.placements });
        return;
      }
      const unchanged =
        boxId === group.boxId &&
        plan.placements.every((placement, index) => placement.slot === group.members[index].slot);
      if (!unchanged) runGroupMove({ boxId, placements: plan.placements });
    },
    [notice, pokemon, runGroupMove, t],
  );

  const dropBoxes = useCallback(
    (item: BoxDragItem, storage: Storage, target: number) => {
      if (storage.id !== item.storageId) {
        notice.show(t('boxes.boxMove.otherStorage'));
        return;
      }
      const order = storage.boxes.map((box) => box.id);
      const next = moveBoxes(order, item.boxIds, item.anchorId, target, item.mode);
      if (!next) {
        if (item.mode === 'swap' && order.indexOf(item.anchorId) !== target)
          notice.show(t('boxes.boxMove.noRoom'));
        return;
      }
      if (drafting) {
        commitDraft(pokemon, next, showSaveError);
        return;
      }
      setBoxOrder.mutate(
        { storageId: storage.id, boxIds: next },
        { onError: () => notice.show(t('boxes.moveError')) },
      );
    },
    [commitDraft, drafting, notice, pokemon, setBoxOrder, showSaveError, t],
  );

  const handleDrop = useCallback(
    (item: DragItem, drop: DropTarget) => {
      if (drop.zoneId === TRASH_ZONE_ID) {
        if (item.type === 'pokemon')
          setPendingDelete(item.group ? item.group.members.map((member) => member.id) : [item.pokemonId]);
        return;
      }
      const overview = parseOverviewZone(drop.zoneId);
      const group =
        getBoxWorkspace(kind).groups[Number((overview?.zoneId ?? drop.zoneId).replace('pane-', ''))];
      const storage = shown;
      if (!group || !storage) return;
      const tab = activeTab(group);

      if (item.type === 'boxes') {
        if (overview) dropBoxes(item, storage, overview.page * storage.slotsPerBox + drop.slot);
        return;
      }

      if (item.group) {
        const box = storage.boxes[overview ? overview.page * storage.slotsPerBox + drop.slot : tab.boxIndex];
        if (box) dropGroup(item.group, item.pokemonId, storage, box.id, overview ? null : drop.slot);
        return;
      }

      if (!overview) {
        const box = storage.boxes[tab.boxIndex];
        if (box) requestMove(item.pokemonId, { boxId: box.id, slot: drop.slot }, kind);
        return;
      }

      const box = storage.boxes[overview.page * storage.slotsPerBox + drop.slot];
      if (!box || pokemon.some((entry) => entry.id === item.pokemonId && entry.boxId === box.id)) return;
      const slot = firstFreeSlotInBox(pokemon, box.id, storage.slotsPerBox, item.pokemonId);
      if (slot === null) {
        notice.show(t('boxes.boxFull'));
        return;
      }
      requestMove(item.pokemonId, { boxId: box.id, slot }, kind);
    },
    [dropBoxes, dropGroup, kind, notice, pokemon, requestMove, shown, t],
  );

  if (reference.error || storages.error || owned.error) {
    return (
      <Screen title={t('tabs.storage')}>
        <LoadError />
      </Screen>
    );
  }
  if (!reference.data || !storages.data || !owned.data || !current || !shown) {
    return (
      <Screen title={t('tabs.storage')}>
        <LoadingState />
      </Screen>
    );
  }

  const referenceData = reference.data;
  const selected = realPokemon.find((entry) => entry.id === selectedId) ?? null;
  const storageTitle = (target: StorageKind) => t(target === 'home' ? 'boxes.home' : 'boxes.bank');

  function locationOf(entry: OwnedPokemon): string {
    const storage = storageList.find((candidate) => candidate.boxes.some((box) => box.id === entry.boxId));
    const box = storage?.boxes.find((candidate) => candidate.id === entry.boxId);
    if (!storage || !box || entry.slot === null) return t('boxes.pokemon.unboxed');
    return t('boxes.pokemon.location', {
      storage: storageTitle(storage.kind),
      box: boxName(box, t),
      slot: entry.slot + 1,
    });
  }

  function slotLabel(entry: OwnedPokemon | null, slot: number): string {
    if (!entry) return t('boxes.emptySlot', { number: slot + 1 });
    const form = referenceData.forms.get(entry.formId);
    const name = entry.nickname ?? (form ? referenceData.species.get(form.speciesId)?.name : undefined) ?? '';
    return entry.isShiny ? t('boxes.shinyName', { name }) : name;
  }

  function onSlotPress(storage: Storage, box: Box, slot: number, entry: OwnedPokemon | null) {
    if (entry) setSelectedId(entry.id);
    else if (drafting) notice.show(t('boxes.sandbox.addDisabled'));
    else setAdding({ kind: storage.kind, target: { boxId: box.id, slot } });
  }

  async function sendToHome(entry: OwnedPokemon) {
    try {
      const target = await findFirstFreeSlot('home');
      if (!target) {
        notice.show(t('boxes.homeFull'));
        return;
      }
      setSelectedId(null);
      requestMove(entry.id, target, 'home');
    } catch {
      notice.show(t('boxes.moveError'));
    }
  }

  const storage = shown;
  const realStorage = current;

  function createNewDraft() {
    createDraft.mutate(
      {
        storageId: realStorage.id,
        name: t('boxes.sandbox.defaultName', { number: sandbox.drafts.length + 1 }),
      },
      {
        onSuccess: (created) => {
          sandbox.activate(created.id);
          setPicking(false);
        },
        onError: showSaveError,
      },
    );
  }

  function startSandbox() {
    if (sandbox.drafts.length > 0) setPicking(true);
    else createNewDraft();
  }

  function runApply(force: boolean) {
    const draft = sandbox.draft;
    if (!draft || applyDraft.isPending) return;
    applyDraft.mutate(
      { id: draft.id, force },
      {
        onSuccess: (result) => {
          if (result === 'conflict') {
            setApplyStep('conflict');
            return;
          }
          setApplyStep(null);
          sandbox.activate(null);
          clearHistory(kind);
          notice.show(t('boxes.sandbox.applied'));
        },
        onError: () => {
          setApplyStep(null);
          notice.show(t('boxes.sandbox.applyError'));
        },
      },
    );
  }

  function runAutoSort(strategy: SortStrategy) {
    setSorting(false);
    const next = sortPokemon(strategy, storage, pokemon);
    if (next) commitDraft(next, undefined, showSaveError);
    else notice.show(t('boxes.sandbox.sort.noRoom'));
  }

  function discard(draft: LayoutDraft) {
    deleteDraft.mutate(draft.id, { onError: showSaveError });
    if (sandbox.draft?.id === draft.id) sandbox.activate(null);
    setDiscarding(null);
  }

  function tabLabel(tab: BoxTab): string {
    if (tab.mode === 'overview') return t('boxes.tabs.overview');
    const box = storage.boxes[tab.boxIndex];
    return box ? boxName(box, t) : t('boxes.tabs.overview');
  }

  function stripTabsFor(groupIndex: number): StripTab[] {
    const groups = desktop ? [groupIndex] : workspace.groups.map((_group, index) => index);
    return groups.flatMap((index) => {
      const group = workspace.groups[index];
      return group.tabs.map((tab) => ({
        groupIndex: index,
        tab,
        label: tabLabel(tab),
        active: tab.id === group.activeTabId && (desktop || index === workspace.activeGroup),
      }));
    });
  }

  function actionsFor(groupIndex: number, tab: BoxTab): StripAction[] {
    const actions: StripAction[] = [
      {
        glyph: '#',
        label: t(showOriginBadges ? 'boxes.originBadges.hide' : 'boxes.originBadges.show'),
        active: showOriginBadges,
        onPress: () => setPreferences({ showOriginBadges: !showOriginBadges }),
        testID: `box-origin-badges-${groupIndex}`,
      },
      {
        glyph: '+',
        label: t('boxes.tabs.new'),
        disabled: !canOpenTab(workspace),
        onPress: () =>
          update((workspace) => openTab(workspace, groupIndex, { mode: 'overview', boxIndex: tab.boxIndex })),
        testID: `box-tab-new-${groupIndex}`,
      },
    ];
    if (!desktop) return actions;
    if (workspace.groups.length === 1) {
      actions.push({
        glyph: '◫',
        label: t('boxes.tabs.split'),
        disabled: !canSplit(workspace),
        onPress: () => update((workspace) => splitRight(workspace, groupIndex)),
        testID: 'box-split',
      });
    } else {
      actions.push({
        glyph: groupIndex === 0 ? '→' : '←',
        label: t('boxes.tabs.moveToOther'),
        onPress: () => update((workspace) => moveTabToGroup(workspace, groupIndex, tab.id, 1 - groupIndex)),
        testID: `box-move-${groupIndex}`,
      });
    }
    return actions;
  }

  const visibleGroups = desktop
    ? workspace.groups.map((_group, index) => index)
    : [Math.min(workspace.activeGroup, workspace.groups.length - 1)];

  const panes = visibleGroups.map((groupIndex) => {
    const tab = activeTab(workspace.groups[groupIndex]);
    return (
      <BoxPane
        key={desktop ? groupIndex : 'single'}
        groupIndex={groupIndex}
        tab={tab}
        stripTabs={stripTabsFor(groupIndex)}
        actions={actionsFor(groupIndex, tab)}
        canCloseTabs={tabCount(workspace) > 1}
        focused={split && workspace.activeGroup === groupIndex}
        keyboard={workspace.activeGroup === groupIndex}
        fillHeight
        storage={storage}
        sandbox={drafting}
        changedSlots={sandbox.diff?.changedSlots ?? null}
        focusedId={focus ?? null}
        pokemon={pokemon}
        update={update}
        slotLabel={slotLabel}
        slotBadge={slotBadge}
        onSlotPress={onSlotPress}
        onRename={setRenaming}
      />
    );
  });

  return (
    <Screen
      title={desktop ? storageTitle(kind) : t('tabs.storage')}
      documentTitle={storageTitle(kind)}
      actions={
        drafting ? null : (
          <View style={styles.headerActions}>
            <HistoryButtons canUndo={history.canUndo} canRedo={history.canRedo} onUndo={undo} onRedo={redo} />
            <Button
              label={t('boxes.sandbox.start')}
              variant="secondary"
              onPress={startSandbox}
              disabled={createDraft.isPending}
              testID="sandbox-start"
            />
          </View>
        )
      }>
      {desktop ? null : <StorageNav kind={kind} />}
      {sandbox.draft ? (
        <SandboxBar
          name={sandbox.draft.name}
          diff={sandbox.diff}
          busy={applyDraft.isPending}
          onApply={() => setApplyStep('confirm')}
          onSort={() => setSorting(true)}
          onExit={() => sandbox.activate(null)}
          onDiscard={() => setDiscarding(sandbox.draft)}
        />
      ) : null}
      {storageEmpty && !drafting ? (
        <Text style={styles.hint} testID="storage-empty-hint">
          {t(desktop ? 'boxes.emptyHint.pointer' : 'boxes.emptyHint.touch')}
        </Text>
      ) : null}
      <DragProvider onDrop={handleDrop}>
        <View style={[styles.panes, styles.panesFill, split && styles.panesSplit]}>{panes}</View>
        {drafting ? null : <TrashZone desktop={desktop} />}
      </DragProvider>
      <AddPokemonSheet
        visible={adding !== null}
        storageKind={adding?.kind ?? 'home'}
        reference={referenceData}
        submitting={createPokemon.isPending}
        onAdd={(formId, isShiny) => {
          if (!adding) return;
          createPokemon.mutate(
            { formId, isShiny, target: adding.target },
            {
              onSuccess: (created) => setSelectedId(created.id),
              onError: (error) => notice.show(blockMessage(moveBlockFromHint(errorHint(error)))),
            },
          );
          setAdding(null);
        }}
        onClose={() => setAdding(null)}
      />
      <PokemonSheet
        pokemon={selected}
        location={selected ? locationOf(selected) : ''}
        reference={referenceData}
        canSendToHome={!drafting && selected !== null && facts(selected).currentKind === 'bank'}
        onSave={(details) => {
          if (!selected) return;
          updatePokemon.mutate(
            { id: selected.id, ...details },
            { onError: (error) => notice.show(blockMessage(moveBlockFromHint(errorHint(error)))) },
          );
          setSelectedId(null);
        }}
        onSendToHome={() => {
          if (selected) void sendToHome(selected);
        }}
        onDelete={() => {
          if (!selected) return;
          deletePokemon.mutate(selected.id, { onError: () => notice.show(t('boxes.moveError')) });
          setSelectedId(null);
        }}
        onClose={() => setSelectedId(null)}
      />
      <ConfirmDialog
        visible={pendingMove !== null}
        title={t('boxes.oneWay.title')}
        message={t('boxes.oneWay.message')}
        confirmLabel={t('boxes.oneWay.confirm')}
        onConfirm={() => {
          if (pendingMove) runMove(pendingMove.pokemonId, pendingMove.target);
          setPendingMove(null);
        }}
        onCancel={() => setPendingMove(null)}
      />
      <ConfirmDialog
        visible={pendingDelete !== null}
        title={t('boxes.trashConfirm.title', { count: pendingDelete?.length ?? 0 })}
        message={t('boxes.trashConfirm.message', { count: pendingDelete?.length ?? 0 })}
        confirmLabel={t('boxes.trashConfirm.confirm')}
        onConfirm={() => {
          if (pendingDelete)
            deletePokemon.mutate(pendingDelete, { onError: () => notice.show(t('boxes.moveError')) });
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
      <ConfirmDialog
        visible={pendingGroup !== null}
        title={t('boxes.groupMove.freeSlotsTitle')}
        message={t('boxes.groupMove.freeSlotsMessage', { count: pendingGroup?.placements.length ?? 0 })}
        confirmLabel={t('boxes.groupMove.confirm')}
        onConfirm={() => {
          if (pendingGroup) runGroupMove(pendingGroup);
          setPendingGroup(null);
        }}
        onCancel={() => setPendingGroup(null)}
      />
      <ConfirmDialog
        visible={applyStep !== null}
        title={t(applyStep === 'conflict' ? 'boxes.sandbox.conflictTitle' : 'boxes.sandbox.applyTitle')}
        message={
          applyStep === 'conflict'
            ? t('boxes.sandbox.conflictMessage')
            : t('boxes.sandbox.applyMessage', {
                changes: sandbox.diff ? describeChanges(sandbox.diff, t) : '',
              })
        }
        confirmLabel={t(applyStep === 'conflict' ? 'boxes.sandbox.conflictConfirm' : 'boxes.sandbox.apply')}
        onConfirm={() => runApply(applyStep === 'conflict')}
        onCancel={() => setApplyStep(null)}
      />
      <ConfirmDialog
        visible={discarding !== null}
        title={t('boxes.sandbox.discardTitle')}
        message={t('boxes.sandbox.discardMessage', { name: discarding?.name ?? '' })}
        confirmLabel={t('boxes.sandbox.discard')}
        onConfirm={() => {
          if (discarding) discard(discarding);
        }}
        onCancel={() => setDiscarding(null)}
      />
      <DraftPicker
        visible={picking}
        drafts={sandbox.drafts}
        creating={createDraft.isPending}
        onOpen={(draft) => {
          sandbox.activate(draft.id);
          setPicking(false);
        }}
        onCreate={createNewDraft}
        onDelete={(draft) => {
          setPicking(false);
          setDiscarding(draft);
        }}
        onClose={() => setPicking(false)}
      />
      <AutoSortPicker visible={sorting} onPick={runAutoSort} onClose={() => setSorting(false)} />
      <RenameBoxDialog
        box={renaming}
        onRename={(box, name) => renameBox.mutate({ boxId: box.id, name })}
        onClose={() => setRenaming(null)}
      />
      <Notice message={notice.message} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  panes: {
    gap: spacing.md,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 14,
    marginBottom: spacing.sm,
  },
  panesFill: {
    flex: 1,
  },
  panesSplit: {
    flexDirection: 'row',
  },
});
