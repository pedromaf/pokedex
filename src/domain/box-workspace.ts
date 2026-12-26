import { type Connection, connectionOf, type StorageRef } from './transfer';

export const MAX_TABS = 12;

export type BoxScope = Connection | `save:${string}`;

export function saveScope(storageId: string): BoxScope {
  return `save:${storageId}`;
}

export function scopeStorageId(scope: BoxScope): string | null {
  return scope.startsWith('save:') ? scope.slice('save:'.length) : null;
}

export function scopeOfStorage(storage: StorageRef): BoxScope {
  return storage.kind === 'save' ? saveScope(storage.id) : storage.kind;
}

export function historyScopeFor(touched: readonly StorageRef[], focused: BoxScope | null): BoxScope | null {
  if (touched.length === 0) return null;
  if (touched.length > 1 && touched.some((storage) => storage.kind === 'save' && !storage.receives))
    return null;
  const connections = new Set(touched.map(connectionOf));
  if (connections.size > 1) return null;
  const [connection] = connections;
  if (touched.length > 1 || touched[0].kind !== 'save') return connection;
  return focused === connection ? connection : saveScope(touched[0].id);
}

export const MAX_GROUPS = 2;

export type BoxViewMode = 'box' | 'overview';

export type BoxView = {
  mode: BoxViewMode;
  boxIndex: number;
  storageId?: string;
};

export type BoxTab = BoxView & { id: string };

export type TabGroup = {
  tabs: BoxTab[];
  activeTabId: string;
};

export type Workspace = {
  groups: TabGroup[];
  activeGroup: number;
  nextId: number;
};

const defaultView: BoxView = { mode: 'box', boxIndex: 0 };

export function initialWorkspace(): Workspace {
  return { groups: [{ tabs: [{ id: 't1', ...defaultView }], activeTabId: 't1' }], activeGroup: 0, nextId: 2 };
}

export function tabCount(workspace: Workspace): number {
  return workspace.groups.reduce((total, group) => total + group.tabs.length, 0);
}

export function canOpenTab(workspace: Workspace): boolean {
  return tabCount(workspace) < MAX_TABS;
}

export function canSplit(workspace: Workspace): boolean {
  return workspace.groups.length < MAX_GROUPS && canOpenTab(workspace);
}

export function activeTab(group: TabGroup): BoxTab {
  return group.tabs.find((tab) => tab.id === group.activeTabId) ?? group.tabs[0];
}

function viewOf(tab: BoxTab): BoxView {
  return tab.storageId === undefined
    ? { mode: tab.mode, boxIndex: tab.boxIndex }
    : { mode: tab.mode, boxIndex: tab.boxIndex, storageId: tab.storageId };
}

function replaceGroup(workspace: Workspace, groupIndex: number, group: TabGroup): Workspace {
  return {
    ...workspace,
    groups: workspace.groups.map((current, index) => (index === groupIndex ? group : current)),
  };
}

export function openTab(workspace: Workspace, groupIndex: number, view: BoxView): Workspace {
  const group = workspace.groups[groupIndex];
  if (!group || !canOpenTab(workspace)) return workspace;
  const tab: BoxTab = { id: `t${workspace.nextId}`, ...view };
  const at = group.tabs.findIndex((candidate) => candidate.id === group.activeTabId) + 1;
  const tabs = [...group.tabs.slice(0, at), tab, ...group.tabs.slice(at)];
  return {
    ...replaceGroup(workspace, groupIndex, { tabs, activeTabId: tab.id }),
    activeGroup: groupIndex,
    nextId: workspace.nextId + 1,
  };
}

export function activateTab(workspace: Workspace, groupIndex: number, tabId: string): Workspace {
  const group = workspace.groups[groupIndex];
  if (!group?.tabs.some((tab) => tab.id === tabId)) return workspace;
  return {
    ...replaceGroup(workspace, groupIndex, { ...group, activeTabId: tabId }),
    activeGroup: groupIndex,
  };
}

export function updateTab(
  workspace: Workspace,
  groupIndex: number,
  tabId: string,
  update: Partial<BoxView>,
): Workspace {
  const group = workspace.groups[groupIndex];
  if (!group) return workspace;
  const tabs = group.tabs.map((tab) => (tab.id === tabId ? { ...tab, ...update } : tab));
  return { ...replaceGroup(workspace, groupIndex, { ...group, tabs }), activeGroup: groupIndex };
}

function removeTab(workspace: Workspace, groupIndex: number, tabId: string): Workspace {
  const group = workspace.groups[groupIndex];
  const at = group.tabs.findIndex((tab) => tab.id === tabId);
  const tabs = group.tabs.filter((tab) => tab.id !== tabId);

  if (tabs.length > 0) {
    const activeTabId =
      group.activeTabId === tabId ? tabs[Math.min(at, tabs.length - 1)].id : group.activeTabId;
    return replaceGroup(workspace, groupIndex, { tabs, activeTabId });
  }

  if (workspace.groups.length > 1) {
    const groups = workspace.groups.filter((_group, index) => index !== groupIndex);
    return { ...workspace, groups, activeGroup: Math.min(workspace.activeGroup, groups.length - 1) };
  }

  const id = `t${workspace.nextId}`;
  return {
    groups: [{ tabs: [{ id, ...defaultView }], activeTabId: id }],
    activeGroup: 0,
    nextId: workspace.nextId + 1,
  };
}

