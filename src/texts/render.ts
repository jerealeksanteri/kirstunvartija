/** For tests: every text of a language as plain strings. The app does not import this. */
import type { Texts } from '.';

/**
 * The texts by their path, such as `common.cancel`. A function text is called twice: with the markers ‹1›, ‹2›, … as
 * its arguments, and, under `path#one`, with the number 1 for every argument.
 */
export function renderAll(t: Texts): ReadonlyMap<string, string> {
  const all = new Map<string, string>();
  const add = (path: string, value: unknown) => {
    if (typeof value === 'string') {
      all.set(path, value);
    } else if (typeof value === 'function') {
      const call = value as (...args: unknown[]) => unknown;
      const places = Array.from({ length: Math.max(call.length, 8) }, (_, i) => i);
      add(path, call(...places.map((i) => `‹${i + 1}›`)));
      add(`${path}#one`, call(...places.map(() => 1)));
    } else if (typeof value === 'object' && value !== null) {
      for (const [key, inner] of Object.entries(value)) add(path ? `${path}.${key}` : key, inner);
    } else {
      throw new Error(`${path} is not a text`);
    }
  };
  add('', t);
  return all;
}
