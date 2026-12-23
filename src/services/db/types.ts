export type SqlValue = string | number | null;

export type Row = Readonly<Record<string, SqlValue>>;

/** One SQL statement; its values are always parameters. */
export interface Statement {
  readonly sql: string;
  readonly params?: readonly SqlValue[];
}

export interface Db {
  /** Refuses statements that write. */
  select(sql: string, params?: readonly SqlValue[]): Promise<Row[]>;
  /** All the statements in one transaction: everything is written or nothing. */
  batch(statements: readonly Statement[]): Promise<void>;
}
