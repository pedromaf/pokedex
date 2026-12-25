import { useCallback, useMemo } from 'react';

import { setActiveDraftId, useActiveDraftId } from '@/data/active-draft';
import { type LayoutDraft, useLayoutDrafts, useUpdateDraft } from '@/data/layout-drafts';
import { type OwnedPokemon, type Storage } from '@/data/storage';
import { type DraftDiff, diffDraft, draftLayout, orderBoxes, placementsOf } from '@/domain/sandbox';
import { type Connection as StorageKind } from '@/domain/transfer';

export type SandboxView = {
  storage: Storage;
  pokemon: OwnedPokemon[];
};

export type Sandbox = {
  draft: LayoutDraft | null;
  drafts: LayoutDraft[];
  diff: DraftDiff | null;
  view: SandboxView | null;
  commit: (pokemon: OwnedPokemon[], boxOrder: string[] | undefined, onError: () => void) => void;
  activate: (id: string | null) => void;
};

export function useSandbox(
  kind: StorageKind,
  storage: Storage | undefined,
  pokemon: OwnedPokemon[],
): Sandbox {
  const drafts = useLayoutDrafts();
  const activeId = useActiveDraftId(kind);
  const updateDraft = useUpdateDraft();

  const storageDrafts = useMemo(
    () => (storage ? (drafts.data ?? []).filter((draft) => draft.storageId === storage.id) : []),
    [drafts.data, storage],
  );
  const draft = storageDrafts.find((candidate) => candidate.id === activeId) ?? null;

  const layout = useMemo(() => {
    if (!storage || !draft) return null;
    const boxes = orderBoxes(storage.boxes, draft.boxOrder).map((box, position) => ({ ...box, position }));
    const boxIds = boxes.map((box) => box.id);
    const laidOut = draftLayout(pokemon, boxIds, storage.slotsPerBox, draft.placements);
    const diff = diffDraft(
      pokemon,
      laidOut,
      storage.boxes.map((box) => box.id),
      boxIds,
    );
    return { view: { storage: { ...storage, boxes }, pokemon: laidOut }, diff };
  }, [draft, pokemon, storage]);

  const commit = useCallback(
    (next: OwnedPokemon[], boxOrder: string[] | undefined, onError: () => void) => {
      if (!draft || !layout) return;
      const order = boxOrder ?? layout.view.storage.boxes.map((box) => box.id);
      updateDraft.mutate(
        { id: draft.id, boxOrder: order, placements: placementsOf(next, order) },
        { onError },
      );
    },
    [draft, layout, updateDraft],
  );

  const activate = useCallback((id: string | null) => setActiveDraftId(kind, id), [kind]);

  return {
    draft,
    drafts: storageDrafts,
    diff: layout?.diff ?? null,
    view: layout?.view ?? null,
    commit,
    activate,
  };
}
