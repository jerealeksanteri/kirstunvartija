/** The database over the Rust bridge (src-tauri/src/lib.rs). */

import type { Db, Row } from './types';

export type OpenResult =
  | { ok: true; db: Db; path: string }
  | { ok: false; kind: 'missing' | 'locked' | 'failed'; path: string; detail: string };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

function readable(error: unknown): string {
  const text = isObj(error) ? error.detail ?? error.message : error;
  return typeof text === 'string' && text ? text : 'unknown error';
}

/** What the bridge answered when it did not open the file. Anything but its own three kinds is a plain failure. */
export function openFailure(error: unknown): OpenResult {
  const { kind, path, detail } = isObj(error) ? error : {};
  if ((kind === 'missing' || kind === 'locked' || kind === 'failed') && typeof path === 'string' && typeof detail === 'string') {
    return { ok: false, kind, path, detail };
  }
  return { ok: false, kind: 'failed', path: typeof path === 'string' ? path : '', detail: readable(error) };
}

/** Never rejects. Without `create` a missing file is a failure and is not created. */
export async function openTauriDb(create: boolean): Promise<OpenResult> {
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    /** The bridge rejects with plain text. */
    const call = async <T>(command: string, args: Record<string, unknown>): Promise<T> => {
      try {
        return await invoke<T>(command, args);
      } catch (error) {
        throw new Error(readable(error));
      }
    };
    const path = await invoke<string>('db_open', { create });
    return {
      ok: true,
      path,
      db: {
        select: (sql, params = []) => call<Row[]>('db_select', { sql, params }),
        batch: (statements) => call<void>('db_batch', { statements }),
      },
    };
  } catch (error) {
    return openFailure(error);
  }
}
