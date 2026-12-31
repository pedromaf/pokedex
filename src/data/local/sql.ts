export type SqlValue = string | number | null;

export type SqlParams = readonly SqlValue[];

export type RunResult = { changes: number };

export interface Sql {
  exec(source: string): Promise<void>;
  run(source: string, params?: SqlParams): Promise<RunResult>;
  all<T>(source: string, params?: SqlParams): Promise<T[]>;
  first<T>(source: string, params?: SqlParams): Promise<T | null>;
}

export interface Database extends Sql {
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

export function bool(value: boolean): number {
  return value ? 1 : 0;
}

export function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}
