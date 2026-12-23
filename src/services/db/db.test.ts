import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_BOOKKEEPING } from '../../domain/bookkeeping/settings';
import { emptyData, type AppData } from '../../domain/data';
import { migrateLegacy, UNREADABLE } from '../../domain/legacy/migrate';
import { validateSettings } from '../../domain/settings';
import { defaultTaxman } from '../../domain/taxman/settings';
import { openNodeDb } from './node';
import { loadAll, readMeta } from './read';
import { MIGRATIONS, SCHEMA_VERSION, upgradeSchema, userVersion } from './schema';
import type { Statement } from './types';
import { clearStatements, diffStatements, metaStatement } from './write';

const salesPoints = [{ id: 'sp1', label: 'Tapahtumat', number: '12345' }];
const settings = validateSettings({
  organisation: { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: '' },
  salesPoints,
  accent: 'violetti',
  template: null,
  bookkeeping: DEFAULT_BOOKKEEPING,
  taxman: defaultTaxman(salesPoints),
}).settings!;

const link = (id: string, over: Partial<AppData['links'][number]>): AppData['links'][number] => ({
  id,
  eventId: null,
  reference: null,
  label: '',
  due: '',
  url: `https://example.com/${id}`,
  phone: '12345',
  amountCents: 1500,
  lock: true,
  savedAt: 1,
  ...over,
});

/** In the order loadAll returns it. */
const full: AppData = {
  settings,
  refs: [
    { reference: '1834', name: 'Sitsit', archived: false },
    { reference: '1847', name: 'Jäsenmaksut', archived: true },
  ],
  events: [
    { id: 'e26', reference: '1834', name: 'Sitsit 2026', start: '2026-10-01', due: '2026-11-01', status: 'checked' },
    { id: 'e27', reference: '1834', name: 'Sitsit 2027', start: '2027-10-01', due: '', status: 'unchecked' },
  ],
  links: [
    link('l4', { label: 'Lahjoitus', savedAt: 40, lock: false }),
    link('l3', { reference: '1847', label: 'Jäsenmaksu', due: '2026-09-30', savedAt: 30 }),
    link('l2', { eventId: 'e27', savedAt: 20 }),
    link('l1', { eventId: 'e26', savedAt: 10 }),
  ],
  taxman: {
    version: 1,
    decisions: {
      e27: [
        { type: 'assign', paymentId: 'p1', registrantId: 'r1' },
        { type: 'resolveRegistrant', registrantId: 'r2', note: 'Maksoi käteisellä' },
      ],
    },
    mappings: {
      e27: { roles: { Sähköposti: 'email', Hinta: 'price' }, prices: { Hinta: { Jäsen: 1500, Muu: 2000 } }, pricesConfirmed: false, suggested: { Hinta: ['Jäsen'] } },
    },
  },
  used: [{ paymentId: 'mp#abc', eventId: 'e26' }],
  debts: [
    {
      id: 'd1', eventId: 'e26', registrantId: 'matti@example.com', name: 'Matti Meikäläinen', email: 'matti@example.com',
      amountCents: 1500, note: 'lupasi maksaa', created: '2027-01-02',
      contacts: [{ date: '2027-01-03', type: 'reminder' }, { date: '2027-01-12', type: 'collection' }],
    },
  ],
};

let db: ReturnType<typeof openNodeDb>;

beforeEach(async () => {
  db = openNodeDb();
  await upgradeSchema(db);
});
afterEach(() => db.close());

const write = () => db.batch(diffStatements(emptyData(), full));

/** Writes `full`, then the change to `next`, and checks that it reads back. */
async function changeTo(next: AppData): Promise<void> {
  await write();
  await db.batch(diffStatements(full, next));
  expect(await loadAll(db)).toEqual(next);
}

