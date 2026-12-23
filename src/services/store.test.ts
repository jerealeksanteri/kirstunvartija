import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BOOKKEEPING } from '../domain/bookkeeping/settings';
import { emptyData, type AppData } from '../domain/data';
import { parseSettings, toSettingsFile, validateSettings } from '../domain/settings';
import { defaultTaxman } from '../domain/taxman/settings';
import { mergeCatalogue, parseCatalogue } from '../domain/transfer';
import { openNodeDb } from './db/node';
import { loadAll } from './db/read';
import { upgradeSchema } from './db/schema';
import type { Statement } from './db/types';
import { createStore } from './store';

const ref = { reference: '1834', name: 'Sitsit', archived: false };
const event = { id: 'e26', reference: '1834', name: 'Sitsit 2026', start: '2026-10-01', due: '', status: 'unchecked' as const };

const before: AppData = {
  ...emptyData(),
  refs: [ref],
  events: [event],
  taxman: { version: 1, decisions: { e26: [{ type: 'assign', paymentId: 'p1', registrantId: 'r1' }] }, mappings: {} },
};

const failing = async () => {
  throw new Error('disk full');
};

const logged = vi.fn();
beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(logged));
afterEach(() => {
  vi.restoreAllMocks();
  logged.mockReset();
});

describe('createStore', () => {
  it('memory changes at once even when writing fails', async () => {
    const store = createStore(emptyData(), failing);
    let seen: AppData | undefined;
    store.onChange(() => (seen = store.data));
    store.update(before);
    expect(store.data).toBe(before);
    expect(seen).toBe(before);
    await store.saves.idle();
    expect(store.saves.status).toBe('failed');
    expect(store.data).toBe(before);
  });

  it('one update is one batch', async () => {
    const batches: (readonly Statement[])[] = [];
    const store = createStore(before, async (statements) => void batches.push(statements));
    store.update({
      ...before,
      events: [{ ...event, status: 'checked' }],
      taxman: { ...before.taxman, decisions: {} },
      used: [{ paymentId: 'mp#abc', eventId: 'e26' }],
    });
    await store.saves.idle();
    expect(batches).toHaveLength(1);
    expect(batches[0]!.map((s) => s.sql.split(' ', 3).join(' '))).toEqual([
      'DELETE FROM decisions',
      'INSERT INTO events',
      'INSERT INTO used_payments',
    ]);
  });

  it('an imported file is one batch, and the database equals memory', async () => {
    const salesPoints = [{ id: 'sp1', label: 'Tapahtumat', number: '12345' }];
    const { settings } = validateSettings({
      organisation: { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: '' },
      salesPoints, accent: 'violetti', template: null, bookkeeping: DEFAULT_BOOKKEEPING, taxman: defaultTaxman(salesPoints),
    });
    const link = {
      id: 'l1', eventId: 'other', reference: null, label: '', due: '', url: 'https://mobilepay.fi/?phone=12345&amount=15',
      phone: '12345', amountCents: 1500, lock: true, savedAt: 1,
    };
    const file: unknown = JSON.parse(JSON.stringify(toSettingsFile(settings!, {
      refs: [{ ...ref, name: 'Sits\ud800it' }, { ...ref, reference: '1847' }],
      events: [{ ...event, id: 'other' }, { ...event, id: 'bad', start: '2026-02-30' }, { ...event, id: 'e27', start: '2027-10-01' }],
      links: [
        link, link, { ...link, id: 'l2', eventId: 'bad' }, { ...link, id: 'l3', eventId: 'e27' },
        { ...link, id: 'l4', eventId: null, reference: '1847', label: 'Maksu\udc00' },
      ],
    })));
    const imported = validateSettings(parseSettings(file)!).settings;

    // On the first launch, and beside the same event with another id.
    for (const [here, links] of [[emptyData(), [['l1', 'other'], ['l3', 'e27'], ['l4', null]]], [before, [['l1', 'e26'], ['l3', 'e27'], ['l4', null]]]] as const) {
      const db = openNodeDb();
      await upgradeSchema(db);
      let batches = 0;
      const store = createStore(emptyData(), (statements) => {
        batches++;
        return db.batch(statements);
      });
      store.update(here);
      await store.saves.idle();
      batches = 0;
      store.update({ ...mergeCatalogue(store.data, parseCatalogue(file)!.catalogue).data, settings: imported });
      await store.saves.idle();
      expect(batches).toBe(1);
      expect(store.saves.status).toBe('saved');
      expect(store.data.links.map((l) => [l.id, l.eventId])).toEqual(links);
      expect(await loadAll(db)).toEqual(store.data);
      db.close();
    }
  });

  it('after a failure and a retry the database equals memory', async () => {
    const db = openNodeDb();
    await upgradeSchema(db);
    let failures = 2;
    const store = createStore(emptyData(), async (statements) => {
      if (failures-- > 0) throw new Error('disk full');
      await db.batch(statements);
    });
    store.update(before);
    store.update({ ...store.data, events: [{ ...event, status: 'checked' }], used: [{ paymentId: 'mp#abc', eventId: 'e26' }] });
    store.update({ ...store.data, taxman: { ...store.data.taxman, decisions: {} } });
    await store.saves.idle();
    store.saves.retry();
    await store.saves.idle();
    expect(store.saves.status).toBe('failed');
    store.saves.retry();
    await store.saves.idle();
    expect(store.saves.status).toBe('saved');
    expect(await loadAll(db)).toEqual(store.data);
    db.close();
  });

  it('an update without changes writes nothing', async () => {
    let writes = 0;
    const store = createStore(before, async () => void writes++);
    store.update(structuredClone(before));
    await store.saves.idle();
    expect(writes).toBe(0);
    expect(store.saves.status).toBe('saved');
  });

  it('a change listener may update again, and the batches stay in order', async () => {
    const db = openNodeDb();
    await upgradeSchema(db);
    const store = createStore(emptyData(), (statements) => db.batch(statements));
    store.onChange(() => {
      if (store.data.events[0]?.status === 'unchecked') {
        store.update({ ...store.data, events: [{ ...event, status: 'checked' }] });
      }
    });
    store.update(before);
    await store.saves.idle();
    expect(store.saves.status).toBe('saved');
    expect(await loadAll(db)).toEqual(store.data);
    db.close();
  });

  it('a change listener that throws stops neither the update nor the other listeners', async () => {
    let writes = 0;
    const store = createStore(emptyData(), async () => void writes++);
    const broken = new Error('render failed');
    store.onChange(() => {
      throw broken;
    });
    let heard = 0;
    store.onChange(() => void heard++);
    expect(() => store.update(before)).not.toThrow();
    await store.saves.idle();
    expect([heard, writes]).toEqual([1, 1]);
    expect(logged.mock.calls).toEqual([[broken]]);
  });

  it('memory stays when the difference cannot be computed', () => {
    let writes = 0;
    const store = createStore(before, async () => void writes++);
    const broken = { ...before, refs: null as unknown as AppData['refs'] };
    expect(() => store.update(broken)).toThrow();
    expect(store.data).toBe(before);
    expect(writes).toBe(0);
  });
});