export function closeTab(workspace: Workspace, groupIndex: number, tabId: string): Workspace {
  const group = workspace.groups[groupIndex];
  if (!group?.tabs.some((tab) => tab.id === tabId)) return workspace;
  return removeTab(workspace, groupIndex, tabId);
}

export function splitRight(workspace: Workspace, groupIndex: number): Workspace {
  const group = workspace.groups[groupIndex];
  if (!group || !canSplit(workspace)) return workspace;
  const tab: BoxTab = { id: `t${workspace.nextId}`, ...viewOf(activeTab(group)) };
  const groups = [...workspace.groups, { tabs: [tab], activeTabId: tab.id }];
  return { groups, activeGroup: groups.length - 1, nextId: workspace.nextId + 1 };
}

export function moveTabToGroup(
  workspace: Workspace,
  fromGroup: number,
  tabId: string,
  toGroup: number,
): Workspace {
  const source = workspace.groups[fromGroup];
  const tab = source?.tabs.find((candidate) => candidate.id === tabId);
  if (!tab || fromGroup === toGroup) return workspace;

  if (toGroup >= workspace.groups.length) {
    if (workspace.groups.length >= MAX_GROUPS || source.tabs.length === 1) return workspace;
    const withoutTab = removeTab(workspace, fromGroup, tabId);
    const groups = [...withoutTab.groups, { tabs: [tab], activeTabId: tab.id }];
    return { ...withoutTab, groups, activeGroup: groups.length - 1 };
  }

  const target = workspace.groups[toGroup];
  const withTab = replaceGroup(workspace, toGroup, { tabs: [...target.tabs, tab], activeTabId: tab.id });
  const moved = removeTab(withTab, fromGroup, tabId);
  const destination =
    moved.groups.length < workspace.groups.length && toGroup > fromGroup ? toGroup - 1 : toGroup;
  return { ...moved, activeGroup: destination };
}

export function revealBox(workspace: Workspace, boxIndex: number): Workspace {
  for (const [groupIndex, group] of workspace.groups.entries()) {
    const tab = group.tabs.find(
      (candidate) =>
        candidate.mode === 'box' && candidate.boxIndex === boxIndex && candidate.storageId === undefined,
    );
    if (tab) return activateTab(workspace, groupIndex, tab.id);
  }
  const ownGroup = workspace.groups.findIndex((group) =>
    group.tabs.some((tab) => tab.storageId === undefined),
  );
  const groupIndex = ownGroup >= 0 ? ownGroup : Math.min(workspace.activeGroup, workspace.groups.length - 1);
  if (canOpenTab(workspace)) return openTab(workspace, groupIndex, { mode: 'box', boxIndex });
  return updateTab(workspace, groupIndex, workspace.groups[groupIndex].activeTabId, {
    mode: 'box',
    boxIndex,
    storageId: undefined,
  });
}

export function clampWorkspace(
  workspace: Workspace,
  boxCount: (storageId: string | undefined) => number | null,
): Workspace {
  let pruned = workspace;
  for (const [groupIndex, group] of [...workspace.groups.entries()].reverse()) {
    for (const tab of group.tabs) {
      if (boxCount(tab.storageId) === null) pruned = closeTab(pruned, groupIndex, tab.id);
    }
  }
  const clamp = (tab: BoxTab): BoxTab => {
    const count = boxCount(tab.storageId) ?? 0;
    if (count <= 0 || (tab.boxIndex >= 0 && tab.boxIndex < count)) return tab;
    return { ...tab, boxIndex: Math.min(Math.max(0, tab.boxIndex), count - 1) };
  };
  const clamped = {
    ...pruned,
    groups: pruned.groups.map((group) => ({ ...group, tabs: group.tabs.map(clamp) })),
  };
  return pruned.groups.length === 0 ? pruned : normalizeWorkspace(clamped);
}

export function closeStorageTabs(
  workspace: Workspace,
  keep: (storageId: string | undefined) => boolean,
): Workspace {
  return clampWorkspace(workspace, (storageId) => (keep(storageId) ? Number.MAX_SAFE_INTEGER : null));
}

export function connectedStorageId(workspace: Workspace): string | undefined {
  return workspace.groups[1]?.tabs.find((tab) => tab.storageId !== undefined)?.storageId;
}

function ownTabs(workspace: Workspace): BoxTab[] {
  return workspace.groups.flatMap((group) => group.tabs.filter((tab) => tab.storageId === undefined));
}

