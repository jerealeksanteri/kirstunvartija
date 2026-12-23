import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyData, type AppData } from '../domain/data';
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
