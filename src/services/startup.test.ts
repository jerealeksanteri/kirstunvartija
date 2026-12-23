import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BOOKKEEPING } from '../domain/bookkeeping/settings';
import { emptyData, type AppData } from '../domain/data';
import { UNREADABLE } from '../domain/legacy/migrate';
import { defaultTaxman } from '../domain/taxman/settings';
import { openNodeDb } from './db/node';
import { loadAll, readMeta } from './db/read';
import { SCHEMA_VERSION, upgradeSchema, userVersion } from './db/schema';
import type { OpenResult } from './db/tauri';
import type { Db, Statement } from './db/types';
import { metaStatement } from './db/write';
import { browserLegacy, type LegacyStorage } from './legacy';
import { start, type StartChoice, type StartResult } from './startup';

const SETTINGS = 'mph-settings-v1';
const LINKS = 'mph-saved-links-v1';
const TAXMAN = 'mph-taxman-v1';
const MARKER = 'mph-database-v1';

const salesPoints = [{ id: 'sp1', label: 'Tapahtumat', number: '12345' }];
const settings = {
  organisation: { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: '' },
  salesPoints,
  accent: 'violetti',
  template: null,
  bookkeeping: DEFAULT_BOOKKEEPING,
  taxman: defaultTaxman(salesPoints),
};

const oldLink = (over: Record<string, unknown> = {}) => ({
  id: 'l1',
  url: 'https://example.com/l1',
  phone: '12345',
  amount: 15,
  reference: '1834',
  event: 'Sitsit',
  due: '2026-11-30',
  lock: true,
  savedAt: 3,
  start: '2026-11-01',
  status: 'unchecked',
  ...over,
});
const assign = { type: 'assign', paymentId: 'p1', registrantId: 'Testi Asiakas' };
const resolve = { type: 'resolvePayment', paymentId: 'p2', note: 'Käteinen' };
const mapping = { roles: { Hinta: 'price' }, prices: { Hinta: { Jäsen: 1500 } }, pricesConfirmed: true, suggested: {} };
const taxman = (decisions: unknown, mappings: unknown = {}) => ({ version: 1, decisions, mappings });

const OLD: Readonly<Record<string, unknown>> = {
  [SETTINGS]: settings,
  // The second link has no id, so the move gives it a new one.
  [LINKS]: [oldLink(), oldLink({ id: '', amount: 20, savedAt: 2 }), oldLink({ id: 'l3', reference: '', due: '', event: 'Lahjoitus', savedAt: 1 })],
  [TAXMAN]: taxman({ '1834': [assign, resolve] }, { '1834': mapping }),
};

interface Stop {
  readonly step: string;
  /** 'after': the step was done, but its answer never came. */
  readonly when: 'before' | 'after';
}

