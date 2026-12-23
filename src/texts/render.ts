/** For tests: every text of a language as plain strings. The app does not import this. */
import type { Texts } from '.';

/**
 * The texts by their path, such as `common.cancel`. A function text is called with the markers ‹1›, ‹2›, … as its
 * arguments, and then once per argument, under `path#one<position>`, with the number 1 there and the markers elsewhere,
 * so that a singular branch is rendered too.
 */
export function renderAll(t: Texts): ReadonlyMap<string, string> {
  const all = new Map<string, string>();
  const add = (path: string, value: unknown) => {
    if (typeof value === 'string') {
      all.set(path, value);
    } else if (typeof value === 'function') {
      const call = value as (...args: unknown[]) => unknown;
      const marks = Array.from({ length: call.length }, (_, i) => `‹${i + 1}›`);
      add(path, call(...marks));
      marks.forEach((_, i) => add(`${path}#one${i + 1}`, call(...marks.map((mark, j) => (i === j ? 1 : mark)))));
    } else if (typeof value === 'object' && value !== null) {
      for (const [key, inner] of Object.entries(value)) add(path ? `${path}.${key}` : key, inner);
    } else {
      throw new Error(`${path} is not a text`);
    }
  };
  add('', t);
  return all;
}
