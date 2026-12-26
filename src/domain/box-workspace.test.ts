import { describe, expect, it } from 'vitest';

import {
  activateTab,
  activeTab,
  canOpenTab,
  clampWorkspace,
  connectedStorageId,
  connectSave,
  disconnectSave,
  historyScopeFor,
  closeTab,
  initialWorkspace,
  MAX_TABS,
  moveTabToGroup,
  normalizeWorkspace,
  openTab,
  parseWorkspace,
  revealBox,
  saveScope,
  scopeOfStorage,
  scopeStorageId,
  splitRight,
  syncConnection,
  tabCount,
  updateTab,
  type Workspace,
} from './box-workspace';

const overview = { mode: 'overview', boxIndex: 0 } as const;
const box = (boxIndex: number) => ({ mode: 'box', boxIndex }) as const;

function ids(workspace: Workspace) {
  return workspace.groups.map((group) => group.tabs.map((tab) => tab.id));
}

describe('openTab', () => {
  it('inserts after the active tab and activates it', () => {
    let workspace = openTab(initialWorkspace(), 0, overview);
    workspace = activateTab(workspace, 0, 't1');
    workspace = openTab(workspace, 0, box(4));
    expect(ids(workspace)).toEqual([['t1', 't3', 't2']]);
    expect(activeTab(workspace.groups[0])).toMatchObject({ id: 't3', boxIndex: 4 });
  });

  it('stops at the tab limit', () => {
    let workspace = initialWorkspace();
    for (let index = 0; index < MAX_TABS + 3; index++) workspace = openTab(workspace, 0, box(index));
    expect(tabCount(workspace)).toBe(MAX_TABS);
    expect(canOpenTab(workspace)).toBe(false);
  });
});

describe('closeTab', () => {
  it('activates the neighbour of a closed active tab', () => {
    let workspace = openTab(openTab(initialWorkspace(), 0, overview), 0, box(2));
    workspace = activateTab(workspace, 0, 't2');
    workspace = closeTab(workspace, 0, 't2');
    expect(ids(workspace)).toEqual([['t1', 't3']]);
    expect(workspace.groups[0].activeTabId).toBe('t3');
  });

  it('removes an emptied second group', () => {
    let workspace = splitRight(initialWorkspace(), 0);
    workspace = closeTab(workspace, 1, 't2');
    expect(workspace.groups).toHaveLength(1);
    expect(workspace.activeGroup).toBe(0);
  });

  it('keeps one tab when the last one closes', () => {
    const workspace = closeTab(initialWorkspace(), 0, 't1');
    expect(ids(workspace)).toEqual([['t2']]);
    expect(activeTab(workspace.groups[0])).toMatchObject({ mode: 'box', boxIndex: 0 });
  });
});

describe('splitRight', () => {
  it('opens a copy of the active tab in a new group', () => {
    let workspace = updateTab(initialWorkspace(), 0, 't1', { boxIndex: 7 });
    workspace = splitRight(workspace, 0);
    expect(ids(workspace)).toEqual([['t1'], ['t2']]);
    expect(activeTab(workspace.groups[1])).toMatchObject({ boxIndex: 7 });
    expect(workspace.activeGroup).toBe(1);
  });

  it('allows only two groups', () => {
    const workspace = splitRight(splitRight(initialWorkspace(), 0), 1);
    expect(workspace.groups).toHaveLength(2);
  });
});

describe('moveTabToGroup', () => {
  it('moves a tab into the other group', () => {
    let workspace = splitRight(openTab(initialWorkspace(), 0, overview), 0);
    workspace = moveTabToGroup(workspace, 0, 't2', 1);
    expect(ids(workspace)).toEqual([['t1'], ['t3', 't2']]);
    expect(workspace.groups[1].activeTabId).toBe('t2');
    expect(workspace.activeGroup).toBe(1);
  });

  it('drops the source group when its last tab leaves', () => {
    let workspace = splitRight(initialWorkspace(), 0);
    workspace = moveTabToGroup(workspace, 0, 't1', 1);
    expect(ids(workspace)).toEqual([['t2', 't1']]);
    expect(workspace.activeGroup).toBe(0);
  });

  it('creates the second group from a tab of the first', () => {
    const workspace = moveTabToGroup(openTab(initialWorkspace(), 0, overview), 0, 't2', 1);
    expect(ids(workspace)).toEqual([['t1'], ['t2']]);
  });

  it('will not move the only tab into a new group', () => {
    const workspace = initialWorkspace();
    expect(moveTabToGroup(workspace, 0, 't1', 1)).toBe(workspace);
  });
});

