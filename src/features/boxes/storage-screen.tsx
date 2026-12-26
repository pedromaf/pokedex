import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Notice, useNotice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { setBoxFilter, setShowResults, useBoxFilter } from '@/data/box-filter';
import { getBoxWorkspace, setBoxWorkspace, useBoxWorkspace } from '@/data/box-workspace';
import { type LayoutDraft, useApplyDraft, useCreateDraft, useDeleteDraft } from '@/data/layout-drafts';
import { setPreferences } from '@/data/preferences';
import { useReferenceData } from '@/data/reference';
import {
  type Box,
  errorHint,
  findFirstFreeSlot,
  type OwnedPokemon,
  pokemonInStorage,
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
  type BoxScope,
  type BoxTab,
  type Workspace,
  canOpenTab,
  canSplit,
  clampWorkspace,
  activateTab,
  closeStorageTabs,
  connectedStorageId,
  connectSave,
  disconnectSave,
  moveTabToGroup,
  openTab,
  revealBox,
  scopeStorageId,
  splitRight,
  tabCount,
} from '@/domain/box-workspace';
import { moveBoxes } from '@/domain/box-order';
import { isFilterActive, searchStorage } from '@/domain/box-search';
import {
  applyGroupPlacements,
  freeSlotPlacements,
  type GroupPlacement,
  occupiedInBox,
  planGroupMove,
} from '@/domain/group-move';
import { applyMove, findAt, firstFreeSlotInBox, type SlotRef } from '@/domain/layout';
import { originDexOptions } from '@/domain/origin';
import {
  type Connection,
  gameEntryBlock,
  isOneWayTransfer,
  type MoveBlock,
  moveBlock,
  moveBlockFromHint,
  type PlacementFacts,
} from '@/domain/transfer';
import { type Form, formInGame } from '@/data/reference';
import { SavePicker } from '@/features/boxes/save-picker';
import { SideSwitch } from '@/features/boxes/side-switch';
import { BoxFilterSheet } from '@/features/boxes/box-filter-sheet';
import { BoxSearchBar } from '@/features/boxes/box-search-bar';
import { BoxSearchResults } from '@/features/boxes/box-search-results';
import { AddPokemonSheet } from '@/features/boxes/add-pokemon-sheet';
import { BoxPane } from '@/features/boxes/box-pane';
import { useSlotBadges } from '@/features/boxes/use-slot-badges';
import { type StripAction, type StripTab } from '@/features/boxes/box-tab-strip';
import { boxName } from '@/features/boxes/box-name';
import { StorageNav, storageHref } from '@/features/boxes/storage-nav';
import { parseOverviewZone } from '@/features/boxes/box-overview';
import { boxColumns } from '@/features/boxes/box-board';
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
import { clearHistory, getFocusedScope, setFocusedScope } from '@/data/undo-history';
import { useBoxHistory } from '@/data/use-box-history';
import { HistoryButtons } from '@/features/boxes/history-buttons';
import { colors, spacing, useLayout } from '@/theme';

type AddTarget = { storage: Storage; target: SlotRef };
type PendingMove = { pokemonId: string; target: SlotRef; from: Storage; to: Storage };
type GroupMove = { boxId: string; placements: GroupPlacement[] };
type ApplyStep = 'confirm' | 'conflict';

const FOCUS_MS = 2500;