describe('reading and writing', () => {
  it('gives back exactly what was written', async () => {
    await write();
    expect(await loadAll(db)).toEqual(full);
  });

  it('gives an empty database as empty data', async () => {
    expect(await loadAll(db)).toEqual(emptyData());
  });

  it('writes only what changed', () => {
    const next = { ...full, refs: full.refs.map((r) => (r.reference === '1834' ? { ...r, name: 'Uusi' } : r)) };
    expect(diffStatements(full, next)).toHaveLength(1);
    expect(diffStatements(full, full)).toEqual([]);
  });

  it('renaming an event keeps its links, decisions, mapping and used payments', async () => {
    await changeTo({ ...full, events: full.events.map((e) => ({ ...e, name: `${e.name} (uusi)` })) });
  });

  it('deleting an event deletes everything under it', async () => {
    await write();
    await db.batch(['e26', 'e27'].map((id) => ({ sql: 'DELETE FROM events WHERE id = ?', params: [id] })));
    const d = await loadAll(db);
    expect(d.links.map((l) => l.id)).toEqual(['l4', 'l3']);
    expect(d.used).toEqual([]);
    expect(d.taxman).toEqual(emptyData().taxman);
  });

  it('writes the removal of an event, a reference and the settings', async () => {
    await changeTo({
      ...full,
      settings: null,
      refs: full.refs.filter((r) => r.reference !== '1847'),
      events: full.events.filter((e) => e.id !== 'e27'),
      links: full.links.filter((l) => l.id === 'l4' || l.id === 'l1'),
      taxman: emptyData().taxman,
    });
  });

  // The events stay, so no cascade can do these deletes for us.
  it('writes the removal of used payments, decisions and mappings, and a changed setting', async () => {
    await changeTo({ ...full, settings: { ...settings, accent: 'sininen' }, used: [], taxman: emptyData().taxman });
  });

  it('moves an event and a direct link to a new reference and removes the old one', async () => {
    await changeTo({
      ...full,
      refs: [full.refs[1]!, { reference: '2011', name: 'Sitsit', archived: false }],
      events: full.events.map((e) => ({ ...e, reference: '2011' })),
      links: full.links.map((l) => (l.reference === null ? l : { ...l, reference: '2011' })),
    });
  });

  it('keeps a link that moves off a deleted event', async () => {
    await changeTo({
      ...full,
      events: full.events.filter((e) => e.id !== 'e26'),
      links: full.links.map((l) => (l.id === 'l1' ? { ...l, eventId: 'e27' } : l)),
      used: [],
      debts: [],
    });
  });

  it('a decision list is replaced as a whole and keeps its order', async () => {
    const decisions = [full.taxman.decisions.e27![1]!, { type: 'reject', paymentId: 'p2', registrantId: 'r3' }] as const;
    await changeTo({ ...full, taxman: { ...full.taxman, decisions: { e27: decisions } } });
  });

  it('a removed case leaves nothing in its tables', async () => {
    await changeTo({ ...full, debts: [] });
    for (const t of ['debts', 'debt_contacts']) expect(await db.select(`SELECT * FROM ${t}`)).toEqual([]);
  });

  it.each([
    'UPDATE debts SET amount_cents = 0',
    "UPDATE debt_contacts SET type = 'phone'",
  ])('the database refuses %s', async (sql) => {
    await write();
    await expect(db.batch([{ sql }])).rejects.toThrow();
  });

  it('empties every table', async () => {
    await write();
    await db.batch([metaStatement('a', '1'), ...clearStatements()]);
    expect(await loadAll(db)).toEqual(emptyData());
    expect(await readMeta(db, 'a')).toBeNull();
  });

  it('stores, replaces and deletes a meta value', async () => {
    await db.batch([metaStatement('a', '1')]);
    await db.batch([metaStatement('a', '2')]);
    expect(await readMeta(db, 'a')).toBe('2');
    await db.batch([metaStatement('a', null)]);
    expect(await readMeta(db, 'a')).toBeNull();
  });

  it('refuses a link that belongs to both an event and a reference', async () => {
    await write();
    const links = full.links.map((l) => (l.id === 'l1' ? { ...l, reference: '1847' } : l));
    await expect(db.batch(diffStatements(full, { ...full, links }))).rejects.toThrow(/CHECK/);
  });
});

