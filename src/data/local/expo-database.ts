import { type SQLiteDatabase } from 'expo-sqlite';

import { type Database, type Sql, type SqlParams } from './sql';

function wrap(db: SQLiteDatabase): Sql {
  return {
    async exec(source) {
      await db.execAsync(source);
    },
    async run(source, params: SqlParams = []) {
      const result = await db.runAsync(source, [...params]);
      return { changes: result.changes };
    },
    async all<T>(source: string, params: SqlParams = []) {
      return db.getAllAsync<T>(source, [...params]);
    },
    async first<T>(source: string, params: SqlParams = []) {
      return db.getFirstAsync<T>(source, [...params]);
    },
  };
}

export function expoDatabase(db: SQLiteDatabase, onChange: () => void = () => {}): Database {
  const sql = wrap(db);
  let queue: Promise<unknown> = Promise.resolve();
  return {
    ...sql,
    async run(source, params) {
      const result = await sql.run(source, params);
      if (result.changes > 0) onChange();
      return result;
    },
    transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T> {
      const next = queue.then(async () => {
        await db.execAsync('BEGIN');
        try {
          const result = await work(sql);
          await db.execAsync('COMMIT');
          onChange();
          return result;
        } catch (error) {
          await db.execAsync('ROLLBACK');
          throw error;
        }
      });
      queue = next.catch(() => undefined);
      return next;
    },
  };
}