/** One computer: a database file, a localStorage, and the app that is started and stopped on it. */
function computer(old: Readonly<Record<string, unknown>> = OLD) {
  const dir = mkdtempSync(join(tmpdir(), 'kirstunvartija-test-'));
  const file = join(dir, 'x.db');
  const items = new Map(Object.entries(old).map(([key, value]) => [key, JSON.stringify(value)]));
  let connection: ReturnType<typeof openNodeDb> | null = null;
  let ids = 0;

  const machine = {
    file,
    items,
    locked: false,
    /** localStorage takes nothing new. */
    full: false,
    stop: null as Stop | null,
    /** The steps of the latest start, in order. */
    steps: [] as string[],
    /** Changes what a batch writes: `n` counts the batches of one start from 1. */
    tamper: (_n: number, statements: readonly Statement[]) => statements,

    start(choice?: StartChoice): Promise<StartResult> {
      machine.steps = [];
      let batches = 0;
      let stopped = false;

      /** After the stop nothing else happens either, as when the app is killed. */
      function step<T>(name: string, run: () => T): T {
        if (stopped) throw new Error('the app is not running');
        machine.steps.push(name);
        stopped = machine.stop?.step === name;
        if (stopped && machine.stop?.when === 'before') throw new Error(`stopped before ${name}`);
        const result = run();
        if (stopped) throw new Error(`stopped after ${name}`);
        return result;
      }

      const storage = {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => {
          if (machine.full) throw new Error('quota exceeded');
          items.set(key, value);
        },
        removeItem: (key: string) => void items.delete(key),
      } as Storage;
      const real = browserLegacy(storage);
      const legacy: LegacyStorage = {
        read: () => step('read', () => real.read()),
        hasMarker: () => step('hasMarker', () => real.hasMarker()),
        setMarker: () => step('setMarker', () => real.setMarker()),
        removeTaxman: () => step('removeTaxman', () => real.removeTaxman()),
      };

      /** As the bridge: the earlier connection is closed first, and without `create` a missing file stays missing. */
      async function open(create: boolean): Promise<OpenResult> {
        machine.close();
        if (machine.locked) return { ok: false, kind: 'locked', path: file, detail: 'database is locked' };
        if (!create && !existsSync(file)) return { ok: false, kind: 'missing', path: file, detail: 'no database file' };
        const node = openNodeDb(file);
        connection = node;
        // The adapter works synchronously, so a step is done when it returns.
        const db: Db = {
          select: async (sql, params) => step(`select ${batches}`, () => node.select(sql, params)),
          batch: async (statements) => {
            const n = ++batches;
            return step(`batch ${n}`, () => node.batch(machine.tamper(n, statements)));
          },
        };
        return { ok: true, db, path: file };
      }

      return start({ open, legacy, newId: () => `new${++ids}` }, choice);
    },
    close(): void {
      connection?.close();
      connection = null;
    },
    /** Looks at the file, or changes it, while the app is closed. */
    async withFile<T>(use: (db: Db) => Promise<T>): Promise<T> {
      machine.close();
      const db = openNodeDb(file);
      try {
        return await use(db);
      } finally {
        db.close();
      }
    },
    meta: (key: string) => machine.withFile((db) => readMeta(db, key)),
    bytes(): string {
      machine.close();
      return readFileSync(file, 'latin1');
    },
    remove(): void {
      machine.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
  machines.push(machine);
  return machine;
}

let machines: { remove(): void }[] = [];
let mac: ReturnType<typeof computer>;

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mac = computer();
});
afterEach(() => {
  for (const machine of machines) machine.remove();
  machines = [];
  vi.restoreAllMocks();
});

function started(r: StartResult): Extract<StartResult, { ok: true }> {
  if (!r.ok) throw new Error(`not started: ${r.failure.kind}, ${r.failure.detail}`);
  return r;
}
const dataOf = (r: StartResult): AppData => started(r).store.data;

/** The ids that the move made up, numbered in the order they are met. */
function stripIds(data: AppData): unknown {
  const seen: string[] = [];
  return JSON.parse(JSON.stringify(data).replace(/"new\d+"/g, (id) => {
    if (!seen.includes(id)) seen.push(id);
    return `"id${seen.indexOf(id)}"`;
  }));
}

/** The old data on this computer as text, to see that nothing touched it. */
const oldData = (machine = mac) => [SETTINGS, LINKS, TAXMAN].map((key) => machine.items.get(key));

/** A finished database whose file is then lost. */
async function lose(machine = mac): Promise<void> {
  started(await machine.start());
  machine.close();
  rmSync(machine.file);
}