/** The reply to a commit can be lost, and then the queue writes the same batch again. */
describe('a batch that runs twice', () => {
  async function twice(prev: AppData, next: AppData): Promise<void> {
    const batch = diffStatements(prev, next);
    await db.batch(batch);
    await db.batch(batch);
    expect(await loadAll(db)).toEqual(next);
  }

  it('writes the first data', async () => {
    await twice(emptyData(), full);
  });

  it('changes, adds and removes something in every table', async () => {
    await write();
    const [first, second] = full.taxman.decisions.e27!;
    const d2 = {
      ...full.debts[0]!, id: 'd2', eventId: 'e27', registrantId: 'testi@example.com', name: 'Testi Asiakas',
      email: 'testi@example.com', contacts: [{ date: '2027-01-04', type: 'other' }],
    } as const;
    const prev: AppData = {
      ...full,
      debts: [...full.debts, d2],
      used: [...full.used, { paymentId: 'mp#old', eventId: 'e27' }],
      taxman: {
        version: 1,
        decisions: { ...full.taxman.decisions, e26: [first!] },
        mappings: { ...full.taxman.mappings, e26: full.taxman.mappings.e27! },
      },
    };
    await db.batch(diffStatements(full, prev));
    const e28 = { id: 'e28', reference: '2011', name: 'Vuosijuhla', start: '2027-02-01', due: '', status: 'unchecked' } as const;
    await twice(prev, {
      settings: { ...settings, accent: 'sininen' },
      // 1847 goes, 1834 changes, 2011 comes.
      refs: [{ ...full.refs[0]!, name: 'Uusi' }, { reference: '2011', name: 'Juhlat', archived: false }],
      // e26 goes, e27 changes, e28 comes.
      events: [{ ...full.events[1]!, name: 'Sitsit' }, e28],
      // l1 and l3 go, l2 changes, l5 comes.
      links: [link('l5', { eventId: 'e28', savedAt: 50 }), full.links[0]!, { ...full.links[2]!, amountCents: 2000 }],
      taxman: {
        version: 1,
        decisions: { e27: [second!], e28: [first!] },
        mappings: {
          e27: { ...full.taxman.mappings.e27!, pricesConfirmed: true },
          e28: full.taxman.mappings.e27!,
        },
      },
      used: [{ paymentId: 'mp#new', eventId: 'e28' }],
      // d1 goes with its event, d2 changes, d3 comes.
      debts: [
        { ...d2, note: 'soitettu', contacts: [{ date: '2027-01-05', type: 'reminder' }, { date: '2027-01-20', type: 'collection' }] },
        { ...full.debts[0]!, id: 'd3', eventId: 'e28' },
      ],
    });
  });
});

describe('migrated data', () => {
  const old = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    url: `https://example.com/${id}`,
    phone: '12345',
    amount: 15,
    reference: '1834',
    event: 'Sitsit',
    due: '2026-11-30',
    savedAt: 1,
    ...over,
  });
  const decision = { type: 'resolvePayment', paymentId: 'p1', note: '' };
  // Stored before the price confirmation existed.
  const mapping = { roles: { Hinta: 'price' }, prices: { Hinta: { Jäsen: 1500, '': 0 } } };

  it('is accepted by the database and reads back the same, whatever the old rows held', async () => {
    let n = 0;
    const { data } = migrateLegacy(
      {
        settings,
        links: [
          old('a', { savedAt: 1.5, amount: 12.34 }),
          old('a', { event: 'Vanha nimi', savedAt: 1e300, start: undefined }),
          old('', { amount: 1e300 }),
          old('b', { url: 5 }),
          old('c', { reference: '01847', event: '', due: '', status: 'checked' }),
          old('d', { reference: '', due: 'pian' }),
          old('e', { reference: '1235', savedAt: -5, due: '2026-99-99' }),
          null,
        ],
        taxman: {
          version: 1,
          decisions: { '1834': [decision, { type: 'nope' }], '01834': [decision], '1847': [decision], '1850': [decision] },
          mappings: { '1834': mapping, '01834': mapping, '1235': 'x' },
        },
      },
      () => `new${++n}`,
    );
    expect(data.events).toHaveLength(2);
    await db.batch(diffStatements(emptyData(), data));
    expect(await loadAll(db)).toEqual(data);
  });

  it('of unreadable old keys is empty and can be written', async () => {
    const { data } = migrateLegacy({ settings: UNREADABLE, links: UNREADABLE, taxman: UNREADABLE }, () => 'new');
    await db.batch(diffStatements(emptyData(), data));
    expect(await loadAll(db)).toEqual(emptyData());
  });
});