describe('clampWorkspace', () => {
  it('pulls box indexes back into range', () => {
    const workspace = updateTab(initialWorkspace(), 0, 't1', { boxIndex: 250 });
    const clamped = clampWorkspace(workspace, () => 200);
    expect(activeTab(clamped.groups[0]).boxIndex).toBe(199);
  });

  it('closes tabs of storages that no longer exist', () => {
    const workspace = connectSave(initialWorkspace(), 'gone');
    const clamped = clampWorkspace(workspace, (storageId) => (storageId === 'gone' ? null : 300));
    expect(clamped.groups).toHaveLength(1);
    expect(clamped.groups[0].tabs.map((tab) => tab.storageId)).toEqual([undefined]);
  });
});

describe('syncConnection', () => {
  it('opens the session save on the right and closes it when the session ends', () => {
    const split = splitRight(initialWorkspace(), 0);
    expect(syncConnection(split, undefined)).toBe(split);
    const connected = syncConnection(split, 'save-1');
    expect(connectedStorageId(connected)).toBe('save-1');
    expect(syncConnection(connected, 'save-1')).toBe(connected);
    expect(syncConnection(connected, undefined).groups).toHaveLength(1);
  });
});

describe('connectSave', () => {
  it('opens the save on the right, keeping HOME on the left', () => {
    const connected = connectSave(initialWorkspace(), 'save-1');
    expect(connected.groups.map((group) => activeTab(group).storageId)).toEqual([undefined, 'save-1']);
    expect(connected.activeGroup).toBe(1);
    expect(connectedStorageId(connected)).toBe('save-1');
  });

  it('brings HOME tabs from the right back to the left', () => {
    const split = splitRight(openTab(initialWorkspace(), 0, overview), 0);
    const connected = connectSave(split, 'save-1');
    expect(connected.groups[0].tabs.map((tab) => tab.id)).toEqual(['t1', 't2', 't3']);
    expect(connected.groups[1].tabs.map((tab) => tab.storageId)).toEqual(['save-1']);
  });

  it('replaces the save that was connected', () => {
    const first = connectSave(initialWorkspace(), 'save-1');
    const second = connectSave(openTab(first, 1, { ...box(3), storageId: 'save-1' }), 'save-2');
    expect(second.groups).toHaveLength(2);
    expect(second.groups[1].tabs.map((tab) => tab.storageId)).toEqual(['save-2']);
  });

  it('keeps the tabs of the save that is already connected', () => {
    const first = openTab(connectSave(initialWorkspace(), 'save-1'), 1, { ...box(3), storageId: 'save-1' });
    const again = connectSave(activateTab(first, 0, 't1'), 'save-1');
    expect(again.groups[1].tabs).toHaveLength(2);
    expect(again.activeGroup).toBe(1);
  });

  it('makes room for the save when the tab limit is reached', () => {
    let full = initialWorkspace();
    while (canOpenTab(full)) full = openTab(full, 0, box(1));
    const connected = connectSave(full, 'save-1');
    expect(tabCount(connected)).toBe(MAX_TABS);
    expect(connected.groups[1].tabs).toHaveLength(1);
  });

  it('closes the save side on disconnect', () => {
    const connected = connectSave(initialWorkspace(), 'save-1');
    expect(disconnectSave(connected).groups).toHaveLength(1);
    expect(disconnectSave(initialWorkspace())).toEqual(initialWorkspace());
  });

  it('survives a save and load', () => {
    const connected = connectSave(initialWorkspace(), 'save-1');
    expect(parseWorkspace(JSON.parse(JSON.stringify(connected)))).toEqual(connected);
  });
});

describe('normalizeWorkspace', () => {
  it('leaves valid workspaces alone', () => {
    const split = splitRight(openTab(initialWorkspace(), 0, overview), 0);
    expect(normalizeWorkspace(split)).toBe(split);
  });

  it('moves an old left-side save to the right and drops other saves', () => {
    const old: Workspace = {
      groups: [
        {
          tabs: [
            { id: 't3', ...box(0), storageId: 'save-1' },
            { id: 't4', ...box(0), storageId: 'save-2' },
          ],
          activeTabId: 't3',
        },
        { tabs: [{ id: 't1', ...box(0) }], activeTabId: 't1' },
      ],
      activeGroup: 0,
      nextId: 5,
    };
    const fixed = normalizeWorkspace(old);
    expect(fixed.groups[0].tabs.map((tab) => tab.id)).toEqual(['t1']);
    expect(fixed.groups[1].tabs.map((tab) => tab.storageId)).toEqual(['save-1']);
  });

  it('adds a HOME tab when only saves were open', () => {
    const old: Workspace = {
      groups: [{ tabs: [{ id: 't3', ...box(0), storageId: 'save-1' }], activeTabId: 't3' }],
      activeGroup: 0,
      nextId: 4,
    };
    const fixed = normalizeWorkspace(old);
    expect(fixed.groups.map((group) => group.tabs.map((tab) => tab.storageId))).toEqual([
      [undefined],
      ['save-1'],
    ]);
  });
});

