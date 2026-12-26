import { describe, expect, it } from 'vitest';

import {
  caughtForms,
  combineDexEntries,
  type DexEntry,
  dexProgress,
  entryStatus,
  filterEntries,
  type FormProgress,
  groupFormsBySpecies,
  hasShinyCaught,
  nextQuickProgress,
  toggleEntryStatus,
  withShiny,
} from './dex';

const order = (formId: number) => formId;

const wooper: DexEntry = { speciesId: 194, entryNumber: 1, formIds: [194, 10422] };
const pikachu: DexEntry = { speciesId: 25, entryNumber: 2, formIds: [25, 100025] };
const tauros: DexEntry = { speciesId: 128, entryNumber: 3, formIds: [10421] };

function progress(entries: [number, FormProgress][]) {
  return new Map(entries);
}

const caught: FormProgress = { status: 'caught', shinyCaught: false };
const seen: FormProgress = { status: 'seen', shinyCaught: false };
const shiny: FormProgress = { status: 'caught', shinyCaught: true };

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
    expect(entryStatus(wooper, progress([[194, seen], [10422, caught]]))).toBe('caught');
  });

  it('is seen when a form is only seen', () => {
    expect(entryStatus(wooper, progress([[194, seen]]))).toBe('seen');
  });

  it('is none without progress', () => {
    expect(entryStatus(wooper, progress([]))).toBe('none');
  });
});

describe('caughtForms and hasShinyCaught', () => {
  it('counts caught forms and shiny catches', () => {
    const map = progress([[25, shiny], [100025, seen]]);
    expect(caughtForms(pikachu, map)).toEqual({ done: 1, total: 2 });
    expect(hasShinyCaught(pikachu, map)).toBe(true);
    expect(hasShinyCaught(wooper, map)).toBe(false);
  });
});

describe('dexProgress', () => {
  it('counts entries by game rules and forms separately', () => {
    const map = progress([[194, caught], [25, seen], [10421, shiny]]);
    expect(dexProgress([wooper, pikachu, tauros], map)).toEqual({
      seen: { done: 3, total: 3 },
      caught: { done: 2, total: 3 },
      forms: { done: 2, total: 5 },
      shinyForms: { done: 1, total: 5 },
    });
  });
});

describe('filterEntries', () => {
  const map = progress([[194, caught], [10421, caught]]);

  it('keeps entries that are not caught', () => {
    expect(filterEntries([wooper, pikachu, tauros], map, 'missing')).toEqual([pikachu]);
  });

  it('keeps multi-form entries with forms left', () => {
    expect(filterEntries([wooper, pikachu, tauros], map, 'incompleteForms')).toEqual([wooper, pikachu]);
  });

  it('keeps everything for all', () => {
    expect(filterEntries([wooper, pikachu], map, 'all')).toEqual([wooper, pikachu]);
  });
});

describe('nextQuickProgress', () => {
  it('cycles from nothing to seen to caught and back', () => {
    expect(nextQuickProgress(undefined)).toEqual(seen);
    expect(nextQuickProgress(seen)).toEqual(caught);
    expect(nextQuickProgress(caught)).toBeNull();
    expect(nextQuickProgress(shiny)).toBeNull();
  });
});

describe('withShiny', () => {
  it('marks a shiny catch as caught', () => {
    expect(withShiny(undefined, true)).toEqual(shiny);
    expect(withShiny(seen, true)).toEqual(shiny);
  });

  it('keeps the catch when removing the shiny', () => {
    expect(withShiny(shiny, false)).toEqual(caught);
    expect(withShiny(undefined, false)).toBeNull();
  });
});

describe('toggleEntryStatus', () => {
  it('marks the first form when nothing is marked', () => {
    expect(toggleEntryStatus(wooper, progress([]), 'seen')).toEqual([{ formId: 194, progress: seen }]);
    expect(toggleEntryStatus(wooper, progress([]), 'caught')).toEqual([{ formId: 194, progress: caught }]);
  });

  it('catches the form already seen', () => {
    expect(toggleEntryStatus(wooper, progress([[10422, seen]]), 'caught')).toEqual([
      { formId: 10422, progress: caught },
    ]);
  });

  it('turns a catch back into seen and clears the shiny', () => {
    expect(toggleEntryStatus(tauros, progress([[10421, shiny]]), 'caught')).toEqual([
      { formId: 10421, progress: seen },
    ]);
  });

  it('clears everything when unmarking seen', () => {
    expect(toggleEntryStatus(tauros, progress([[10421, caught]]), 'seen')).toEqual([
      { formId: 10421, progress: null },
    ]);
  });

  it('asks for a choice when more than one form would change', () => {
    const both = progress([
      [194, caught],
      [10422, caught],
    ]);
    expect(toggleEntryStatus(wooper, both, 'caught')).toBeNull();
    expect(
      toggleEntryStatus(
        wooper,
        progress([
          [194, caught],
          [10422, seen],
        ]),
        'seen',
      ),
    ).toBeNull();
  });
});
