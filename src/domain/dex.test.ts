import { describe, expect, it } from 'vitest';

import {
  bulkProgress,
  caughtForms,
  combineDexEntries,
  type DexEntry,
  dexProgress,
  entryStatus,
  filterEntries,
  type FormProgress,
  groupFormsBySpecies,
  mirrorProgress,
  nextQuickProgress,
  shinyEntries,
  storedProgress,
  toggleEntryStatus,
  withModeStatus,
} from './dex';

const order = (formId: number) => formId;

const wooper: DexEntry = { speciesId: 194, entryNumber: 1, formIds: [194, 10422] };
const pikachu: DexEntry = { speciesId: 25, entryNumber: 2, formIds: [25, 100025] };
const tauros: DexEntry = { speciesId: 128, entryNumber: 3, formIds: [10421] };

function progress(entries: [number, FormProgress][]) {
  return new Map(entries);
}

const caught: FormProgress = { status: 'caught', shinyStatus: null };
const seen: FormProgress = { status: 'seen', shinyStatus: null };
const shiny: FormProgress = { status: null, shinyStatus: 'caught' };
const shinySeen: FormProgress = { status: null, shinyStatus: 'seen' };

describe('groupFormsBySpecies', () => {
  it('builds one entry per species with its forms in display order', () => {
    const entries = groupFormsBySpecies(
      [
        { speciesId: 25, formId: 100025, entryNumber: 74 },
        { speciesId: 194, formId: 10422, entryNumber: 1 },
        { speciesId: 25, formId: 25, entryNumber: 74 },
      ],
      order,
    );
    expect(entries).toEqual([
      { speciesId: 194, entryNumber: 1, formIds: [10422] },
      { speciesId: 25, entryNumber: 74, formIds: [25, 100025] },
    ]);
  });
});

describe('combineDexEntries', () => {
  it('merges dexes into one numbered list without repeating species', () => {
    const base = [{ speciesId: 194, entryNumber: 1, formIds: [10422] }, pikachu];
    const dlc = [
      { speciesId: 194, entryNumber: 5, formIds: [194] },
      { speciesId: 128, entryNumber: 9, formIds: [10421] },
    ];
    expect(combineDexEntries([base, dlc], order)).toEqual([
      { speciesId: 194, entryNumber: 1, formIds: [194, 10422] },
      { speciesId: 25, entryNumber: 2, formIds: [25, 100025] },
      { speciesId: 128, entryNumber: 3, formIds: [10421] },
    ]);
  });
});

describe('entryStatus', () => {
  it('is caught when any form is caught', () => {
    expect(entryStatus(wooper, progress([[194, seen], [10422, caught]]), 'normal')).toBe('caught');
  });

  it('is seen when a form is only seen', () => {
    expect(entryStatus(wooper, progress([[194, seen]]), 'normal')).toBe('seen');
  });

  it('is none without progress', () => {
    expect(entryStatus(wooper, progress([]), 'normal')).toBe('none');
  });

  it('reads only the list of the chosen mode', () => {
    const map = progress([[194, shiny]]);
    expect(entryStatus(wooper, map, 'normal')).toBe('none');
    expect(entryStatus(wooper, map, 'shiny')).toBe('caught');
  });
});

describe('caughtForms', () => {
  it('counts the caught forms of the mode', () => {
    const map = progress([[25, caught], [100025, shiny]]);
    expect(caughtForms(pikachu, map, 'normal')).toEqual({ done: 1, total: 2 });
    expect(caughtForms(pikachu, map, 'shiny')).toEqual({ done: 1, total: 2 });
  });
});

describe('dexProgress', () => {
  it('sums species and forms of the mode', () => {
    const map = progress([[194, caught], [10422, seen], [25, shiny], [10421, { status: 'caught', shinyStatus: 'seen' }]]);
    expect(dexProgress([wooper, pikachu, tauros], map, 'normal')).toEqual({
      seen: { done: 2, total: 3 },
      caught: { done: 2, total: 3 },
      forms: { done: 2, total: 5 },
    });
    expect(dexProgress([wooper, pikachu, tauros], map, 'shiny')).toEqual({
      seen: { done: 2, total: 3 },
      caught: { done: 1, total: 3 },
      forms: { done: 1, total: 5 },
    });
  });
});