describe('startup states', () => {
  it('new database, old data: migrates, then writes the marker and removes the names', async () => {
    const before = oldData();
    const r = await mac.start();
    expect(r).toMatchObject({ ok: true, report: { refs: 1, events: 1, links: 3, skipped: 0, skippedRefs: [] } });
    expect(dataOf(r)).toEqual({
      settings,
      refs: [{ reference: '1834', name: 'Sitsit', archived: false }],
      events: [{ id: 'new2', reference: '1834', name: 'Sitsit', start: '2026-11-01', due: '2026-11-30', status: 'unchecked' }],
      links: [
        expect.objectContaining({ id: 'l1', eventId: 'new2', amountCents: 1500 }),
        expect.objectContaining({ id: 'new1', eventId: 'new2', amountCents: 2000 }),
        expect.objectContaining({ id: 'l3', eventId: null, reference: null, label: 'Lahjoitus' }),
      ],
      taxman: { version: 1, decisions: { new2: [assign, resolve] }, mappings: { new2: mapping } },
      used: [],
      debts: [],
    });
    expect(await mac.withFile(loadAll)).toEqual(dataOf(r));
    expect(mac.items.has(TAXMAN)).toBe(false);
    expect(oldData().slice(0, 2)).toEqual(before.slice(0, 2));
    expect(mac.items.has(MARKER)).toBe(true);
    expect(await mac.meta('migration')).toBe('done');
    expect(await mac.meta('cleanup')).toBe('done');
  });

  it('new database, no old data: first launch, marked done, marker written', async () => {
    mac = computer({});
    const r = await mac.start();
    expect(started(r).report).toBeNull();
    expect(dataOf(r)).toEqual(emptyData());
    expect(await mac.meta('migration')).toBe('done');
    expect([...mac.items.keys()]).toEqual([MARKER]);
  });

  it('marker but no file: fails with kind missing and does not create the file', async () => {
    mac.items.set(MARKER, '1');
    const before = oldData();
    expect(await mac.start()).toEqual({
      ok: false,
      failure: { kind: 'missing', path: mac.file, detail: 'no database file', canRestore: true, oldData: false },
    });
    expect(existsSync(mac.file)).toBe(false);
    expect(oldData()).toEqual(before);
  });

  it.each<[string, () => Promise<void>]>([
    ['0-byte file', async () => writeFileSync(mac.file, '')],
    ['schema only', () => mac.withFile((db) => upgradeSchema(db))],
    ['schema but migration pending', () => mac.withFile(async (db) => {
      await upgradeSchema(db);
      await db.batch([metaStatement('migration', 'pending')]);
    })],
  ])('marker and %s: missing, not a first launch', async (_, prepare) => {
    mac.items.set(MARKER, '1');
    await prepare();
    const bytes = mac.bytes();
    expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'missing', path: mac.file, canRestore: true } });
    expect(mac.bytes()).toBe(bytes);
    expect(mac.items.has(TAXMAN)).toBe(true);
  });

  it('finished database: loads it and ignores the old data', async () => {
    const first = dataOf(await mac.start());
    mac.items.set(LINKS, JSON.stringify([oldLink({ event: 'Muu' })]));
    mac.items.set(TAXMAN, JSON.stringify(OLD[TAXMAN]));
    const before = oldData();
    expect(dataOf(await mac.start())).toEqual(first);
    expect(mac.steps).not.toContain('read');
    expect(mac.steps.filter((s) => s.startsWith('batch'))).toEqual([]);
    expect(oldData()).toEqual(before);
  });

  it('what the app saves is there after a restart', async () => {
    const { store } = started(await mac.start());
    store.update({ ...store.data, events: [{ ...store.data.events[0]!, name: 'Kevätsitsit' }] });
    await store.saves.idle();
    expect(dataOf(await mac.start())).toEqual(store.data);
  });

  it("finished database without a marker (copied from another computer): writes the marker and leaves that computer's old data alone", async () => {
    const moved = dataOf(await mac.start());
    mac.close();
    const other = computer({ ...OLD, [LINKS]: [oldLink({ event: 'Muu', reference: '1847' })] });
    copyFileSync(mac.file, other.file);
    const before = oldData(other);
    expect(dataOf(await other.start())).toEqual(moved);
    expect(other.items.has(MARKER)).toBe(true);
    expect(oldData(other)).toEqual(before);
  });

  it('locked: kind locked, nothing read or written', async () => {
    mac.locked = true;
    const before = [...mac.items];
    expect(await mac.start()).toEqual({
      ok: false,
      failure: { kind: 'locked', path: mac.file, detail: 'database is locked', canRestore: false, oldData: false },
    });
    expect(mac.steps).toEqual(['hasMarker']);
    expect([...mac.items]).toEqual(before);
    expect(existsSync(mac.file)).toBe(false);
  });

  it.each(['normal', 'restore', 'fresh'] as const)('newer schema: kind newer, and the file is not changed (%s)', async (choice) => {
    await mac.start();
    await mac.withFile((db) => db.batch([{ sql: 'PRAGMA user_version = 99' }]));
    const bytes = mac.bytes();
    expect(await mac.start(choice)).toMatchObject({ ok: false, failure: { kind: 'newer', path: mac.file, canRestore: false } });
    expect(mac.bytes()).toBe(bytes);
    expect(await mac.withFile(userVersion)).toBe(99);
    expect(SCHEMA_VERSION).toBeLessThan(99);
  });

  it.each(['normal', 'restore', 'fresh'] as const)('not a database: kind failed with the path and the reason (%s)', async (choice) => {
    writeFileSync(mac.file, 'this is not a database, '.repeat(100));
    const bytes = mac.bytes();
    const before = [...mac.items];
    const r = await mac.start(choice);
    expect(r).toMatchObject({ ok: false, failure: { kind: 'failed', path: mac.file } });
    expect(!r.ok && r.failure.detail).toMatch(/not a database/);
    expect(mac.bytes()).toBe(bytes);
    expect([...mac.items]).toEqual(before);
  });

  it('the bridge cannot be reached: kind failed', async () => {
    const r = await start({
      open: () => Promise.reject(new Error('no bridge')),
      legacy: browserLegacy({ getItem: () => null } as unknown as Storage),
      newId: () => 'x',
    });
    expect(r).toEqual({ ok: false, failure: { kind: 'failed', path: '', detail: 'no bridge', canRestore: false, oldData: false } });
  });

  it("the engine's own error: only its name is shown, as its message can quote stored data", async () => {
    const r = await start({
      open: () => Promise.reject(new SyntaxError('"Testi Asiakas" is not valid JSON')),
      legacy: browserLegacy({ getItem: () => null } as unknown as Storage),
      newId: () => 'x',
    });
    expect(r).toMatchObject({ ok: false, failure: { kind: 'failed', detail: 'SyntaxError' } });
  });

  it.each([
    ['settings that cannot be read', "UPDATE settings SET json = 'Testi Asiakas'"],
    ['settings that are something else', `UPDATE settings SET json = '["Testi Asiakas"]'`],
    ['a mapping that cannot be read', "UPDATE mappings SET json = 'Testi Asiakas'"],
    ['a decision that cannot be read', "UPDATE decisions SET type = 'Testi Asiakas'"],
  ])('%s: kind failed, never an empty app, and the reason does not quote the row', async (_, sql) => {
    await mac.start();
    await mac.withFile((db) => db.batch([{ sql }]));
    const bytes = mac.bytes();
    const r = await mac.start();
    expect(r).toMatchObject({ ok: false, failure: { kind: 'failed', path: mac.file, canRestore: false } });
    expect(!r.ok && r.failure.detail).toMatch(/cannot be read$/);
    expect(JSON.stringify(r)).not.toMatch(/Testi|Asiakas|new\d/);
    expect(mac.bytes()).toBe(bytes);
  });

  it.each(['hasMarker', 'read'])('localStorage cannot be read (%s): kind failed, and the database is not marked done', async (step) => {
    const before = oldData();
    mac.stop = { step, when: 'before' };
    expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'failed', canRestore: false } });
    expect(oldData()).toEqual(before);
    expect(mac.items.has(MARKER)).toBe(false);
    if (existsSync(mac.file)) expect(await mac.meta('migration')).toBeNull();
    mac.stop = null;
    expect(dataOf(await mac.start()).links).toHaveLength(3);
  });

  it('localStorage cannot be read when the file is missing: kind failed, so that starting over is not offered on a guess', async () => {
    await lose();
    mac.stop = { step: 'read', when: 'before' };
    expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'failed', path: mac.file } });
  });
});

