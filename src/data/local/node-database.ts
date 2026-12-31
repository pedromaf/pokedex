import { DatabaseSync } from 'node:sqlite';

import { type Database, type Sql, type SqlParams } from './sql';

function wrap(db: DatabaseSync): Sql {
  return {
    async exec(source) {
      db.exec(source);
    },
    async run(source, params: SqlParams = []) {
      const result = db.prepare(source).run(...params);
      return { changes: Number(result.changes) };
    },
    async all<T>(source: string, params: SqlParams = []) {
      return db.prepare(source).all(...params) as T[];
    },
    async first<T>(source: string, params: SqlParams = []) {
      return (db.prepare(source).get(...params) as T | undefined) ?? null;
    },
  };
}

export function openNodeDatabase(path = ':memory:'): Database & { close: () => void; raw: DatabaseSync } {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON;');
  const sql = wrap(db);
  let depth = 0;
  return {
    ...sql,
    raw: db,
    close: () => db.close(),
    async transaction(work) {
      if (depth > 0) return work(sql);
      depth += 1;
      db.exec('BEGIN');
      try {
        const result = await work(sql);
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      } finally {
        depth -= 1;
      }
    },
  };
}