/** JSON.parse accepts half of an emoji, but the Rust bridge refuses it, and with it the whole batch. */
describe('text with an unpaired surrogate', () => {
  const half = 'A\ud83c';
  const fixed = 'A\ufffd';
  const damaged: AppData = {
    ...emptyData(),
    refs: [{ reference: '1834', name: 'Sitsit 🎉', archived: false }],
    events: [{ id: half, reference: '1834', name: half, start: '', due: '2026-11-30', status: 'unchecked' }],
    links: [link(half, { eventId: half, url: half })],
    taxman: { version: 1, decisions: { [half]: [{ type: 'resolvePayment', paymentId: 'p1', note: half }] }, mappings: {} },
  };
  const strings = (statements: readonly Statement[]) =>
    statements.flatMap((s) => s.params ?? []).filter((p): p is string => typeof p === 'string');

  it('is written well formed, and other text as it is', async () => {
    const statements = diffStatements(emptyData(), damaged);
    expect(strings(statements).filter((p) => /\p{Surrogate}/u.test(p))).toEqual([]);
    await db.batch(statements);
    const d = await loadAll(db);
    expect(d.refs[0]!.name).toBe('Sitsit 🎉');
    expect([d.events[0]!.id, d.events[0]!.name, d.links[0]!.id, d.links[0]!.url]).toEqual([fixed, fixed, fixed, fixed]);
    expect(d.taxman.decisions[fixed]).toEqual([{ type: 'resolvePayment', paymentId: 'p1', note: fixed }]);
  });

  it('is deleted by the same key, and well formed in meta', async () => {
    expect(strings(diffStatements(damaged, emptyData()))).toContain(fixed);
    expect(strings(diffStatements(damaged, emptyData())).filter((p) => /\p{Surrogate}/u.test(p))).toEqual([]);
    expect(strings([metaStatement(half, half)])).toEqual([fixed, fixed]);
    expect(strings([metaStatement(half, null)])).toEqual([fixed]);
  });

  it('in the old data can be moved and loaded', async () => {
    const { data } = migrateLegacy(
      {
        settings: undefined,
        links: [{ id: half, url: half, phone: '12345', amount: 15, reference: '1834', event: half, due: '2026-11-30' }],
        taxman: { version: 1, decisions: { '1834': [{ type: 'resolvePayment', paymentId: 'p1', note: half }] }, mappings: {} },
      },
      () => 'new',
    );
    const statements = diffStatements(emptyData(), data);
    expect(strings(statements).filter((p) => /\p{Surrogate}/u.test(p))).toEqual([]);
    await db.batch(statements);
    const d = await loadAll(db);
    expect([d.events[0]!.name, d.links[0]!.url, d.links[0]!.id]).toEqual([fixed, fixed, fixed]);
  });
});

describe('a mapping with any answer as a key', () => {
  it('loads prices for two columns when an answer is called toString', async () => {
    const mappings = { e27: { ...full.taxman.mappings.e27!, prices: { A: { toString: 1500 }, B: { Muu: 2000 } }, suggested: {} } };
    await changeTo({ ...full, taxman: { ...full.taxman, mappings } });
  });
});