/** A new file gets one batch for each schema version; the batch with the rows is the next one. */
const ROWS = SCHEMA_VERSION + 1;

const POINTS = {
  'opening the file': 'select 0',
  'creating the schema': 'batch 1',
  'finishing the schema': `batch ${SCHEMA_VERSION}`,
  'reading the old data': 'read',
  'writing the rows': `batch ${ROWS}`,
  'reading the counts back': `select ${ROWS}`,
  'marking it done': `batch ${ROWS + 1}`,
  'loading the finished data': `select ${ROWS + 1}`,
  'writing the marker': 'setMarker',
  'removing the old decisions': 'removeTaxman',
  'marking the cleanup done': `batch ${ROWS + 2}`,
};
const cases = Object.entries(POINTS).flatMap(([point, step]) =>
  (['before', 'after'] as const).map((when) => [when, point, step] as const));

describe('interrupted migration', () => {
  it('the steps are the ones the stops are named after', async () => {
    await mac.start();
    const order = mac.steps.filter((s, i) => Object.values(POINTS).includes(s) && mac.steps.indexOf(s) === i);
    expect(order).toEqual(Object.values(POINTS));
  });

  it.each(cases)('continues after stopping %s: %s', async (when, _, step) => {
    const uninterrupted = computer();
    const first = started(await uninterrupted.start());
    const before = oldData();

    mac.stop = { step, when };
    await mac.start();
    expect(mac.steps).toContain(step);
    const done = await mac.withFile(async (db) => (await userVersion(db)) > 0 && (await readMeta(db, 'migration')) === 'done');
    // The old data is untouched until the new is finished, and only the decisions after it.
    expect(oldData().slice(0, 2)).toEqual(before.slice(0, 2));
    if (!done) expect(oldData()).toEqual(before);
    if (!done) expect(mac.items.has(MARKER)).toBe(false);
    // Without the marker a lost file would look like a first launch, so the decisions must still be there to move.
    if (!mac.items.has(MARKER)) expect(oldData()).toEqual(before);

    mac.stop = null;
    const again = await mac.start();
    expect(stripIds(dataOf(again))).toEqual(stripIds(first.store.data));
    expect(started(again).report).toEqual(first.report);
    expect(mac.items.has(TAXMAN)).toBe(false);
    expect(mac.items.has(MARKER)).toBe(true);
    expect(await mac.meta('cleanup')).toBe('done');
  });

  it.each(['writing the marker', 'removing the old decisions', 'marking the cleanup done'] as const)(
    'an error in %s does not keep the app from starting',
    async (point) => {
      mac.stop = { step: POINTS[point], when: 'before' };
      expect(dataOf(await mac.start()).links).toHaveLength(3);
      expect(await mac.meta('cleanup')).toBe('pending');
    },
  );

  describe('stopped after the marker, before the old decisions are removed', () => {
    let before: ReturnType<typeof oldData>;
    beforeEach(async () => {
      before = oldData();
      mac.stop = { step: 'removeTaxman', when: 'before' };
      await mac.start();
      mac.stop = null;
      expect(mac.items.has(MARKER)).toBe(true);
      expect(oldData()).toEqual(before);
    });

    it('the next start finishes the cleanup', async () => {
      expect(dataOf(await mac.start()).links).toHaveLength(3);
      expect(mac.items.has(TAXMAN)).toBe(false);
      expect(await mac.meta('cleanup')).toBe('done');
    });

    it('a file lost at that point is missing, and restore brings the decisions too', async () => {
      mac.close();
      rmSync(mac.file);
      expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'missing', canRestore: true } });
      expect(oldData()).toEqual(before);
      const { taxman: moved, events } = dataOf(await mac.start('restore'));
      expect(moved).toEqual({ version: 1, decisions: { [events[0]!.id]: [assign, resolve] }, mappings: { [events[0]!.id]: mapping } });
      expect(mac.items.has(TAXMAN)).toBe(false);
    });
  });

  it('a marker that cannot be written keeps the old decisions, and the next start tries again', async () => {
    const before = oldData();
    mac.full = true;
    expect(dataOf(await mac.start()).links).toHaveLength(3);
    expect(mac.steps).not.toContain('removeTaxman');
    expect(oldData()).toEqual(before);
    expect(await mac.meta('cleanup')).toBe('pending');
    mac.full = false;
    await mac.start();
    expect(mac.items.has(MARKER)).toBe(true);
    expect(mac.items.has(TAXMAN)).toBe(false);
  });

  it.each(['settings', 'standard_refs', 'events', 'links', 'decisions', 'mappings'])(
    'counts that differ after writing (%s): kind migration, old data untouched, next start tries again',
    async (table) => {
      const before = oldData();
      const normal = mac.tamper;
      mac.tamper = (n, statements) => {
        // The last row of the table never arrives.
        const lost = statements.filter((s) => s.sql.startsWith(`INSERT INTO ${table} `)).at(-1);
        return n === ROWS ? statements.filter((s) => s !== lost) : statements;
      };
      expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'migration', path: mac.file, canRestore: false } });
      expect(oldData()).toEqual(before);
      expect(mac.items.has(MARKER)).toBe(false);
      mac.tamper = normal;
      const data = dataOf(await mac.start());
      expect(data.links).toHaveLength(3);
      expect(data.taxman.decisions).toEqual({ [data.events[0]!.id]: [assign, resolve] });
    },
  );

  it('settings that changed on the way: kind migration', async () => {
    mac.tamper = (_, statements) => statements.map((s) => (s.sql.startsWith('INSERT INTO settings')
      ? { ...s, params: s.params!.map((p) => (typeof p === 'string' ? p.replace('violetti', 'sininen') : p)) } : s));
    expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'migration' } });
  });

  describe('a failed move tells whether there was old data to move', () => {
    const failed = async (choice?: StartChoice) => {
      mac.stop = { step: `batch ${ROWS}`, when: 'after' };
      const r = await mac.start(choice);
      mac.stop = null;
      return r.ok ? null : { kind: r.failure.kind, oldData: r.failure.oldData };
    };

    it('the old settings, links and decisions: yes', async () => {
      expect(await failed()).toEqual({ kind: 'migration', oldData: true });
    });

    it('a first launch: no', async () => {
      mac = computer({});
      expect(await failed()).toEqual({ kind: 'migration', oldData: false });
    });

    it('a fresh start leaves the old data alone: no', async () => {
      mac.items.set(MARKER, '1');
      expect(await failed('fresh')).toEqual({ kind: 'migration', oldData: false });
    });

    it('rows of an earlier move that are the last copy: yes', async () => {
      await failed();
      for (const key of [SETTINGS, LINKS, TAXMAN]) mac.items.delete(key);
      mac.stop = { step: 'batch 1', when: 'before' };
      expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'migration', oldData: true } });
    });
  });

  it('a half-written database is emptied before the next try', async () => {
    mac.stop = { step: `batch ${ROWS}`, when: 'after' };
    expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'migration' } });
    expect((await mac.withFile(loadAll)).links).toHaveLength(3);
    // The old app is used once more, and one of its links is deleted.
    mac.items.set(LINKS, JSON.stringify([oldLink()]));
    mac.stop = null;
    const data = dataOf(await mac.start());
    expect([data.refs.length, data.events.length, data.links.length]).toEqual([1, 1, 1]);
    expect(Object.keys(data.taxman.decisions)).toEqual([data.events[0]!.id]);
  });

  describe('stopped after the rows were written, and then the old data is gone', () => {
    async function stopAndEmpty(choice?: StartChoice): Promise<AppData> {
      mac.stop = { step: `batch ${ROWS}`, when: 'after' };
      expect(await mac.start(choice)).toMatchObject({ ok: false, failure: { kind: 'migration' } });
      mac.stop = null;
      for (const key of [SETTINGS, LINKS, TAXMAN]) mac.items.delete(key);
      return mac.withFile(loadAll);
    }

    it('the rows may be the last copy: they are kept, and the report is given', async () => {
      const report = started(await computer().start()).report;
      const written = await stopAndEmpty();
      expect(written.links).toHaveLength(3);
      const r = started(await mac.start());
      expect(r.store.data).toEqual(written);
      expect(r.report).toEqual(report);
      expect(await mac.meta('migration')).toBe('done');
      expect(await mac.meta('cleanup')).toBe('done');
      expect(mac.items.has(MARKER)).toBe(true);
      expect(started(await mac.start()).report).toEqual(report);
    });

    it.each(['before', 'after'] as const)('stopped once more %s marking it done: still the same data', async (when) => {
      const written = await stopAndEmpty();
      mac.stop = { step: 'batch 1', when };
      expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'migration' } });
      mac.stop = null;
      const r = started(await mac.start());
      expect(r.store.data).toEqual(written);
      expect(r.report).not.toBeNull();
    });

    it('a row that cannot be read is a failure, and the file is not changed', async () => {
      await stopAndEmpty();
      await mac.withFile((db) => db.batch([{ sql: "UPDATE settings SET json = '{'" }]));
      const bytes = mac.bytes();
      expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'failed', path: mac.file } });
      expect(mac.bytes()).toBe(bytes);
      expect(mac.items.has(MARKER)).toBe(false);
    });

    it('restore keeps them too, and fresh starts empty as asked', async () => {
      await lose();
      const written = await stopAndEmpty('restore');
      expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'missing' } });
      expect(dataOf(await mac.start('restore'))).toEqual(written);

      mac = computer();
      await lose();
      await stopAndEmpty('restore');
      const r = started(await mac.start('fresh'));
      expect(r.store.data).toEqual(emptyData());
      expect(r.report).toBeNull();
    });
  });

  it('a first launch stopped after the row batch is still a first launch', async () => {
    mac = computer({});
    mac.stop = { step: `batch ${ROWS}`, when: 'after' };
    expect((await mac.start()).ok).toBe(false);
    expect(await mac.meta('migration')).toBe('pending');
    mac.stop = null;
    const r = started(await mac.start());
    expect(r.store.data).toEqual(emptyData());
    expect(r.report).toBeNull();
    expect(await mac.meta('migration')).toBe('done');
  });

  it('old text that had to be repaired does not stop the move', async () => {
    const half = '\ud83c';
    const name = `Esimerkkiyhdistys${half} ry`;
    mac = computer({
      [SETTINGS]: { ...settings, organisation: { ...settings.organisation, name } },
      // The ids are the same after the repair.
      [LINKS]: [oldLink({ id: 'a\ud83c', event: `Sitsit${half}` }), oldLink({ id: 'a\ud83d', event: `Sitsit${half}` })],
      [TAXMAN]: taxman(
        { '1834': [{ ...assign, registrantId: half }, { ...resolve, note: half }] },
        { '1834': { ...mapping, prices: { [half]: { [half]: 1500 } }, suggested: { [half]: [half] } } },
      ),
    });
    const r = started(await mac.start());
    expect(r.report).toMatchObject({ events: 1, links: 2, skipped: 0 });
    expect(new Set(r.store.data.links.map((l) => l.id)).size).toBe(2);
    expect(r.store.data.events[0]!.name).toBe('Sitsit\ufffd');
    expect(dataOf(await mac.start())).toEqual(r.store.data);
  });

  it('old data that is not JSON is moved as lost, and the app starts', async () => {
    for (const key of [SETTINGS, LINKS, TAXMAN]) mac.items.set(key, '{"Testi Asiakas');
    const r = started(await mac.start());
    expect(r.store.data).toEqual(emptyData());
    expect(r.report).toMatchObject({ skipped: 2, skippedUnnamed: 2, settingsLost: true });
  });
});

