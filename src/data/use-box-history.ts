import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { type BoxScope } from '@/domain/box-workspace';
import { positionsAt, replayOrder, revertOrder, slotsFree } from '@/domain/undo';

import {
  type OwnedPokemon,
  pokemonKey,
  type Storage,
  storagesKey,
  toDetailColumns,
  toInsertRow,
} from './storage';
import { saveProgressPrefix } from './saves';
import { supabase } from './supabase';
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
      const { error } = await supabase.rpc('set_pokemon_positions', { positions });
      if (error) throw error;
      return;
    }
    case 'create':
    case 'delete': {
      const records = entry.type === 'create' ? [entry.pokemon] : entry.pokemon;
      const remove = (entry.type === 'create') === reverse;
      const ids = new Set(records.map((record) => record.id));
      if (remove) {
        if (!records.every((record) => pokemon.some((candidate) => candidate.id === record.id))) conflict();
        const { error } = await supabase
          .from('owned_pokemon')
          .delete()
          .in('id', [...ids]);
        if (error) throw error;
        return;
      }
      const slots = records.map((record) =>
        record.boxId === null || record.slot === null ? null : { boxId: record.boxId, slot: record.slot },
      );
      if (pokemon.some((candidate) => ids.has(candidate.id)) || !slotsFree(pokemon, slots, new Set()))
        conflict();
      const { error } = await supabase.from('owned_pokemon').insert(records.map(toInsertRow));
      if (error) throw error;
      return;
    }
    case 'details': {
      if (!pokemon.some((candidate) => candidate.id === entry.id)) conflict();
      const { error } = await supabase
        .from('owned_pokemon')
        .update(toDetailColumns(reverse ? entry.before : entry.after))
        .eq('id', entry.id);
      if (error) throw error;
      return;
    }
    case 'rename': {
      const { error } = await supabase
        .from('boxes')
        .update({ name: reverse ? entry.before : entry.after })
        .eq('id', entry.boxId);
      if (error) throw error;
      return;
    }
    case 'order': {
      const storage = storages.find((candidate) => candidate.id === entry.storageId);
      const current = storage?.boxes.map((box) => box.id) ?? [];
      const next = reverse ? revertOrder(current, entry.changes) : replayOrder(current, entry.changes);
      if (!next) conflict();
      const { error } = await supabase.rpc('set_box_order', {
        target_storage_id: entry.storageId,
        box_ids: next,
      });
      if (error) throw error;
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