describe('filterEntries', () => {
  it('keeps species not caught as missing', () => {
    const map = progress([[194, caught], [10421, caught]]);
    expect(filterEntries([wooper, pikachu, tauros], map, 'missing', 'normal')).toEqual([pikachu]);
    expect(filterEntries([wooper, pikachu, tauros], map, 'missing', 'shiny')).toEqual([wooper, pikachu, tauros]);
  });

  it('keeps species with forms still to catch', () => {
    const map = progress([[194, caught], [25, caught]]);
    expect(filterEntries([wooper, pikachu, tauros], map, 'incompleteForms', 'normal')).toEqual([wooper, pikachu]);
  });

  it('splits caught species from species only seen', () => {
    const map = progress([[194, caught], [25, seen]]);
    expect(filterEntries([wooper, pikachu, tauros], map, 'caught', 'normal')).toEqual([wooper]);
    expect(filterEntries([wooper, pikachu, tauros], map, 'seen', 'normal')).toEqual([pikachu]);
  });

  it('keeps everything with all', () => {
    expect(filterEntries([wooper, pikachu], progress([]), 'all', 'normal')).toEqual([wooper, pikachu]);
  });
});

describe('shinyEntries', () => {
  it('drops forms without a shiny and species left empty', () => {
    const available = (formId: number) => formId !== 100025 && formId !== 10421;
    expect(shinyEntries([wooper, pikachu, tauros], available)).toEqual([
      wooper,
      { speciesId: 25, entryNumber: 2, formIds: [25] },
    ]);
  });
});

describe('withModeStatus', () => {
  it('changes one list and keeps the other', () => {
    expect(withModeStatus(caught, 'shiny', 'seen')).toEqual({ status: 'caught', shinyStatus: 'seen' });
    expect(withModeStatus(shiny, 'normal', 'seen')).toEqual({ status: 'seen', shinyStatus: 'caught' });
  });

  it('removes the form when both lists are empty', () => {
    expect(withModeStatus(shiny, 'shiny', null)).toBeNull();
    expect(withModeStatus(undefined, 'normal', null)).toBeNull();
  });
});

describe('nextQuickProgress', () => {
  it('cycles none, seen, caught and back in the mode', () => {
    expect(nextQuickProgress(undefined, 'normal')).toEqual(seen);
    expect(nextQuickProgress(seen, 'normal')).toEqual(caught);
    expect(nextQuickProgress(caught, 'normal')).toBeNull();
    expect(nextQuickProgress(undefined, 'shiny')).toEqual(shinySeen);
  });

  it('leaves the other list alone', () => {
    expect(nextQuickProgress(shiny, 'normal')).toEqual({ status: 'seen', shinyStatus: 'caught' });
    expect(nextQuickProgress({ status: 'caught', shinyStatus: 'caught' }, 'shiny')).toEqual(caught);
  });
});

describe('toggleEntryStatus', () => {
  it('marks the first form when nothing is marked', () => {
    expect(toggleEntryStatus(wooper, progress([]), 'seen', 'normal')).toEqual([{ formId: 194, progress: seen }]);
    expect(toggleEntryStatus(wooper, progress([]), 'caught', 'normal')).toEqual([{ formId: 194, progress: caught }]);
  });

  it('catches the form already seen', () => {
    expect(toggleEntryStatus(wooper, progress([[10422, seen]]), 'caught', 'normal')).toEqual([
      { formId: 10422, progress: caught },
    ]);
  });

  it('turns a catch back into seen', () => {
    expect(toggleEntryStatus(tauros, progress([[10421, caught]]), 'caught', 'normal')).toEqual([
      { formId: 10421, progress: seen },
    ]);
  });

  it('clears the mode when unmarking seen', () => {
    expect(toggleEntryStatus(tauros, progress([[10421, caught]]), 'seen', 'normal')).toEqual([
      { formId: 10421, progress: null },
    ]);
  });

  it('works on the shiny list without touching the normal one', () => {
    expect(toggleEntryStatus(tauros, progress([[10421, caught]]), 'caught', 'shiny')).toEqual([
      { formId: 10421, progress: { status: 'caught', shinyStatus: 'caught' } },
    ]);
    expect(toggleEntryStatus(tauros, progress([[10421, shiny]]), 'seen', 'shiny')).toEqual([
      { formId: 10421, progress: null },
    ]);
  });

  it('asks for a choice when more than one form would change', () => {
    const both = progress([
      [194, caught],
      [10422, caught],
    ]);
    expect(toggleEntryStatus(wooper, both, 'caught', 'normal')).toBeNull();
    expect(
      toggleEntryStatus(
        wooper,
        progress([
          [194, caught],
          [10422, seen],
        ]),
        'seen',
        'normal',
      ),
    ).toBeNull();
  });
});