function leftGroup(workspace: Workspace, tabs: BoxTab[], room: number): { group: TabGroup; nextId: number } {
  const kept = tabs.slice(0, room);
  if (kept.length === 0) {
    const tab: BoxTab = { id: `t${workspace.nextId}`, ...defaultView };
    return { group: { tabs: [tab], activeTabId: tab.id }, nextId: workspace.nextId + 1 };
  }
  const active = workspace.groups[0] ? activeTab(workspace.groups[0]) : undefined;
  const activeTabId = kept.some((tab) => tab.id === active?.id) ? (active?.id ?? kept[0].id) : kept[0].id;
  return { group: { tabs: kept, activeTabId }, nextId: workspace.nextId };
}

export function connectSave(workspace: Workspace, storageId: string): Workspace {
  if (connectedStorageId(workspace) === storageId) return { ...workspace, activeGroup: 1 };
  const left = leftGroup(workspace, ownTabs(workspace), MAX_TABS - 1);
  const tab: BoxTab = { id: `t${left.nextId}`, mode: 'box', boxIndex: 0, storageId };
  return {
    groups: [left.group, { tabs: [tab], activeTabId: tab.id }],
    activeGroup: 1,
    nextId: left.nextId + 1,
  };
}

export function disconnectSave(workspace: Workspace): Workspace {
  if (connectedStorageId(workspace) === undefined) return workspace;
  return { ...workspace, groups: [workspace.groups[0]], activeGroup: 0 };
}

export function syncConnection(workspace: Workspace, storageId: string | undefined): Workspace {
  const connected = connectedStorageId(workspace);
  if (connected === storageId) return workspace;
  if (storageId === undefined) return disconnectSave(workspace);
  return connectSave(workspace, storageId);
}

function isNormalized(workspace: Workspace): boolean {
  const [left, right] = workspace.groups;
  if (left.tabs.some((tab) => tab.storageId !== undefined)) return false;
  if (!right) return true;
  const storages = new Set(right.tabs.map((tab) => tab.storageId));
  return storages.size === 1;
}

export function normalizeWorkspace(workspace: Workspace): Workspace {
  if (isNormalized(workspace)) return workspace;
  const connected =
    workspace.groups[1]?.tabs.find((tab) => tab.storageId !== undefined)?.storageId ??
    workspace.groups[0].tabs.find((tab) => tab.storageId !== undefined)?.storageId;
  const saveTabs = workspace.groups.flatMap((group) =>
    group.tabs.filter((tab) => tab.storageId === connected),
  );
  const left = leftGroup(workspace, ownTabs(workspace), MAX_TABS - saveTabs.length);
  const right = workspace.groups.find((group) => saveTabs.some((tab) => tab.id === group.activeTabId));
  const activeTabId = right ? right.activeTabId : saveTabs[0].id;
  return {
    groups: [left.group, { tabs: saveTabs, activeTabId }],
    activeGroup: Math.min(workspace.activeGroup, 1),
    nextId: left.nextId,
  };
}

function isTab(value: unknown): value is BoxTab {
  if (typeof value !== 'object' || value === null) return false;
  const tab = value as Record<string, unknown>;
  return (
    typeof tab.id === 'string' &&
    (tab.mode === 'box' || tab.mode === 'overview') &&
    typeof tab.boxIndex === 'number' &&
    Number.isInteger(tab.boxIndex) &&
    (tab.storageId === undefined || typeof tab.storageId === 'string')
  );
}

export function parseWorkspace(value: unknown): Workspace | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.groups) || typeof raw.nextId !== 'number' || typeof raw.activeGroup !== 'number')
    return null;

  const groups: TabGroup[] = [];
  for (const entry of raw.groups.slice(0, MAX_GROUPS)) {
    if (typeof entry !== 'object' || entry === null) return null;
    const group = entry as Record<string, unknown>;
    if (!Array.isArray(group.tabs)) return null;
    const tabs = group.tabs.filter(isTab).map((tab): BoxTab => ({ id: tab.id, ...viewOf(tab) }));
    if (tabs.length === 0) continue;
    const activeTabId = tabs.some((tab) => tab.id === group.activeTabId)
      ? (group.activeTabId as string)
      : tabs[0].id;
    groups.push({ tabs, activeTabId });
  }

  if (groups.length === 0) return null;
  const ids = groups.flatMap((group) => group.tabs.map((tab) => Number(tab.id.slice(1))));
  const nextId = Math.max(raw.nextId, ...ids.filter(Number.isFinite).map((id) => id + 1));
  const trimmed = trimTabs(groups);
  return { groups: trimmed, activeGroup: Math.min(Math.max(0, raw.activeGroup), trimmed.length - 1), nextId };
}

function trimTabs(groups: TabGroup[]): TabGroup[] {
  let budget = MAX_TABS;
  return groups
    .map((group) => {
      const tabs = group.tabs.slice(0, Math.max(0, budget));
      budget -= tabs.length;
      const activeTabId = tabs.some((tab) => tab.id === group.activeTabId) ? group.activeTabId : tabs[0]?.id;
      return { tabs, activeTabId };
    })
    .filter((group): group is TabGroup => group.tabs.length > 0 && group.activeTabId !== undefined);
}