export function StorageScreen({ scope }: { scope: BoxScope }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const ownStorageId = scopeStorageId(scope);
  const kind: Connection | null = ownStorageId === null ? (scope as Connection) : null;
  const savedWorkspace = useBoxWorkspace(scope);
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
  const history = useBoxHistory(scope);
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const [adding, setAdding] = useState<AddTarget | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [pendingGroup, setPendingGroup] = useState<GroupMove | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string[] | null>(null);
  const [renaming, setRenaming] = useState<Box | null>(null);
  const [picking, setPicking] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const filterState = useBoxFilter(scope);
  const searching = isFilterActive(filterState.filter);
  const [applyStep, setApplyStep] = useState<ApplyStep | null>(null);
  const [discarding, setDiscarding] = useState<LayoutDraft | null>(null);
  const [sorting, setSorting] = useState(false);
  const sortPokemon = useAutoSort();
  const createDraft = useCreateDraft();
  const deleteDraft = useDeleteDraft();
  const applyDraft = useApplyDraft();

  useFocusEffect(
    useCallback(() => {
      setFocusedScope(scope);
      return () => {
        if (getFocusedScope() === scope) setFocusedScope(null);
      };
    }, [scope]),
  );

  useEffect(() => {
    if (!focus) return;
    const timer = setTimeout(() => router.setParams({ focus: undefined }), FOCUS_MS);
    return () => clearTimeout(timer);
  }, [focus]);

  const realPokemon = useMemo(() => owned.data ?? [], [owned.data]);
  const storageList = useMemo(() => storages.data ?? [], [storages.data]);
  const current = useMemo(
    () =>
      storageList.find((storage) =>
        ownStorageId === null ? storage.kind === kind : storage.id === ownStorageId,
      ),
    [kind, ownStorageId, storageList],
  );
  const sandbox = useSandbox(scope, current, realPokemon);
  const pokemon = sandbox.view?.pokemon ?? realPokemon;
  const shown = sandbox.view?.storage ?? current;
  const drafting = sandbox.draft !== null;
  const search = useMemo(() => {
    if (!searching || !shown || !reference.data) return null;
    const { forms, species } = reference.data;
    return searchStorage(shown.boxes, pokemon, filterState.filter, {
      speciesOf: (formId) => forms.get(formId)?.speciesId,
      nameOf: (formId) => {
        const form = forms.get(formId);
        if (!form) return '';
        return [species.get(form.speciesId)?.name, form.formName].filter(Boolean).join(' ');
      },
    });
  }, [filterState.filter, pokemon, reference.data, searching, shown]);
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
  const storageById = useMemo(
    () => new Map(storageList.map((storage) => [storage.id, storage] as const)),
    [storageList],
  );
  const storageOfBox = useMemo(
    () => new Map(storageList.flatMap((storage) => storage.boxes.map((box) => [box.id, storage] as const))),
    [storageList],
  );
  const saveStorages = useMemo(
    () =>
      kind === null
        ? []
        : storageList.filter((storage) => storage.kind === 'save' && storage.connection === kind),
    [kind, storageList],
  );
  const workspace = useMemo(
    () =>
      clampWorkspace(savedWorkspace, (storageId) =>
        storageId === undefined
          ? (current?.boxes.length ?? 0)
          : (storageById.get(storageId)?.boxes.length ?? null),
      ),
    [current, savedWorkspace, storageById],
  );
  const update = useCallback(
    (change: (workspace: Workspace) => Workspace) => setBoxWorkspace(scope, change),
    [scope],
  );
  const connectedId = connectedStorageId(workspace);
  const shownGroups = connectedId !== undefined && drafting ? 1 : workspace.groups.length;
  const split = desktop && shownGroups > 1;

  const loaded = storages.data !== undefined;
  useEffect(() => {
    if (!loaded) return;
    const keep = (storageId: string | undefined) => storageId === undefined || storageById.has(storageId);
    const stale = savedWorkspace.groups.some((group) => group.tabs.some((tab) => !keep(tab.storageId)));
    if (stale) update((workspace) => closeStorageTabs(workspace, keep));
  }, [loaded, savedWorkspace, storageById, update]);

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
        current: entry.boxId ? (storageOfBox.get(entry.boxId) ?? null) : null,
      };
    },
    [reference.data, storageOfBox],
  );

  const gameOf = useCallback(
    (storage: Storage) =>
      storage.save ? reference.data?.games.find((game) => game.id === storage.save?.gameId) : undefined,
    [reference.data],
  );

  const saveGroupOf = useCallback(
    (entry: OwnedPokemon) => {
      const storage = entry.boxId ? storageOfBox.get(entry.boxId) : undefined;
      return (storage && gameOf(storage)?.versionGroupId) ?? null;
    },
    [gameOf, storageOfBox],
  );
  const { showOriginBadges, slotBadge } = useSlotBadges(pokemon, reference.data, saveGroupOf);

  const entryBlock = useCallback(
    (entry: OwnedPokemon, target: Storage): MoveBlock | null => {
      const game = gameOf(target);
      const from = entry.boxId ? storageOfBox.get(entry.boxId) : undefined;
      if (!game || !reference.data || from?.id === target.id) return null;
      const origin = reference.data.games.find((candidate) => candidate.id === entry.originGameId);
      return gameEntryBlock(game.versionGroupSlug, {
        formInGame: formInGame(reference.data, entry.formId, game.versionGroupId),
        originGroup: origin?.versionGroupSlug ?? null,
        fromStorage: from !== undefined,
      });
    },
    [gameOf, reference.data, storageOfBox],
  );

  const storageLabel = useCallback(
    (storage: Storage) =>
      storage.save ? storage.save.name : t(storage.kind === 'bank' ? 'boxes.bank' : 'boxes.home'),
    [t],
  );

  const runMove = useCallback(
    (pokemonId: string, target: SlotRef) => {
      if (drafting) {
        commitDraft(applyMove(pokemon, pokemonId, target), undefined, showSaveError);
        return;
      }
      const targetStorage = storageOfBox.get(target.boxId);
      const targetBox = targetStorage?.boxes.find((box) => box.id === target.boxId);
      const from = pokemon.find((entry) => entry.id === pokemonId)?.boxId;
      movePokemon.mutate(
        { pokemonId, target },
        {
          onSuccess: () => {
            if (!targetStorage || !targetBox || (from && storageOfBox.get(from)?.id === targetStorage.id))
              return;
            notice.show(
              t('boxes.sentTo', {
                location: t('boxes.pokemon.location', {
                  storage: storageLabel(targetStorage),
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
    [
      blockMessage,
      commitDraft,
      drafting,
      movePokemon,
      notice,
      pokemon,
      showSaveError,
      storageLabel,
      storageOfBox,
      t,
    ],
  );

  const requestMove = useCallback(
    (pokemonId: string, target: SlotRef, targetStorage: Storage) => {
      const moving = pokemon.find((entry) => entry.id === pokemonId);
      if (!moving) return;
      const occupant = findAt(pokemon, target);
      if (occupant?.id === pokemonId) return;
      const from = moving.boxId ? storageOfBox.get(moving.boxId) : undefined;
      const block =
        moveBlock(facts(moving), targetStorage, occupant ? facts(occupant) : null) ??
        entryBlock(moving, targetStorage) ??
        (occupant && from ? entryBlock(occupant, from) : null);
      if (block) {
        notice.show(blockMessage(block));
        return;
      }
      if (from && isOneWayTransfer(from, targetStorage)) {
        setPendingMove({ pokemonId, target, from, to: targetStorage });
        return;
      }
      runMove(pokemonId, target);
    },
    [blockMessage, entryBlock, facts, notice, pokemon, runMove, storageOfBox],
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
        columns: boxColumns(storage.slotsPerBox),
        rows: Math.ceil(storage.slotsPerBox / boxColumns(storage.slotsPerBox)),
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
        getBoxWorkspace(scope).groups[Number((overview?.zoneId ?? drop.zoneId).replace('pane-', ''))];
      if (!group) return;
      const tab = activeTab(group);
      const storage = tab.storageId ? storageById.get(tab.storageId) : shown;
      if (!storage) return;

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
        if (box) requestMove(item.pokemonId, { boxId: box.id, slot: drop.slot }, storage);
        return;
      }

      const box = storage.boxes[overview.page * storage.slotsPerBox + drop.slot];
      if (!box || pokemon.some((entry) => entry.id === item.pokemonId && entry.boxId === box.id)) return;
      const slot = firstFreeSlotInBox(pokemon, box.id, storage.slotsPerBox, item.pokemonId);
      if (slot === null) {
        notice.show(t('boxes.boxFull'));
        return;
      }
      requestMove(item.pokemonId, { boxId: box.id, slot }, storage);
    },
    [dropBoxes, dropGroup, notice, pokemon, requestMove, scope, shown, storageById, t],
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
  const selectedStorage = selected?.boxId ? storageOfBox.get(selected.boxId) : undefined;
  const storageTitle = current.save?.name ?? t(kind === 'bank' ? 'boxes.bank' : 'boxes.home');
  const connection = current.connection ?? kind ?? 'home';
  const homeStorage = storageList.find((candidate) => candidate.kind === 'home');
  const addingGame = adding ? gameOf(adding.storage) : undefined;

  function allowForm(form: Form): boolean {
    if (addingGame) return formInGame(referenceData, form.id, addingGame.versionGroupId);
    return adding?.storage.kind !== 'bank' || form.bankCompatible;
  }

  function occupancy(storage: Storage): number {
    return pokemonInStorage(storage, realPokemon).length;
  }

  function paneStorage(tab: BoxTab): Storage {
    return (tab.storageId ? storageById.get(tab.storageId) : undefined) ?? storage;
  }

  function locationOf(entry: OwnedPokemon): string {
    const storage = entry.boxId ? storageOfBox.get(entry.boxId) : undefined;
    const box = storage?.boxes.find((candidate) => candidate.id === entry.boxId);
    if (!storage || !box || entry.slot === null) return t('boxes.pokemon.unboxed');
    return t('boxes.pokemon.location', {
      storage: storageLabel(storage),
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
    else setAdding({ storage, target: { boxId: box.id, slot } });
  }

  async function sendToHome(entry: OwnedPokemon) {
    try {
      const target = await findFirstFreeSlot('home');
      if (!target || !homeStorage) {
        notice.show(t('boxes.homeFull'));
        return;
      }
      setSelectedId(null);
      requestMove(entry.id, target, homeStorage);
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
          clearHistory(scope);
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
    const tabStorage = paneStorage(tab);
    const box = tab.mode === 'overview' ? undefined : tabStorage.boxes[tab.boxIndex];
    const label = box ? boxName(box, t) : t('boxes.tabs.overview');
    return tabStorage.save && tabStorage.id !== realStorage.id
      ? t('boxes.tabs.saveBox', { save: tabStorage.save.name, box: label })
      : label;
  }

  function stripTabsFor(groupIndex: number): StripTab[] {
    const groups =
      desktop || connectedId !== undefined ? [groupIndex] : workspace.groups.map((_group, index) => index);
    return groups.flatMap((index) => {
      const group = workspace.groups[index];
      return group.tabs.map((tab) => ({
        groupIndex: index,
        tab,
        label: tabLabel(tab),
        active: tab.id === group.activeTabId && (groups.length === 1 || index === workspace.activeGroup),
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
          update((workspace) =>
            openTab(workspace, groupIndex, {
              mode: 'overview',
              boxIndex: tab.boxIndex,
              storageId: tab.storageId,
            }),
          ),
        testID: `box-tab-new-${groupIndex}`,
      },
    ];
    if (connectedId !== undefined) {
      if (groupIndex === 1)
        actions.push({
          glyph: '✕',
          label: t('boxes.connect.disconnect'),
          onPress: () => update(disconnectSave),
          testID: 'disconnect-save',
        });
      return actions;
    }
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
    ? Array.from({ length: shownGroups }, (_value, index) => index)
    : [Math.min(workspace.activeGroup, shownGroups - 1)];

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
        storage={paneStorage(tab)}
        sandbox={drafting}
        changedSlots={sandbox.diff?.changedSlots ?? null}
        focusedId={focus ?? null}
        matches={search && paneStorage(tab).id === storage.id ? search.matches : null}
        pokemon={pokemon}
        update={update}
        slotLabel={slotLabel}
        slotBadge={slotBadge}
        onSlotPress={onSlotPress}
        onRename={setRenaming}
      />
    );
  });

  const toolbar = drafting ? null : (
    <View style={[styles.headerActions, !desktop && styles.toolbarCompact]}>
      <HistoryButtons canUndo={history.canUndo} canRedo={history.canRedo} onUndo={undo} onRedo={redo} />
      <View style={styles.toolbarButtons}>
        {current.save ? (
          <Button
            label={t(connection === 'bank' ? 'boxes.connect.toBank' : 'boxes.connect.toHome')}
            variant="secondary"
            onPress={() => {
              setBoxWorkspace(connection, (workspace) => connectSave(workspace, realStorage.id));
              router.navigate(storageHref(connection));
            }}
            testID="connect-to-storage"
          />
        ) : (
          <Button
            label={t('boxes.connect.button')}
            variant="secondary"
            onPress={() => setConnecting(true)}
            testID="connect-save"
          />
        )}
        <Button
          label={t(desktop ? 'boxes.sandbox.start' : 'boxes.sandbox.startShort')}
          variant="secondary"
          onPress={startSandbox}
          disabled={createDraft.isPending}
          testID="sandbox-start"
        />
      </View>
    </View>
  );

  return (
    <Screen
      title={desktop || current.save ? storageTitle : t('tabs.storage')}
      subtitle={current.save?.gameName}
      documentTitle={storageTitle}
      backTo={current.save ? `/games/save?id=${current.save.id}` : undefined}
      actions={desktop ? toolbar : null}>
      {desktop || kind === null ? null : <StorageNav kind={kind} />}
      {desktop ? null : toolbar}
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
      {!desktop && connectedId !== undefined && !drafting && workspace.activeGroup === 1 ? null : (
        <BoxSearchBar
          filter={filterState.filter}
          storageLabel={storageTitle}
          searching={searching}
          resultCount={search?.results.length ?? 0}
          onChange={(filter) => setBoxFilter(scope, filter)}
          onOpenFilters={() => setFiltering(true)}
          onOpenResults={() => setShowResults(scope, true)}
        />
      )}
      <DragProvider onDrop={handleDrop}>
        {!desktop && connectedId !== undefined && !drafting ? (
          <SideSwitch
            labels={[storageTitle, storageById.get(connectedId)?.save?.name ?? '']}
            active={workspace.activeGroup}
            onSelect={(groupIndex) =>
              update((workspace) =>
                activateTab(workspace, groupIndex, workspace.groups[groupIndex]?.activeTabId ?? ''),
              )
            }
          />
        ) : null}
        <View style={[styles.panes, styles.panesFill, split && styles.panesSplit]}>{panes}</View>
        {drafting ? null : <TrashZone desktop={desktop} />}
      </DragProvider>
      <AddPokemonSheet
        visible={adding !== null}
        allowForm={allowForm}
        blockedNote={t(addingGame ? 'boxes.add.notInGame' : 'boxes.add.notInBank')}
        hideBlocked={addingGame !== undefined}
        reference={referenceData}
        submitting={createPokemon.isPending}
        onAdd={(formId, isShiny) => {
          if (!adding) return;
          const save = adding.storage.save;
          const speciesId = referenceData.forms.get(formId)?.speciesId;
          const saveDex =
            addingGame && speciesId !== undefined
              ? originDexOptions(
                  referenceData.pokedexes,
                  referenceData.dexNumbers,
                  addingGame.versionGroupId,
                  speciesId,
                )[0]
              : undefined;
          createPokemon.mutate(
            {
              formId,
              isShiny,
              target: adding.target,
              ...(addingGame ? { originGameId: addingGame.id, originPokedexId: saveDex?.id ?? null } : {}),
              ...(save
                ? {
                    otName: save.trainerName,
                    otId: save.trainerId,
                    ballId: referenceData.balls.find((ball) => ball.slug === 'poke-ball')?.id ?? null,
                  }
                : {}),
            },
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
        saveGame={selectedStorage ? gameOf(selectedStorage) : undefined}
        canSendToHome={!drafting && selected !== null && facts(selected).current?.kind === 'bank'}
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
        title={
          pendingMove?.from.save
            ? t('boxes.oneWay.saveTitle', { storage: storageLabel(pendingMove.to) })
            : t('boxes.oneWay.title')
        }
        message={
          pendingMove?.from.save
            ? t('boxes.oneWay.saveMessage', { game: pendingMove.from.save.gameName })
            : t('boxes.oneWay.message')
        }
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
      <SavePicker
        visible={connecting}
        kind={connection}
        saves={saveStorages}
        connectedId={connectedId}
        occupancy={occupancy}
        onPick={(target) => {
          setConnecting(false);
          update((workspace) => connectSave(workspace, target.id));
        }}
        onClose={() => setConnecting(false)}
      />
      <BoxFilterSheet
        visible={filtering}
        filter={filterState.filter}
        reference={referenceData}
        onChange={(filter) => setBoxFilter(scope, filter)}
        onClose={() => setFiltering(false)}
      />
      <BoxSearchResults
        visible={filterState.showResults}
        storage={storage}
        storageLabel={storageTitle}
        results={search?.results ?? []}
        reference={referenceData}
        onPick={(result) => {
          setShowResults(scope, false);
          update((workspace) => revealBox(workspace, result.boxIndex));
          router.setParams({ focus: result.pokemon.id });
        }}
        onClose={() => setShowResults(scope, false)}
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
  toolbarCompact: {
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  toolbarButtons: {
    flexDirection: 'row',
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