describe('parseWorkspace', () => {
  it('round-trips a saved workspace', () => {
    const workspace = splitRight(openTab(initialWorkspace(), 0, overview), 0);
    expect(parseWorkspace(JSON.parse(JSON.stringify(workspace)))).toEqual(workspace);
  });

  it('rejects garbage', () => {
    expect(parseWorkspace(null)).toBeNull();
    expect(parseWorkspace({ groups: 'x', activeGroup: 0, nextId: 1 })).toBeNull();
    expect(parseWorkspace({ groups: [{ tabs: [] }], activeGroup: 0, nextId: 1 })).toBeNull();
  });

  it('ignores fields saved by older versions', () => {
    const parsed = parseWorkspace({
      groups: [{ tabs: [{ id: 't1', kind: 'bank', mode: 'overview', boxIndex: 2 }], activeTabId: 't1' }],
      activeGroup: 0,
      nextId: 2,
    });
    expect(parsed?.groups[0].tabs[0]).toEqual({ id: 't1', mode: 'overview', boxIndex: 2 });
  });

  it('drops invalid tabs and repairs ids', () => {
    const parsed = parseWorkspace({
      groups: [
        {
          tabs: [
            { id: 't9', mode: 'box', boxIndex: 3 },
            { id: 'x', mode: 'pc' },
          ],
          activeTabId: 'x',
        },
      ],
      activeGroup: 5,
      nextId: 2,
    });
    expect(parsed).toEqual({
      groups: [{ tabs: [{ id: 't9', mode: 'box', boxIndex: 3 }], activeTabId: 't9' }],
      activeGroup: 0,
      nextId: 10,
    });
  });
});

describe('revealBox', () => {
  it('activates a tab that already shows the box', () => {
    const workspace = openTab(initialWorkspace(), 0, { mode: 'overview', boxIndex: 0 });
    const revealed = revealBox(workspace, 0);
    expect(revealed.groups[0].activeTabId).toBe('t1');
    expect(revealed.groups[0].tabs).toHaveLength(2);
  });

  it('opens a new tab for a box that is not shown', () => {
    const revealed = revealBox(initialWorkspace(), 7);
    expect(activeTab(revealed.groups[0])).toMatchObject({ mode: 'box', boxIndex: 7 });
    expect(revealed.groups[0].tabs).toHaveLength(2);
  });

  it('reuses the active tab when no more tabs fit', () => {
    let workspace = initialWorkspace();
    while (canOpenTab(workspace)) workspace = openTab(workspace, 0, { mode: 'overview', boxIndex: 0 });
    const revealed = revealBox(workspace, 9);
    expect(tabCount(revealed)).toBe(MAX_TABS);
    expect(activeTab(revealed.groups[0])).toMatchObject({ mode: 'box', boxIndex: 9 });
  });
});

describe('box scopes', () => {
  const home = { id: 'home-1', kind: 'home', connection: null, receives: true } as const;
  const bank = { id: 'bank-1', kind: 'bank', connection: null, receives: true } as const;
  const scarlet = { id: 'save-1', kind: 'save', connection: 'home', receives: true } as const;
  const frlg = { id: 'save-2', kind: 'save', connection: 'home', receives: false } as const;
  const emerald = { id: 'save-3', kind: 'save', connection: 'bank', receives: false } as const;

  it('maps storages to scopes and back', () => {
    expect(scopeOfStorage(home)).toBe('home');
    expect(scopeOfStorage(scarlet)).toBe('save:save-1');
    expect(scopeStorageId(saveScope('save-1'))).toBe('save-1');
    expect(scopeStorageId('bank')).toBeNull();
  });

  it('records moves inside HOME or Bank on their own stack', () => {
    expect(historyScopeFor([home], null)).toBe('home');
    expect(historyScopeFor([bank], 'save:save-3')).toBe('bank');
  });

  it('records moves between a save and its service on the service stack', () => {
    expect(historyScopeFor([home, scarlet], 'home')).toBe('home');
  });

  it('records moves inside a save on the screen that shows it', () => {
    expect(historyScopeFor([scarlet], 'home')).toBe('home');
    expect(historyScopeFor([scarlet], 'save:save-1')).toBe('save:save-1');
    expect(historyScopeFor([scarlet], null)).toBe('save:save-1');
    expect(historyScopeFor([emerald], 'home')).toBe('save:save-3');
  });

  it('skips one-way transfers and nothing touched', () => {
    expect(historyScopeFor([home, frlg], 'home')).toBeNull();
    expect(historyScopeFor([], 'home')).toBeNull();
  });
});
