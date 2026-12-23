/** The part of node:sqlite that node.ts uses. @types/node would change the global types of the whole app. */
declare module 'node:sqlite' {
  export class StatementSync {
    /** The text of the prepared statement: the first one of the string given to prepare. */
    readonly sourceSQL: string;
    all(...params: (string | number | bigint | null)[]): Record<string, string | number | null>[];
  }
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
