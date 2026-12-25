import {
  type DamageClass,
  MOVE_METHOD,
  type PokedataCommon,
  type PokedataLearnset,
} from '../../domain/pokedata';

export type MoveRow = {
  moveId: number;
  name: string;
  typeId: number;
  damageClass: DamageClass;
  power: number | null;
  accuracy: number | null;
  pp: number | null;
  level: number | null;
  machine: string | null;
};

export type MoveSections = {
  levelUp: MoveRow[];
  machine: MoveRow[];
  egg: MoveRow[];
  tutor: MoveRow[];
  reminder: MoveRow[];
  train: MoveRow[];
};

const MACHINE_ORDER = ['TM', 'TR', 'HM'];

function machineKey(label: string): [number, number] {
  const match = /^([A-Z]+)(\d+)$/.exec(label);
  if (!match) return [MACHINE_ORDER.length, 0];
  const prefix = MACHINE_ORDER.indexOf(match[1]);
  return [prefix === -1 ? MACHINE_ORDER.length : prefix, Number(match[2])];
}

function compareMachines(a: string | null, b: string | null): number {
  const [prefixA, numberA] = machineKey(a ?? '');
  const [prefixB, numberB] = machineKey(b ?? '');
  return prefixA - prefixB || numberA - numberB;
}

export function hasMoves(sections: MoveSections): boolean {
  return Object.values(sections).some((rows) => rows.length > 0);
}

export function moveSections(
  learnset: PokedataLearnset,
  common: PokedataCommon,
  versionGroupId: number,
): MoveSections {
  const sections: MoveSections = {
    levelUp: [],
    machine: [],
    egg: [],
    tutor: [],
    reminder: [],
    train: [],
  };
  const seen = new Set<string>();
  for (const [moveId, methodId, level] of learnset) {
    const move = common.moves[moveId];
    if (!move) continue;
    const key = `${moveId}|${methodId}|${methodId === MOVE_METHOD.levelUp ? level : ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const [name, typeId, damageClass, power, pp, accuracy] = move;
    const row: MoveRow = {
      moveId,
      name,
      typeId,
      damageClass,
      power,
      accuracy,
      pp,
      level: methodId === MOVE_METHOD.levelUp ? level : null,
      machine: methodId === MOVE_METHOD.machine ? (common.machines[versionGroupId]?.[moveId] ?? null) : null,
    };
    if (methodId === MOVE_METHOD.levelUp) sections.levelUp.push(row);
    else if (methodId === MOVE_METHOD.machine) sections.machine.push(row);
    else if (methodId === MOVE_METHOD.egg) sections.egg.push(row);
    else if (methodId === MOVE_METHOD.tutor) sections.tutor.push(row);
    else if (methodId === MOVE_METHOD.reminder) sections.reminder.push(row);
    else if (methodId === MOVE_METHOD.train) sections.train.push(row);
  }
  const byName = (a: MoveRow, b: MoveRow) => a.name.localeCompare(b.name);
  sections.levelUp.sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || byName(a, b));
  sections.machine.sort((a, b) => compareMachines(a.machine, b.machine) || byName(a, b));
  sections.egg.sort(byName);
  sections.tutor.sort(byName);
  sections.reminder.sort(byName);
  sections.train.sort(byName);
  return sections;
}
