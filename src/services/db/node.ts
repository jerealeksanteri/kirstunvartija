/** The database over node:sqlite, for tests only. It refuses what the Rust bridge (src-tauri/db) refuses. */

import { DatabaseSync } from 'node:sqlite';
import type { Db, Row, SqlValue, Statement } from './types';

export function openNodeDb(path = ':memory:'): Db & { close(): void } {
  const database = new DatabaseSync(path);
  database.exec('PRAGMA foreign_keys = ON');

  function run(sql: string, params: readonly SqlValue[] = []): Row[] {
    const statement = database.prepare(sql);
    // node:sqlite silently ignores what follows the first statement and binds NULL to a missing parameter.
    if (sql.slice(statement.sourceSQL.length).trim()) throw new Error('only one statement per string');
    if (sql.split('?').length - 1 !== params.length) throw new Error('wrong number of parameters');
    // A JavaScript number would be bound as REAL; the bridge binds a whole number as INTEGER.
    return statement.all(...params.map((p) => (Number.isInteger(p) ? BigInt(p as number) : p))).map((row) => ({ ...row }));
  }

  return {
    async select(sql, params) {
      database.exec('PRAGMA query_only = 1');
      try {
        return run(sql, params);
      } finally {
        database.exec('PRAGMA query_only = 0');
      }
    },
    async batch(statements: readonly Statement[]) {
      database.exec('BEGIN');
      try {
        for (const { sql, params } of statements) {
          if (run(sql, params).length) throw new Error('a statement in a batch cannot return rows');
        }
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
    close: () => database.close(),
  };
}