describe('the report', () => {
  const withSkipped = { ...OLD, [LINKS]: [oldLink(), oldLink({ id: 'l2', reference: '1847', url: 5 })] };

  it('with the names of the skipped vakioviitteet, is given on every start until it is acknowledged', async () => {
    mac = computer(withSkipped);
    const report = { refs: 1, events: 1, links: 1, skipped: 1, skippedRefs: ['1847'], skippedUnnamed: 0, settingsLost: false };
    expect(started(await mac.start()).report).toEqual(report);
    expect(started(await mac.start()).report).toEqual(report);
    const third = started(await mac.start());
    expect(third.report).toEqual(report);
    third.reportShown();
    await third.store.saves.idle();
    expect(started(await mac.start()).report).toBeNull();
    expect(await mac.meta('report')).toBeNull();
    expect(await mac.meta('migration')).toBe('done');
  });

  it('comes back when the acknowledgement could not be written', async () => {
    const r = started(await mac.start());
    mac.close();
    expect(() => r.reportShown()).not.toThrow();
    await r.store.saves.idle();
    expect(r.store.saves.status).toBe('failed');
    expect(started(await mac.start()).report).toEqual(r.report);
  });

  it('is acknowledged in order with the changes', async () => {
    const r = started(await mac.start());
    r.store.update({ ...r.store.data, links: [] });
    r.reportShown();
    r.store.update({ ...r.store.data, settings: null });
    await r.store.saves.idle();
    const next = started(await mac.start());
    expect(next.report).toBeNull();
    expect(next.store.data).toEqual(r.store.data);
  });

  it.each(['{', 'null', '[]', '{"refs":1}', '{"refs":1,"events":1,"links":1,"skipped":1,"skippedUnnamed":0,"skippedRefs":[5],"settingsLost":false}'])(
    'that cannot be read does not keep the app from starting: %s',
    async (json) => {
      const first = dataOf(await mac.start());
      await mac.withFile((db) => db.batch([metaStatement('report', json)]));
      const r = started(await mac.start());
      expect(r.report).toBeNull();
      expect(r.store.data).toEqual(first);
    },
  );
});

