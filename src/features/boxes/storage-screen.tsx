import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type ScrollView, StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Notice, useNotice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { getAddTemplate, setAddTemplate } from '@/data/add-templates';
import { setBoxFilter, setShowResults, useBoxFilter } from '@/data/box-filter';
import { getBoxWorkspace, setBoxWorkspace, useBoxWorkspace } from '@/data/box-workspace';
import { type LayoutDraft, useApplyDraft, useCreateDraft, useDeleteDraft } from '@/data/layout-drafts';
import { setPreferences } from '@/data/preferences';
import {
  useCancelTransferSession,
  useCommitTransferSession,
  useStageTransferSession,
  useStartTransferSession,
  useTransferSession,
} from '@/data/transfer-session';
import { usePokedataCommon } from '@/data/pokedata';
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
  moveTabToGroup,
  openTab,
  revealBox,
  saveScope,
  scopeStorageId,
  splitRight,
  syncConnection,
  tabCount,
} from '@/domain/box-workspace';
import { templateDetails, templateFrom } from '@/domain/add-template';
import { defaultBallId } from '@/domain/balls';
import { moveBoxes } from '@/domain/box-order';
import { isFilterActive, searchStorage } from '@/domain/box-search';
import {
  applyGroupPlacements,
  freeSlotPlacements,
  type GroupPlacement,
  occupiedInBox,
  planGroupMove,
} from '@/domain/group-move';
import { DEFAULT_LEVEL } from '@/domain/game-limits';
import { applyMove, findAt, firstFreeSlotInBox, type SlotRef } from '@/domain/layout';
import { originDexOptions } from '@/domain/origin';
import { diffDraft } from '@/domain/sandbox';
import {
  applyRenames,
  type BoxRenames,
  pairBoxes,
  sessionMoves,
  stagedLayout,
  summarizeSession,
  swapBoxContents,
  swapBoxNames,
} from '@/domain/transfer-session';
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
import { storageHref } from '@/features/boxes/storage-nav';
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
import { Breadcrumb } from '@/components/breadcrumb';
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
type SessionStep = 'save' | 'cancel';
type PendingSwap = { pokemon: OwnedPokemon[]; renames: BoxRenames; from: Storage; to: Storage };

const FOCUS_MS = 2500;
const REDIRECT_MS = 4000;

