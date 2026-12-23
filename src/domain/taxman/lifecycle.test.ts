import { describe, expect, it } from 'vitest';
import { emptyData, type AppData } from '../data';
import { both, e26, e27, paid } from './fixtures';
import { markChecked, reopenEvent } from './lifecycle';
import type { TaxPayment } from './payments';
import type { Decision } from './store';

const mapping = { roles: {}, prices: {}, pricesConfirmed: false, suggested: {} };
const dataWith = (decisions: Readonly<Record<string, readonly Decision[]>>): AppData => ({
  ...emptyData(),
  refs: [{ reference: '1834', name: 'Pikkujoulut', archived: false }],
  events: [{ ...e26, status: 'unchecked' }, e27],
  taxman: { version: 1, decisions, mappings: { e26: mapping } },
});

const assign = (p: { id: string }, registrantId: string): Decision => ({ type: 'assign', paymentId: p.id, registrantId });
const resolve = (p: { id: string }): Decision => ({ type: 'resolvePayment', paymentId: p.id, note: 'Palautettu Matille' });

describe('markChecked and reopenEvent', () => {
  it('changes the status and removes the decisions in one step, and nothing else', () => {
    const p = paid('2026-11-05');
    const debts = [{
      id: 'd1', eventId: 'e26', registrantId: 'matti@example.com', name: 'Matti Meikäläinen', email: 'matti@example.com',
      amountCents: 1500, note: '', created: '2027-01-02', contacts: [],
    }];
    const d = { ...dataWith({ e26: [assign(p, 'matti')], e27: [assign({ id: 'x' }, 'liisa')] }), debts };
    const done = markChecked(d, 'e26', new Map([[p.id, 'e26']]));
    expect(done.debts).toBe(d.debts);
    expect(reopenEvent(done, 'e26').debts).toBe(d.debts);
    expect(done).toEqual({
      ...d,
      events: [{ ...e26, status: 'checked' }, e27],
      taxman: { ...d.taxman, decisions: { e27: [assign({ id: 'x' }, 'liisa')] } },
    });
    expect(reopenEvent(done, 'e26').events).toEqual(d.events);
  });

  it("reopening keeps the other events' used payments", () => {
    const used = [{ paymentId: 'a', eventId: 'e26' }, { paymentId: 'b', eventId: 'e27' }];
    expect(reopenEvent({ ...dataWith({}), used }, 'e26').used).toEqual([{ paymentId: 'b', eventId: 'e27' }]);
  });
});

describe('used payments', () => {
  it('Matti pays the 2026 ticket in November 2027', () => {
    const p = paid('2027-11-05');
    const before = both(p, { e26Status: 'unchecked', selected: ['e26'], decisions: { e26: [assign(p, 'matti')] } });
    const done = markChecked(dataWith({ e26: [assign(p, 'matti')] }), 'e26', before.ownEvents);
    expect(done.used).toEqual([{ paymentId: p.id, eventId: 'e26' }]);
    expect(done.taxman.decisions).toEqual({});
    const later = both(p, { e26Status: 'checked', selected: ['e27'], used: done.used });
    expect(later.events[0]!.registrants[0]!.status).toBe('unpaid');
    expect(later.events[0]!.suggestions).toEqual([]);
    expect(later.used).toEqual({ count: 1, eventIds: ['e26'] });
    expect(reopenEvent(done, 'e26')).toMatchObject({ used: [] });
  });

  it("a payment of the event's own is not remembered", () => {
    const p = paid('2026-11-05');
    const { ownEvents } = both(p, { selected: ['e26'] });
    expect(markChecked(dataWith({ e26: [assign(p, 'matti')] }), 'e26', ownEvents).used).toEqual([]);
  });

  it('a payment without a reference, with two references or absent from the files is remembered', () => {
    const none = paid('2026-11-05', { id: 'mp#none', texts: ['kiitos'] });
    const two: TaxPayment = paid('2026-11-06', { texts: ['1834 2045'] });
    const { ownEvents } = both([none, two], { selected: ['e26'] });
    const decisions = { e26: [assign(none, 'matti'), assign(two, 'matti'), assign({ id: 'op#absent' }, 'matti')] };
    expect(markChecked(dataWith(decisions), 'e26', ownEvents).used.map((u) => u.paymentId)).toEqual(['mp#none', two.id, 'op#absent']);
    // Closed without checking: nothing is known about the payments.
    expect(markChecked(dataWith(decisions), 'e26', new Map()).used).toHaveLength(3);
  });

  it('a resolved payment is remembered, a rejected one and a resolved registrant are not', () => {
    const d = dataWith({
      e26: [
        resolve({ id: 'resolved' }),
        { type: 'reject', paymentId: 'rejected', registrantId: 'matti' },
        { type: 'resolveRegistrant', registrantId: 'matti', note: 'Käteinen' },
      ],
    });
    expect(markChecked(d, 'e26', new Map()).used).toEqual([{ paymentId: 'resolved', eventId: 'e26' }]);
  });

  it('a payment also decided in another event is not remembered', () => {
    const [a, b, c] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const d = dataWith({
      e26: [assign(a, 'matti'), resolve(b), assign(c, 'matti')],
      e27: [resolve(a), assign(b, 'matti'), { type: 'reject', paymentId: 'c', registrantId: 'matti' }],
    });
    expect(markChecked(d, 'e26', new Map()).used).toEqual([{ paymentId: 'c', eventId: 'e26' }]);
  });

  it('is remembered once, beside the earlier ones', () => {
    const used = [{ paymentId: 'old', eventId: 'e27' }, { paymentId: 'a', eventId: 'e26' }];
    const d = { ...dataWith({ e26: [assign({ id: 'a' }, 'matti'), resolve({ id: 'a' }), assign({ id: 'b' }, 'matti')] }), used };
    expect(markChecked(d, 'e26', new Map()).used).toEqual([...used, { paymentId: 'b', eventId: 'e26' }]);
  });

  it('stores nothing but the two ids', () => {
    const d = dataWith({ e26: [assign({ id: 'a' }, 'matti@example.com'), resolve({ id: 'b' })] });
    const { used } = markChecked(d, 'e26', new Map());
    expect(used.map((u) => Object.keys(u))).toEqual([['paymentId', 'eventId'], ['paymentId', 'eventId']]);
  });

  it('a decision still wins over a used payment', () => {
    const p = paid('2027-11-05');
    const res = both(p, { selected: ['e27'], used: [{ paymentId: p.id, eventId: 'e26' }], decisions: { e27: [assign(p, 'matti')] } });
    expect(res.events[0]!.registrants[0]).toMatchObject({ status: 'paid', payments: [{ how: 'decision' }] });
    expect(res.used).toEqual({ count: 0, eventIds: [] });
  });

  it('leaves the run whatever its reference is, and is not among the rejected ones', () => {
    const p = paid('2027-11-05', { texts: ['kiitos'] });
    const o = { selected: ['e27'], decisions: { e27: [{ type: 'reject', paymentId: p.id, registrantId: 'matti' }] } } as const;
    expect(both(p, o).unmatchedNoRef).toEqual([p]);
    const res = both(p, { ...o, used: [{ paymentId: p.id, eventId: 'e26' }] });
    expect(res).toMatchObject({ unmatchedNoRef: [], otherEventPayments: 0, used: { count: 1, eventIds: ['e26'] } });
    expect(res.events[0]).toMatchObject({ suggestions: [], rejected: [] });
  });
});