describe('choices after a missing database', () => {
  it.each([
    ['both', OLD, true],
    ['settings', { [SETTINGS]: settings }, true],
    ['links', { [LINKS]: [oldLink()] }, true],
    ['only decisions', { [TAXMAN]: OLD[TAXMAN] }, false],
    ['nothing', {}, false],
  ])('canRestore is true only when old settings or links exist: %s', async (_, old, canRestore) => {
    mac = computer(old);
    mac.items.set(MARKER, '1');
    expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'missing', canRestore } });
  });

  it('restore: migrates settings and links; there are no decisions', async () => {
    await lose();
    const r = started(await mac.start('restore'));
    expect(r.report).toMatchObject({ refs: 1, events: 1, links: 3, skipped: 0 });
    expect(r.store.data.settings).toEqual(settings);
    expect(r.store.data.taxman).toEqual(emptyData().taxman);
    expect(dataOf(await mac.start())).toEqual(r.store.data);
  });

  it('fresh: starts empty although old settings exist, and keeps the old copy', async () => {
    await lose();
    const before = oldData();
    const r = started(await mac.start('fresh'));
    expect(r.store.data).toEqual(emptyData());
    expect(r.report).toBeNull();
    expect(oldData()).toEqual(before);
    expect(dataOf(await mac.start())).toEqual(emptyData());
  });

  it('fresh does not remove old decisions that this database never moved', async () => {
    mac.items.set(MARKER, '1');
    const before = oldData();
    started(await mac.start('fresh'));
    started(await mac.start());
    expect(before[2]).toBeDefined();
    expect(oldData()).toEqual(before);
  });

  it.each(['batch 1', `batch ${ROWS}`, `select ${ROWS}`, `batch ${ROWS + 1}`])('interrupted fresh start (%s): still missing on the next start, with the same choices', async (step) => {
    await lose();
    const before = oldData();
    mac.stop = { step, when: 'before' };
    expect((await mac.start('fresh')).ok).toBe(false);
    mac.stop = null;
    expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'missing', canRestore: true } });
    expect(oldData()).toEqual(before);
    expect(dataOf(await mac.start('restore')).links).toHaveLength(3);
  });

  it('interrupted restore: still missing on the next start, and it can be done again', async () => {
    await lose();
    mac.stop = { step: `batch ${ROWS}`, when: 'after' };
    expect(await mac.start('restore')).toMatchObject({ ok: false, failure: { kind: 'migration' } });
    mac.stop = null;
    expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'missing', canRestore: true } });
    expect(dataOf(await mac.start('restore')).links).toHaveLength(3);
  });

  it.each(['restore', 'fresh'] as const)('%s never touches a finished database', async (choice) => {
    const first = started(await mac.start());
    first.store.update({ ...first.store.data, links: [] });
    await first.store.saves.idle();
    const backup = `${mac.file}-backup`;
    mac.close();
    copyFileSync(mac.file, backup);
    rmSync(mac.file);
    expect(await mac.start()).toMatchObject({ ok: false, failure: { kind: 'missing' } });
    // The file came back before the button was pressed.
    copyFileSync(backup, mac.file);
    const bytes = mac.bytes();
    expect(dataOf(await mac.start(choice))).toEqual(first.store.data);
    expect(mac.bytes()).toBe(bytes);
  });
});

describe('browserLegacy', () => {
  const storage = (items: Record<string, string>) => ({ getItem: (key: string) => items[key] ?? null }) as Storage;

  it('tells a missing key from one that is not JSON', () => {
    expect(browserLegacy(storage({ [SETTINGS]: '{', [LINKS]: 'null' })).read())
      .toEqual({ settings: UNREADABLE, links: null, taxman: undefined });
  });

  it('passes on an error of the storage itself', () => {
    const broken = { getItem: () => { throw new Error('blocked'); } } as unknown as Storage;
    expect(() => browserLegacy(broken).read()).toThrow('blocked');
    expect(() => browserLegacy(broken).hasMarker()).toThrow('blocked');
  });
});
