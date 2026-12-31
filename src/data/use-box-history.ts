import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { type BoxScope } from '@/domain/box-workspace';
import { positionsAt, replayOrder, revertOrder, slotsFree } from '@/domain/undo';

import { backend } from './backend';
import { type OwnedPokemon, pokemonKey, type Storage, storagesKey } from './storage';
import { saveProgressPrefix } from './saves';
import { type HistoryEntry, returnHistory, takeHistory, useHistoryStacks } from './undo-history';

export class HistoryConflictError extends Error {}

function conflict(): never {
  throw new HistoryConflictError('The boxes changed since this operation');
}

async function apply(entry: HistoryEntry, reverse: boolean, pokemon: OwnedPokemon[], storages: Storage[]) {
  switch (entry.type) {
    case 'positions': {
      const expected = entry.changes.map((change) => ({
        id: change.id,
        at: reverse ? change.to : change.from,
      }));
      if (!positionsAt(pokemon, expected)) conflict();
      const positions = entry.changes.map((change) => {
        const target = reverse ? change.from : change.to;
        return { id: change.id, box: target?.boxId ?? null, slot: target?.slot ?? null };
      });
      await backend.storage.setPositions(positions);
      return;
    }
    case 'create':
    case 'delete': {
      const records = entry.type === 'create' ? [entry.pokemon] : entry.pokemon;
      const remove = (entry.type === 'create') === reverse;
      const ids = new Set(records.map((record) => record.id));
      if (remove) {
        if (!records.every((record) => pokemon.some((candidate) => candidate.id === record.id))) conflict();
        await backend.storage.remove([...ids]);
        return;
      }
      const slots = records.map((record) =>
        record.boxId === null || record.slot === null ? null : { boxId: record.boxId, slot: record.slot },
      );
      if (pokemon.some((candidate) => ids.has(candidate.id)) || !slotsFree(pokemon, slots, new Set()))
        conflict();
      await backend.storage.insert(records);
      return;
    }
    case 'details': {
      if (!pokemon.some((candidate) => candidate.id === entry.id)) conflict();
      await backend.storage.update(entry.id, reverse ? entry.before : entry.after);
      return;
    }
    case 'rename': {
      await backend.storage.renameBox(entry.boxId, reverse ? entry.before : entry.after);
      return;
    }
    case 'order': {
      const storage = storages.find((candidate) => candidate.id === entry.storageId);
      const current = storage?.boxes.map((box) => box.id) ?? [];
      const next = reverse ? revertOrder(current, entry.changes) : replayOrder(current, entry.changes);
      if (!next) conflict();
      await backend.storage.setBoxOrder(entry.storageId, next);
    }
  }
}

export function useBoxHistory(scope: BoxScope) {
  const queryClient = useQueryClient();
  const stacks = useHistoryStacks(scope);
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (direction: 'undo' | 'redo') => {
      if (busy) return true;
      const entry = takeHistory(scope, direction);
      if (!entry) return true;
      setBusy(true);
      try {
        await queryClient.cancelQueries({ queryKey: pokemonKey });
        await apply(
          entry,
          direction === 'undo',
          queryClient.getQueryData<OwnedPokemon[]>(pokemonKey) ?? [],
          queryClient.getQueryData<Storage[]>(storagesKey) ?? [],
        );
        returnHistory(scope, direction === 'undo' ? 'redo' : 'undo', entry);
        return true;
      } catch {
        return false;
      } finally {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: pokemonKey }),
          queryClient.invalidateQueries({ queryKey: storagesKey }),
          queryClient.invalidateQueries({ queryKey: saveProgressPrefix }),
        ]);
        setBusy(false);
      }
    },
    [busy, scope, queryClient],
  );

  return {
    canUndo: stacks.undo.length > 0 && !busy,
    canRedo: stacks.redo.length > 0 && !busy,
    undo: () => run('undo'),
    redo: () => run('redo'),
  };
}