describe('bulkProgress', () => {
  const map = progress([
    [194, caught],
    [10422, seen],
    [25, shiny],
  ]);
  const entries = [wooper, pikachu, tauros];

  it('marks as seen only the forms without a mark', () => {
    expect(bulkProgress(entries, map, 'normal', 'markSeen')).toEqual({
      changes: [
        { formId: 25, progress: { status: 'seen', shinyStatus: 'caught' } },
        { formId: 100025, progress: seen },
        { formId: 10421, progress: seen },
      ],
      species: 2,
    });
  });

  it('catches every form not caught yet', () => {
    expect(bulkProgress([wooper], map, 'normal', 'markCaught')).toEqual({
      changes: [{ formId: 10422, progress: caught }],
      species: 1,
    });
  });

  it('turns caught forms back into seen', () => {
    expect(bulkProgress(entries, map, 'normal', 'unmarkCaught')).toEqual({
      changes: [{ formId: 194, progress: seen }],
      species: 1,
    });
  });

  it('clears the mode and keeps the other list', () => {
    expect(bulkProgress(entries, map, 'normal', 'unmarkSeen')).toEqual({
      changes: [
        { formId: 194, progress: null },
        { formId: 10422, progress: null },
      ],
      species: 1,
    });
    expect(bulkProgress(entries, map, 'shiny', 'unmarkSeen')).toEqual({
      changes: [{ formId: 25, progress: null }],
      species: 1,
    });
  });

  it('changes nothing when every form already has the mark', () => {
    expect(bulkProgress([wooper], map, 'shiny', 'unmarkCaught')).toEqual({ changes: [], species: 0 });
  });
});

describe('storedProgress', () => {
  it('marks the boxed forms as caught, normal and shiny apart', () => {
    const progress = storedProgress([
      { formId: 25, isShiny: false },
      { formId: 25, isShiny: true },
      { formId: 4, isShiny: true },
    ]);
    expect(progress.get(25)).toEqual({ status: 'caught', shinyStatus: 'caught' });
    expect(progress.get(4)).toEqual({ status: null, shinyStatus: 'caught' });
    expect(progress.has(1)).toBe(false);
  });
});

describe('mirrorProgress', () => {
  const registered = progress([
    [194, seen],
    [10422, caught],
    [25, { status: 'caught', shinyStatus: 'seen' }],
  ]);
  const stored = progress([
    [194, caught],
    [10421, { status: null, shinyStatus: 'caught' }],
  ]);
  const entries = [wooper, pikachu, tauros];

  it('marks stored forms as caught and keeps the other marks', () => {
    expect(mirrorProgress(entries, registered, stored, 'normal', 'mirrorAdd')).toEqual({
      changes: [{ formId: 194, progress: caught }],
      species: 1,
    });
  });

  it('makes the list match the stored forms exactly', () => {
    expect(mirrorProgress(entries, registered, stored, 'normal', 'mirrorExact')).toEqual({
      changes: [
        { formId: 194, progress: caught },
        { formId: 10422, progress: null },
        { formId: 25, progress: { status: null, shinyStatus: 'seen' } },
      ],
      species: 2,
    });
  });

  it('works on the shiny list only', () => {
    expect(mirrorProgress(entries, registered, stored, 'shiny', 'mirrorExact')).toEqual({
      changes: [
        { formId: 25, progress: { status: 'caught', shinyStatus: null } },
        { formId: 10421, progress: shiny },
      ],
      species: 2,
    });
  });
});
