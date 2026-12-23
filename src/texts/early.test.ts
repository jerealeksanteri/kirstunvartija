/**
 * No text is read while a module loads, not even through a call, which sources.test.ts cannot see. Every module is
 * imported with `texts` and `language` set to throw when read.
 */
import { afterAll, expect, it, vi } from 'vitest';

const reads = vi.hoisted(() => [] as string[]);

vi.mock('./index', () => {
  const read = (name: string): never => {
    reads.push(name);
    throw new Error(`${name} was read while a module loaded`);
  };
  return {
    get texts() {
      return read('texts');
    },
    get language() {
      return read('language');
    },
    setLanguage: () => {},
  };
});

/** Stands in for `document` and `window`: every property and every call gives another one. */
function anything(): unknown {
  return new Proxy(function () {}, {
    get(_, key) {
      if (key === 'then') return undefined;
      if (key === Symbol.toPrimitive) return () => '';
      if (key === Symbol.iterator) return () => [][Symbol.iterator]();
      return anything();
    },
    set: () => true,
    apply: () => anything(),
    construct: () => anything() as object,
  });
}

// main.ts starts the app when it is imported, and db/node.ts is for tests only (node:sqlite warns when loaded).
const modules = import.meta.glob(['../**/*.ts', '!../**/*.test.ts', '!../texts/**', '!../**/fixtures.ts', '!../**/*.d.ts', '!../main.ts', '!../services/db/node.ts']);

afterAll(() => {
  vi.unstubAllGlobals();
});

it('reads no text while a module loads', async () => {
  vi.stubGlobal('document', anything());
  vi.stubGlobal('window', anything());
  const failed: string[] = [];
  for (const [path, load] of Object.entries(modules)) {
    await load().catch((error: unknown) => failed.push(`${path}: ${String(error)}`));
  }
  expect(Object.keys(modules).length).toBeGreaterThan(0);
  expect(failed).toEqual([]);
  expect(reads).toEqual([]);
});
