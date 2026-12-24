import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { Notice, useNotice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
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
  useOwnedPokemon,
  useStorages,
  useUpdatePokemon,
} from '@/data/storage';
import { findAt, type SlotRef } from '@/domain/layout';
import {
  isOneWayTransfer,
  type MoveBlock,
  moveBlock,
  moveBlockFromHint,
  type PlacementFacts,
  type StorageKind,
} from '@/domain/transfer';
import { AddPokemonSheet } from '@/features/boxes/add-pokemon-sheet';
import { BOX_COLUMNS, BoxBoard } from '@/features/boxes/box-board';
import { boxName } from '@/features/boxes/box-name';
import { type DragItem, DragProvider, type DropTarget } from '@/features/boxes/drag-context';
import { PokemonSheet } from '@/features/boxes/pokemon-sheet';
import { spacing, useLayout } from '@/theme';

const WIDE_LAYOUT = 920;
const MAX_SLOT = 64;
const MAX_SLOT_DESKTOP = 84;

type AddTarget = { kind: StorageKind; target: SlotRef };
type PendingMove = { pokemonId: string; target: SlotRef };

export default function StorageScreen() {
  const { t } = useTranslation();
  const { desktop, contentWidth } = useLayout();
  const reference = useReferenceData();
  const storages = useStorages();
  const owned = useOwnedPokemon();
  const movePokemon = useMovePokemon();
  const createPokemon = useCreatePokemon();
  const updatePokemon = useUpdatePokemon();
  const deletePokemon = useDeletePokemon();
  const notice = useNotice();
  const [kind, setKind] = useState<StorageKind>('home');
  const [boxIndex, setBoxIndex] = useState<Record<StorageKind, number>>({ home: 0, bank: 0 });
  const [adding, setAdding] = useState<AddTarget | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);

  const wide = contentWidth >= WIDE_LAYOUT;
  const boardWidth = wide ? (contentWidth - spacing.lg) / 2 : contentWidth;
  const slotSize = Math.min(desktop ? MAX_SLOT_DESKTOP : MAX_SLOT, Math.floor((boardWidth - spacing.md * 2) / BOX_COLUMNS));
  const pokemon = useMemo(() => owned.data ?? [], [owned.data]);
  const storageList = useMemo(() => storages.data ?? [], [storages.data]);

  const boxKinds = useMemo(
    () => new Map(storageList.flatMap((storage) => storage.boxes.map((box) => [box.id, storage.kind] as const))),
    [storageList],
  );

  const blockMessage = useCallback(
    (block: MoveBlock | null) => (block ? t(`boxes.blocks.${block}`) : t('boxes.moveError')),
    [t],
  );

  const facts = useCallback(
    (entry: OwnedPokemon): PlacementFacts => {
      const origin = entry.originGameId === null ? null : reference.data?.games.find((game) => game.id === entry.originGameId);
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
    (pokemonId: string, target: SlotRef) =>
      movePokemon.mutate(
        { pokemonId, target },
        { onError: (error) => notice.show(blockMessage(moveBlockFromHint(errorHint(error)))) },
      ),
    [blockMessage, movePokemon, notice],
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

  const handleDrop = useCallback(
    (item: DragItem, drop: DropTarget) => {
      const targetKind = drop.zoneId as StorageKind;
      const storage = storageList.find((candidate) => candidate.kind === targetKind);
      const box = storage?.boxes[boxIndex[targetKind]];
      if (!box) return;
      requestMove(item.pokemonId, { boxId: box.id, slot: drop.slot }, targetKind);
    },
    [boxIndex, requestMove, storageList],
  );

  const changeBox = useCallback(
    (target: StorageKind) => (update: (index: number) => number) =>
      setBoxIndex((current) => ({ ...current, [target]: update(current[target]) })),
    [],
  );
  const changeHomeBox = useMemo(() => changeBox('home'), [changeBox]);
  const changeBankBox = useMemo(() => changeBox('bank'), [changeBox]);

  if (reference.error || storages.error || owned.error) {
    return (
      <Screen title={t('tabs.storage')}>
        <EmptyState message={t('common.loadError')} />
      </Screen>
    );
  }
  if (!reference.data || !storages.data || !owned.data) {
    return (
      <Screen title={t('tabs.storage')}>
        <EmptyState message={t('common.loading')} />
      </Screen>
    );
  }

  const referenceData = reference.data;
  const selected = pokemon.find((entry) => entry.id === selectedId) ?? null;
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
    return entry.isShiny ? `${name} ★` : name;
  }

  function onSlotPress(storage: Storage, box: Box, slot: number, entry: OwnedPokemon | null) {
    if (entry) setSelectedId(entry.id);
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

  const boards = storageList
    .filter((storage) => wide || storage.kind === kind)
    .map((storage) => (
      <BoxBoard
        key={storage.kind}
        storage={storage}
        pokemon={pokemon}
        boxIndex={boxIndex[storage.kind]}
        onBoxIndexChange={storage.kind === 'home' ? changeHomeBox : changeBankBox}
        slotSize={slotSize}
        title={storageTitle(storage.kind)}
        slotLabel={slotLabel}
        onSlotPress={(box, slot, entry) => onSlotPress(storage, box, slot, entry)}
      />
    ));

  return (
    <Screen title={t('tabs.storage')}>
      <DragProvider onDrop={handleDrop}>
        <ScrollView contentContainerStyle={styles.content} scrollEnabled={false}>
          {!wide ? (
            <SegmentedControl
              options={[
                { value: 'home', label: storageTitle('home') },
                { value: 'bank', label: storageTitle('bank') },
              ]}
              value={kind}
              onChange={setKind}
            />
          ) : null}
          <View style={[styles.boards, wide && styles.boardsWide]}>{boards}</View>
        </ScrollView>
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
        canSendToHome={selected !== null && facts(selected).currentKind === 'bank'}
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
      <Notice message={notice.message} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  boards: {
    gap: spacing.lg,
    alignItems: 'center',
  },
  boardsWide: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
});