export function StorageScreen({ scope }: { scope: BoxScope }) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollOffset = useRef(0);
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
  const [freshId, setFreshId] = useState<string | null>(null);
  const pokedataCommon = usePokedataCommon();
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
  const sessionQuery = useTransferSession({ watch: true });
  const isFocused = useIsFocused();
  const startSession = useStartTransferSession();
  const stageSession = useStageTransferSession();
  const commitSession = useCommitTransferSession();
  const cancelSession = useCancelTransferSession();
  const [sessionStep, setSessionStep] = useState<SessionStep | null>(null);
  const [pendingSwap, setPendingSwap] = useState<PendingSwap | null>(null);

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
  const rawStorages = useMemo(() => storages.data ?? [], [storages.data]);
  const sessionData = sessionQuery.data ?? null;
  const session = useMemo(
    () =>
      sessionData &&
      kind !== null &&
      rawStorages.some((storage) => storage.id === sessionData.storageId && storage.kind === kind)
        ? sessionData
        : null,
    [kind, rawStorages, sessionData],
  );
  const storageList = useMemo(
    () =>
      session
        ? rawStorages.map((storage) => ({ ...storage, boxes: applyRenames(storage.boxes, session.renames) }))
        : rawStorages,
    [rawStorages, session],
  );
  const sessionSave = useMemo(
    () => (session ? storageList.find((storage) => storage.save?.id === session.saveId) : undefined),
    [session, storageList],
  );
  const homeSessionActive =
    sessionData !== null &&
    rawStorages.some((storage) => storage.id === sessionData.storageId && storage.kind === 'home');
  const basePokemon = useMemo(
    () => (session ? stagedLayout(realPokemon, session.moves) : realPokemon),
    [realPokemon, session],
  );
  const current = useMemo(
    () =>
      storageList.find((storage) =>
        ownStorageId === null ? storage.kind === kind : storage.id === ownStorageId,
      ),
    [kind, ownStorageId, storageList],
  );
  const ownSaveId = kind === null ? current?.save?.id : undefined;
  const connectedElsewhere =
    ownSaveId !== undefined &&
    sessionData?.saveId === ownSaveId &&
    !startSession.isPending &&
    !startSession.isSuccess;
  const leaveToSave = useCallback(() => {
    if (ownSaveId) router.replace({ pathname: '/games/save', params: { id: ownSaveId } });
  }, [ownSaveId]);
  useEffect(() => {
    if (!connectedElsewhere || !isFocused) return;
    const timer = setTimeout(leaveToSave, REDIRECT_MS);
    return () => clearTimeout(timer);
  }, [connectedElsewhere, isFocused, leaveToSave]);
  const sandbox = useSandbox(scope, current, realPokemon);
  const pokemon = sandbox.view?.pokemon ?? basePokemon;
  const sessionBoxIds = useMemo(
    () => new Set([...(current?.boxes ?? []), ...(sessionSave?.boxes ?? [])].map((box) => box.id)),
    [current, sessionSave],
  );
  const sessionDiff = useMemo(() => {
    if (!session) return null;
    const ids = [...sessionBoxIds];
    return diffDraft(realPokemon, basePokemon, ids, ids);
  }, [basePokemon, realPokemon, session, sessionBoxIds]);
  const { activate: activateDraft } = sandbox;
  useEffect(() => {
    if (session && sandbox.draft) activateDraft(null);
  }, [activateDraft, sandbox.draft, session]);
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
  useUndoKeys(!drafting && !session, undo, redo);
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
  const syncing = kind !== null && storages.data !== undefined && sessionQuery.data !== undefined;
  const sessionStorageId = sessionSave?.id;
  const workspace = useMemo(() => {
    const clamped = clampWorkspace(savedWorkspace, (storageId) =>
      storageId === undefined
        ? (current?.boxes.length ?? 0)
        : (storageById.get(storageId)?.boxes.length ?? null),
    );
    return syncing ? syncConnection(clamped, sessionStorageId) : clamped;
  }, [current, savedWorkspace, sessionStorageId, storageById, syncing]);
  const update = useCallback(
    (change: (workspace: Workspace) => Workspace) => setBoxWorkspace(scope, change),
    [scope],
  );
  const connectedId = connectedStorageId(workspace);
  useEffect(() => {
    if (syncing && connectedStorageId(savedWorkspace) !== sessionStorageId)
      setBoxWorkspace(scope, (current) => syncConnection(current, sessionStorageId));
  }, [savedWorkspace, scope, sessionStorageId, syncing]);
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

  const pokemonError = (error: unknown) => {
    const hint = errorHint(error);
    return hint === 'trainer_id_taken'
      ? t('saveForm.trainerIdTakenElsewhere')
      : blockMessage(moveBlockFromHint(hint));
  };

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

  const realById = useMemo(() => new Map(realPokemon.map((entry) => [entry.id, entry])), [realPokemon]);
  const saveGroupOf = useCallback(
    (entry: OwnedPokemon) => {
      const boxId = realById.get(entry.id)?.boxId ?? entry.boxId;
      const storage = boxId ? storageOfBox.get(boxId) : undefined;
      return (storage && gameOf(storage)?.versionGroupId) ?? null;
    },
    [gameOf, realById, storageOfBox],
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

  const sessionError = useCallback(
    (error: unknown) => {
      const hint = errorHint(error);
      if (hint === 'session_active') return t('boxes.session.otherActive');
      if (hint === 'session_stale') return t('boxes.session.stale');
      if (hint === 'session_conflict') return t('boxes.session.conflict');
      return blockMessage(moveBlockFromHint(hint));
    },
    [blockMessage, t],
  );

  const { stage: stageChange } = stageSession;
  const stage = useCallback(
    (next: OwnedPokemon[], renames?: BoxRenames) => {
      if (!session) return;
      stageChange(
        { moves: sessionMoves(realPokemon, next, sessionBoxIds), renames: renames ?? session.renames },
        (error) => notice.show(sessionError(error)),
      );
    },
    [notice, realPokemon, session, sessionBoxIds, sessionError, stageChange],
  );

  const runMove = useCallback(
    (pokemonId: string, target: SlotRef) => {
      if (session) {
        stage(applyMove(pokemon, pokemonId, target));
        return;
      }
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
      session,
      showSaveError,
      stage,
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
      if (session) {
        stage(applyGroupPlacements(pokemon, move.boxId, move.placements));
        return;
      }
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
    [commitDraft, drafting, movePokemonGroup, notice, pokemon, session, showSaveError, stage, t],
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

  const swapBoxes = useCallback(
    (item: BoxDragItem, storage: Storage, target: number) => {
      const source = storageById.get(item.storageId);
      if (!session || !source || !sessionBoxIds.has(storage.boxes[0]?.id ?? '')) {
        notice.show(t('boxes.boxMove.otherStorage'));
        return;
      }
      const sourceIds = source.boxes.filter((box) => item.boxIds.includes(box.id)).map((box) => box.id);
      const pairs = pairBoxes(
        sourceIds,
        storage.boxes.map((box) => box.id),
        target - Math.max(0, sourceIds.indexOf(item.anchorId)),
      );
      if (!pairs) {
        notice.show(t('boxes.boxMove.noRoom'));
        return;
      }
      const result = swapBoxContents(pokemon, pairs, (boxId) => storageOfBox.get(boxId)?.slotsPerBox ?? 0);
      if (result.kind === 'noRoom') {
        notice.show(t('boxes.session.swapNoRoom'));
        return;
      }
      const nextById = new Map(result.pokemon.map((entry) => [entry.id, entry]));
      let oneWay: { from: Storage; to: Storage } | null = null;
      for (const entry of pokemon) {
        const nextBox = nextById.get(entry.id)?.boxId;
        const from = entry.boxId ? storageOfBox.get(entry.boxId) : undefined;
        const to = nextBox ? storageOfBox.get(nextBox) : undefined;
        if (!from || !to || from.id === to.id) continue;
        const block = moveBlock(facts(entry), to, null) ?? entryBlock(entry, to);
        if (block) {
          notice.show(blockMessage(block));
          return;
        }
        if (isOneWayTransfer(from, to)) oneWay = { from, to };
      }
      const realNames = new Map(rawStorages.flatMap((each) => each.boxes.map((box) => [box.id, box.name])));
      const renames = swapBoxNames(pairs, session.renames, (boxId) => realNames.get(boxId) ?? null);
      if (oneWay) setPendingSwap({ pokemon: result.pokemon, renames, ...oneWay });
      else stage(result.pokemon, renames);
    },
    [
      blockMessage,
      entryBlock,
      facts,
      notice,
      pokemon,
      rawStorages,
      session,
      sessionBoxIds,
      stage,
      storageById,
      storageOfBox,
      t,
    ],
  );

  const dropBoxes = useCallback(
    (item: BoxDragItem, storage: Storage, target: number) => {
      if (storage.id !== item.storageId) {
        if (session) swapBoxes(item, storage, target);
        else notice.show(t('boxes.boxMove.otherStorage'));
        return;
      }
      if (session) {
        notice.show(t('boxes.session.locked'));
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
    [commitDraft, drafting, notice, pokemon, session, setBoxOrder, showSaveError, swapBoxes, t],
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
    else if (session) notice.show(t('boxes.session.locked'));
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
    if (connectedId !== undefined) return actions;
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
        fillHeight={desktop}
        storage={paneStorage(tab)}
        sandbox={drafting}
        changedSlots={sandbox.diff?.changedSlots ?? sessionDiff?.changedSlots ?? null}
        focusedId={focus ?? null}
        matches={search && paneStorage(tab).id === storage.id ? search.matches : null}
        pokemon={pokemon}
        update={update}
        slotLabel={slotLabel}
        slotBadge={slotBadge}
        onSlotPress={onSlotPress}
        onRename={session ? () => notice.show(t('boxes.session.locked')) : setRenaming}
      />
    );
  });

  function connectFromSave() {
    const save = realStorage.save;
    if (!save) return;
    if (sessionData) {
      if (sessionData.saveId === save.id) router.navigate(storageHref(connection));
      else notice.show(t('boxes.session.otherActive'));
      return;
    }
    startSession.mutateAsync({ saveId: save.id, kind: connection }).then(
      () => router.navigate(storageHref(connection)),
      (error: unknown) => notice.show(sessionError(error)),
    );
  }

  function openPicker() {
    if (sessionData) notice.show(t('boxes.session.otherActive'));
    else setConnecting(true);
  }

  function commit() {
    if (!session) return;
    const saveStorageId = sessionSave?.id;
    setSessionStep(null);
    commitSession.mutate(session.revision, {
      onSuccess: () => {
        clearHistory(scope);
        if (saveStorageId) clearHistory(saveScope(saveStorageId));
        notice.show(t('boxes.session.saved'));
      },
      onError: (error) => notice.show(sessionError(error)),
    });
  }

  function cancel() {
    setSessionStep(null);
    cancelSession.mutate(undefined, {
      onSuccess: () => notice.show(t('boxes.session.canceled')),
      onError: () => notice.show(t('boxes.moveError')),
    });
  }

  function sessionSummary(): string {
    if (!session) return '';
    const saveBoxIds = new Set(sessionSave?.boxes.map((box) => box.id) ?? []);
    const summary = summarizeSession(session.moves, saveBoxIds);
    const renamed = Object.keys(session.renames).length;
    const lines = [
      summary.toSave > 0
        ? t('boxes.session.summary.toSave', { count: summary.toSave, save: sessionSave?.save?.name ?? '' })
        : null,
      summary.toStorage > 0
        ? t('boxes.session.summary.toStorage', { count: summary.toStorage, storage: storageTitle })
        : null,
      summary.withinStorage + summary.withinSave > 0
        ? t('boxes.session.summary.within', { count: summary.withinStorage + summary.withinSave })
        : null,
      renamed > 0 ? t('boxes.session.summary.renamed', { count: renamed }) : null,
    ].filter((line) => line !== null);
    return [
      lines.length > 0 ? lines.join('\n') : t('boxes.session.summary.none'),
      t('boxes.session.ends'),
    ].join('\n\n');
  }

  const sessionToolbar = session ? (
    <View style={[styles.headerActions, !desktop && styles.toolbarCompact]}>
      <Text style={styles.sessionLabel} numberOfLines={1}>
        {t(desktop ? 'boxes.session.label' : 'boxes.session.labelShort', {
          save: sessionSave?.save?.name ?? '',
        })}
      </Text>
      <View style={styles.toolbarButtons}>
        <Button
          label={t('boxes.session.cancel')}
          variant="secondary"
          onPress={() => setSessionStep('cancel')}
          disabled={cancelSession.isPending || commitSession.isPending}
          testID="session-cancel"
        />
        <Button
          label={t('boxes.session.save')}
          onPress={() => setSessionStep('save')}
          disabled={cancelSession.isPending || commitSession.isPending}
          testID="session-save"
        />
      </View>
    </View>
  ) : null;

  const toolbar =
    sessionToolbar ??
    (drafting ? null : (
      <View style={[styles.headerActions, !desktop && styles.toolbarCompact]}>
        <HistoryButtons canUndo={history.canUndo} canRedo={history.canRedo} onUndo={undo} onRedo={redo} />
        <View style={styles.toolbarButtons}>
          {current.save ? (
            <Button
              label={t(connection === 'bank' ? 'boxes.connect.toBank' : 'boxes.connect.toHome')}
              variant="secondary"
              onPress={connectFromSave}
              disabled={startSession.isPending}
              testID="connect-to-storage"
            />
          ) : (
            <Button
              label={t('boxes.connect.button')}
              variant="secondary"
              onPress={openPicker}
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
    ));

  return (
    <Screen
      title={current.save ? undefined : storageTitle}
      documentTitle={storageTitle}
      scroll={!desktop}
      scrollRef={scrollRef}
      onScroll={(event) => {
        scrollOffset.current = event.nativeEvent.contentOffset.y;
      }}
      actions={desktop && !current.save ? toolbar : null}>
      {current.save ? (
        <Breadcrumb
          trail={[
            { label: t('tabs.games'), href: '/games' },
            { label: current.save.name, href: `/games/save?id=${current.save.id}` },
          ]}
          current={t('tabs.storage')}
          actions={desktop ? toolbar : null}
          testID="save-boxes-breadcrumb"
        />
      ) : null}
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
      {storageEmpty && !drafting && !session ? (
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
      <DragProvider
        onDrop={handleDrop}
        scrollRef={desktop ? undefined : scrollRef}
        scrollOffsetRef={scrollOffset}>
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
        {drafting || session ? null : <TrashZone />}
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
          const form = referenceData.forms.get(formId);
          const template = getAddTemplate(adding.storage.id);
          const remembered =
            template && form
              ? templateDetails(template, {
                  form: {
                    id: form.id,
                    speciesId: form.speciesId,
                    regional: form.kind === 'regional',
                    gender: form.gender,
                  },
                  genderRate: referenceData.species.get(form.speciesId)?.genderRate ?? -1,
                  saveGame: addingGame ?? null,
                  games: referenceData.games,
                  pokedexes: referenceData.pokedexes,
                  dexNumbers: referenceData.dexNumbers,
                  availability: {
                    formGroups: referenceData.formGroups,
                    dexedGroups: referenceData.dexedGroups,
                    catchable: pokedataCommon.data?.catchable ?? null,
                  },
                })
              : {};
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
              level: DEFAULT_LEVEL,
              ballId: defaultBallId(referenceData.balls),
              ...(addingGame ? { originGameId: addingGame.id, originPokedexId: saveDex?.id ?? null } : {}),
              ...remembered,
              ...(save
                ? {
                    otName: save.trainerName,
                    otId: save.trainerId,
                  }
                : {}),
            },
            {
              onSuccess: (created) => {
                setSelectedId(created.id);
                setFreshId(created.id);
              },
              onError: (error) => notice.show(pokemonError(error)),
            },
          );
          setAdding(null);
        }}
        onClose={() => setAdding(null)}
      />
      <PokemonSheet
        pokemon={selected}
        location={selected ? locationOf(pokemon.find((entry) => entry.id === selected.id) ?? selected) : ''}
        reference={referenceData}
        saveGame={selectedStorage ? gameOf(selectedStorage) : undefined}
        canSendToHome={
          !drafting && !homeSessionActive && selected !== null && facts(selected).current?.kind === 'bank'
        }
        lockedNote={session ? t('boxes.session.sheetLocked') : undefined}
        startEditing={selected !== null && selected.id === freshId}
        onSave={(details) => {
          if (!selected) return;
          if (selected.id === freshId && selectedStorage) {
            setAddTemplate(selectedStorage.id, templateFrom(details));
          }
          updatePokemon.mutate(
            { id: selected.id, ...details },
            { onError: (error) => notice.show(pokemonError(error)) },
          );
          if (selected.id !== freshId) return;
          setSelectedId(null);
          setFreshId(null);
        }}
        onSendToHome={() => {
          if (selected) void sendToHome(selected);
        }}
        onDelete={() => {
          if (!selected) return;
          deletePokemon.mutate(selected.id, { onError: () => notice.show(t('boxes.moveError')) });
          setSelectedId(null);
        }}
        onClose={() => {
          setSelectedId(null);
          setFreshId(null);
        }}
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
        visible={connectedElsewhere && isFocused}
        title={t('boxes.session.redirectTitle')}
        message={t('boxes.session.redirectMessage', {
          save: current.save?.name ?? '',
          storage: t(connection === 'bank' ? 'boxes.bank' : 'boxes.home'),
        })}
        confirmLabel={t('boxes.session.redirectNow')}
        hideCancel
        onConfirm={leaveToSave}
        onCancel={leaveToSave}
      />
      <ConfirmDialog
        visible={pendingSwap !== null}
        title={
          pendingSwap?.from.save
            ? t('boxes.oneWay.saveTitle', { storage: storageLabel(pendingSwap.to) })
            : t('boxes.oneWay.title')
        }
        message={
          pendingSwap?.from.save
            ? t('boxes.oneWay.saveMessage', { game: pendingSwap.from.save.gameName })
            : t('boxes.oneWay.message')
        }
        confirmLabel={t('boxes.oneWay.confirm')}
        onConfirm={() => {
          if (pendingSwap) stage(pendingSwap.pokemon, pendingSwap.renames);
          setPendingSwap(null);
        }}
        onCancel={() => setPendingSwap(null)}
      />
      <ConfirmDialog
        visible={sessionStep === 'save'}
        title={t('boxes.session.saveTitle', { save: sessionSave?.save?.name ?? '' })}
        message={sessionStep === 'save' ? sessionSummary() : ''}
        confirmLabel={t('boxes.session.save')}
        onConfirm={commit}
        onCancel={() => setSessionStep(null)}
      />
      <ConfirmDialog
        visible={sessionStep === 'cancel'}
        title={t('boxes.session.cancelTitle')}
        message={t('boxes.session.cancelMessage', { count: session?.moves.length ?? 0 })}
        confirmLabel={t('boxes.session.cancelConfirm')}
        onConfirm={cancel}
        onCancel={() => setSessionStep(null)}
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
          if (!target.save) return;
          startSession.mutate(
            { saveId: target.save.id, kind: connection },
            { onError: (error) => notice.show(sessionError(error)) },
          );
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
  sessionLabel: {
    flexShrink: 1,
    color: colors.textMuted,
    fontSize: 13,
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