describe('rows that cannot be read', () => {
  it.each(['{', '{}'])('stored settings that cannot be read are an error, not a first launch', async (json) => {
    await db.batch([{ sql: 'INSERT INTO settings (id, json) VALUES (1, ?)', params: [json] }]);
    await expect(loadAll(db)).rejects.toThrow();
  });

  it.each<[string, Statement]>([
    ['an unknown decision type', { sql: "UPDATE decisions SET type = 'other' WHERE position = 0" }],
    ['a decision without its payment', { sql: 'UPDATE decisions SET payment_id = NULL WHERE position = 0' }],
    ['a mapping that is not JSON', { sql: "UPDATE mappings SET json = '{'" }],
    ['a mapping that is not a mapping', { sql: "UPDATE mappings SET json = '[]'" }],
    ['a mapping with a damaged role', { sql: 'UPDATE mappings SET json = replace(json, \'"email"\', \'"emial"\')' }],
    ['a mapping with a damaged amount', { sql: "UPDATE mappings SET json = replace(json, '2000', '\"2000\"')" }],
  ])('%s is an error, not a silent loss', async (_, damage) => {
    await write();
    await db.batch([damage]);
    await expect(loadAll(db)).rejects.toThrow();
  });
});

describe('schema', () => {
  it('a failing schema step leaves the version and the earlier data as they were', async () => {
    await write();
    await expect(upgradeSchema(db, [...MIGRATIONS, ['CREATE TABLE extra (a TEXT) STRICT', 'BROKEN']])).rejects.toThrow();
    expect(await userVersion(db)).toBe(SCHEMA_VERSION);
    expect(await loadAll(db)).toEqual(full);
    await expect(db.select('SELECT a FROM extra')).rejects.toThrow();
  });

  it('upgrades a version 1 database without touching its rows', async () => {
    const old = openNodeDb();
    await upgradeSchema(old, MIGRATIONS.slice(0, 1));
    await old.batch(diffStatements(emptyData(), { ...full, debts: [] }));
    await upgradeSchema(old);
    expect(await userVersion(old)).toBe(2);
    expect(await loadAll(old)).toEqual({ ...full, debts: [] });
    old.close();
  });

  it('runs only the missing steps', async () => {
    await upgradeSchema(db);
    await upgradeSchema(db, [...MIGRATIONS, ['CREATE TABLE extra (a TEXT) STRICT']]);
    expect(await userVersion(db)).toBe(SCHEMA_VERSION + 1);
    expect(await db.select('SELECT a FROM extra')).toEqual([]);
  });
});

/** The test adapter must refuse what the Rust bridge refuses, or later tests would pass on SQL the app cannot run. */
describe('openNodeDb', () => {
  it('undoes the whole batch when one statement fails', async () => {
    await expect(db.batch([metaStatement('a', '1'), { sql: 'INSERT INTO nope VALUES (1)' }])).rejects.toThrow();
    expect(await readMeta(db, 'a')).toBeNull();
    await db.batch([metaStatement('a', '2')]); // no transaction was left open
    expect(await readMeta(db, 'a')).toBe('2');
  });

  it.each<[string, Statement]>([
    ['two statements in one string', { sql: 'DELETE FROM meta; DELETE FROM links' }],
    ['a missing parameter', { sql: 'DELETE FROM meta WHERE key = ?' }],
    ['a statement that returns rows', { sql: 'SELECT 1' }],
  ])('refuses %s in a batch', async (_, statement) => {
    await expect(db.batch([metaStatement('a', '1'), statement])).rejects.toThrow();
    expect(await readMeta(db, 'a')).toBeNull();
  });

  it('refuses to write in select', async () => {
    await db.batch([metaStatement('a', '1')]);
    await expect(db.select('DELETE FROM meta')).rejects.toThrow();
    expect(await readMeta(db, 'a')).toBe('1');
    await db.batch([metaStatement('a', '2')]); // writing still works afterwards
  });

  it('binds whole numbers as integers', async () => {
    expect(await db.select('SELECT typeof(?) AS a, typeof(?) AS b', [1, 1.5])).toEqual([{ a: 'integer', b: 'real' }]);
  });
});
