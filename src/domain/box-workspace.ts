export const MAX_TABS = 12;
export const MAX_GROUPS = 2;

export type BoxViewMode = 'box' | 'overview';

export type BoxView = {
  mode: BoxViewMode;
  boxIndex: number;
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
  return { mode: tab.mode, boxIndex: tab.boxIndex };
}

function replaceGroup(workspace: Workspace, groupIndex: number, group: TabGroup): Workspace {
  return { ...workspace, groups: workspace.groups.map((current, index) => (index === groupIndex ? group : current)) };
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
  return { ...replaceGroup(workspace, groupIndex, { ...group, activeTabId: tabId }), activeGroup: groupIndex };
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
  return { groups: [{ tabs: [{ id, ...defaultView }], activeTabId: id }], activeGroup: 0, nextId: workspace.nextId + 1 };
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

export function moveTabToGroup(workspace: Workspace, fromGroup: number, tabId: string, toGroup: number): Workspace {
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
  const destination = moved.groups.length < workspace.groups.length && toGroup > fromGroup ? toGroup - 1 : toGroup;
  return { ...moved, activeGroup: destination };
}

export function revealBox(workspace: Workspace, boxIndex: number): Workspace {
  for (const [groupIndex, group] of workspace.groups.entries()) {
    const tab = group.tabs.find((candidate) => candidate.mode === 'box' && candidate.boxIndex === boxIndex);
    if (tab) return activateTab(workspace, groupIndex, tab.id);
  }
  const groupIndex = Math.min(workspace.activeGroup, workspace.groups.length - 1);
  if (canOpenTab(workspace)) return openTab(workspace, groupIndex, { mode: 'box', boxIndex });
  return updateTab(workspace, groupIndex, workspace.groups[groupIndex].activeTabId, { mode: 'box', boxIndex });
}

export function clampWorkspace(workspace: Workspace, count: number): Workspace {
  const clamp = (tab: BoxTab): BoxTab => {
    if (count <= 0 || (tab.boxIndex >= 0 && tab.boxIndex < count)) return tab;
    return { ...tab, boxIndex: Math.min(Math.max(0, tab.boxIndex), count - 1) };
  };
  return { ...workspace, groups: workspace.groups.map((group) => ({ ...group, tabs: group.tabs.map(clamp) })) };
}

function isTab(value: unknown): value is BoxTab {
  if (typeof value !== 'object' || value === null) return false;
  const tab = value as Record<string, unknown>;
  return (
    typeof tab.id === 'string' &&
    (tab.mode === 'box' || tab.mode === 'overview') &&
    typeof tab.boxIndex === 'number' &&
    Number.isInteger(tab.boxIndex)
  );
}

export function parseWorkspace(value: unknown): Workspace | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.groups) || typeof raw.nextId !== 'number' || typeof raw.activeGroup !== 'number') return null;

  const groups: TabGroup[] = [];
  for (const entry of raw.groups.slice(0, MAX_GROUPS)) {
    if (typeof entry !== 'object' || entry === null) return null;
    const group = entry as Record<string, unknown>;
    if (!Array.isArray(group.tabs)) return null;
    const tabs = group.tabs.filter(isTab).map((tab) => ({
      id: tab.id,
      mode: tab.mode,
      boxIndex: tab.boxIndex,
    }));
    if (tabs.length === 0) continue;
    const activeTabId = tabs.some((tab) => tab.id === group.activeTabId) ? (group.activeTabId as string) : tabs[0].id;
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
