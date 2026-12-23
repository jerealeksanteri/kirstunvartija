/** The parts of Node that the tests of the database file use. @types/node would change the global types of the whole app. */
declare module 'node:fs' {
  export function mkdtempSync(prefix: string): string;
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void;
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: 'latin1'): string;
  export function writeFileSync(path: string, data: string): void;
  export function copyFileSync(from: string, to: string): void;
}
declare module 'node:os' {
  export function tmpdir(): string;
}
declare module 'node:path' {
  export function join(...parts: string[]): string;
}
