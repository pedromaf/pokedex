import { useState } from 'react';

import { useSaves } from '@/data/saves';
import { type OwnedPokemon, useOwnedPokemon } from '@/data/storage';
import { fillTrainerName, type TrainerFill, trainerIdConflict, type TrainerPair } from '@/domain/trainer-ids';

type Known = {
  skipSaveId?: string;
  skipPokemon: (pokemon: OwnedPokemon) => boolean;
};

export function useTrainerPairs({ skipSaveId, skipPokemon }: Known): TrainerPair[] {
  const saves = useSaves();
  const pokemon = useOwnedPokemon();
  return [
    ...(saves.data ?? [])
      .filter((save) => save.id !== skipSaveId)
      .map((save) => ({ name: save.trainerName, id: save.trainerId })),
    ...(pokemon.data ?? [])
      .filter((entry) => !skipPokemon(entry))
      .map((entry) => ({ name: entry.otName, id: entry.otId })),
  ];
}

export function useTrainerFields(initialName: string, initialId: string, pairs: readonly TrainerPair[]) {
  const [name, setName] = useState(initialName);
  const [id, setId] = useState(initialId);
  const [fill, setFill] = useState<TrainerFill>(null);

  function changeName(value: string) {
    setName(value);
    setFill(null);
  }

  function changeId(value: string) {
    setId(value);
    const next = fillTrainerName(pairs, value, name, fill);
    setName(next.name);
    setFill(next.fill);
  }

  return { name, id, changeName, changeId, taken: trainerIdConflict(pairs, name, id.trim()) };
}
