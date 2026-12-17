import { describe, expect, it } from 'vitest';
import type { TaxEvent } from './events';
import { payment, registrant, taxEvent } from './fixtures';
import { amountStatus, matchEvents, type EventResult, type MatchInput } from './match';
import type { TaxPayment } from './payments';
import type { Registrant } from './registrations';

const EVENT = taxEvent();

function input(
  registrants: readonly Registrant[] | null,
  payments: readonly TaxPayment[],
  overrides: { event?: TaxEvent; notReadyReason?: string | null; knownRefs?: string[] } = {},
): MatchInput {
  return {
    events: [{ event: overrides.event ?? EVENT, registrants, notReadyReason: overrides.notReadyReason ?? null }],
    payments,
    knownRefs: new Set(overrides.knownRefs ?? ['1834', '2045']),
    eventSalesPoint: '12345',
    today: '2026-12-17',
    decisions: {},
  };
}

const run = (registrants: readonly Registrant[] | null, payments: readonly TaxPayment[]): EventResult =>
  matchEvents(input(registrants, payments)).events[0]!;

const auto = (r: EventResult, id: string) =>
  r.registrants.find((x) => x.registrant.id === id)!.payments.map((p) => [p.payment.id, p.how]);

const matti = registrant({ id: 'matti', row: 2, displayName: 'Matti Meikäläinen' });

describe('amountStatus', () => {
  it('paid when the sum equals the expected amount', () => {
    expect(amountStatus(1500, [1500], [1500])).toEqual({ status: 'paid', message: null });
  });
  it('short with the missing amount', () => {
    expect(amountStatus(2000, [1500], [1500, 2000])).toEqual({
      status: 'short',
      message: 'Maksettu 15,00 € / odotettu 20,00 € – puuttuu 5,00 €.',
    });
  });
  it('double when two payments make a multiple', () => {
    expect(amountStatus(1500, [1500, 1500], [1500])).toEqual({
      status: 'double',
      message: 'Maksettu kahdesti – palauta ylimääräinen maksu.',
    });
  });
  it('multiple when one payment is a multiple of a price', () => {
    expect(amountStatus(1500, [3000], [1500])).toEqual({
      status: 'multiple',
      message: 'Maksu on 30,00 € – maksoiko useammasta lipusta?',
    });
  });
  it('over otherwise', () => {
    expect(amountStatus(1500, [1700], [1500])).toEqual({ status: 'over', message: 'Maksettu 17,00 €, odotettu 15,00 €.' });
  });
  it('unchecked without an expected amount', () => {
    expect(amountStatus(null, [1500], [1500, 2000])).toEqual({ status: 'unchecked', message: null });
  });
  it('unpaid without payments', () => {
    expect(amountStatus(1500, [], [1500])).toEqual({ status: 'unpaid', message: null });
    expect(amountStatus(null, [], [1500])).toEqual({ status: 'unpaid', message: null });
  });
  it('a refund nets out', () => {
    expect(amountStatus(1500, [1500, -1500, 1500], [1500])).toEqual({ status: 'paid', message: null });
  });
});

describe('matchEvents, stage 1', () => {
  it('a certain payment with the event reference is assigned automatically', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const r = run([matti], [p]);
    expect(r.ready).toBe(true);
    expect(auto(r, 'matti')).toEqual([['mp:sale:1', 'auto']]);
    expect(r.registrants[0]).toMatchObject({ paidCents: 1500, status: 'paid', message: null, note: null });
    expect(r.suggestions).toEqual([]);
    expect(r.unregistered).toEqual([]);
  });

  it('a likely match is a suggestion', () => {
    const jere = registrant({ id: 'jere', displayName: 'Jere Testinen' });
    const p = payment({ id: 'mp:sale:1', payerName: 'Jeremias Testinen', texts: ['1834'] });
    const r = run([jere], [p]);
    expect(auto(r, 'jere')).toEqual([]);
    expect(r.registrants[0]!.status).toBe('unpaid');
    expect(r.suggestions).toEqual([{ payment: p, tier: 'likely', candidates: ['jere'], reason: null, crossFrom: null }]);
  });

  it('a certain match through the message name', () => {
    const liisa = registrant({ id: 'liisa', displayName: 'Liisa Virtanen' });
    const p = payment({ id: 'mp:sale:1', payerName: 'Pekka Virtanen', texts: ['1834 Liisa Virtanen'] });
    const r = run([liisa], [p]);
    expect(auto(r, 'liisa')).toEqual([['mp:sale:1', 'auto']]);
    expect(r.suggestions).toEqual([]);
  });

  it('a certain match through the payer name column', () => {
    const child = registrant({ id: 'child', displayName: 'Liisa Virtanen', payerSources: [['pekka', 'virtanen']] });
    const p = payment({ id: 'mp:sale:1', payerName: 'Pekka Virtanen', texts: ['1834'] });
    expect(auto(run([child], [p]), 'child')).toEqual([['mp:sale:1', 'auto']]);
  });

  it('the payer name column is not compared with the message', () => {
    const child = registrant({ id: 'child', displayName: 'Liisa Virtanen', payerSources: [['pekka', 'virtanen']] });
    const p = payment({ id: 'mp:sale:1', payerName: 'Testi Asiakas', texts: ['1834 Pekka Virtanen'] });
    const r = run([child], [p]);
    expect(auto(r, 'child')).toEqual([]);
    expect(r.suggestions.map((s) => s.tier)).toEqual(['weak']);
  });

  it('siblings tie', () => {
    const liisa = registrant({ id: 'liisa', row: 2, displayName: 'Liisa Virtanen' });
    const mattiV = registrant({ id: 'matti', row: 3, displayName: 'Matti Virtanen' });
    const p = payment({ id: 'mp:sale:1', payerName: 'Pekka Virtanen', texts: ['1834'] });
    const r = run([mattiV, liisa], [p]);
    expect(r.registrants.flatMap((x) => x.payments)).toEqual([]);
    expect(r.suggestions).toEqual([
      { payment: p, tier: 'weak', candidates: ['liisa', 'matti'], reason: 'Kaksi yhtä hyvää vaihtoehtoa.', crossFrom: null },
    ]);
  });

  it('amount breaks the tie', () => {
    const liisa = registrant({ id: 'liisa', row: 2, displayName: 'Liisa Virtanen', expectedCents: 1500 });
    const mattiV = registrant({ id: 'matti', row: 3, displayName: 'Matti Virtanen', expectedCents: 2000 });
    const p = payment({ id: 'mp:sale:1', payerName: 'Pekka Virtanen', texts: ['1834'], amountCents: 2000 });
    const r = run([liisa, mattiV], [p]);
    expect(r.registrants.flatMap((x) => x.payments)).toEqual([]);
    expect(r.suggestions).toEqual([{ payment: p, tier: 'weak', candidates: ['matti'], reason: null, crossFrom: null }]);
  });

  it('a certain tie between namesakes is not automatic', () => {
    const a = registrant({ id: 'a', row: 2, displayName: 'Matti Meikäläinen' });
    const b = registrant({ id: 'b', row: 3, displayName: 'Matti Meikäläinen' });
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const r = run([a, b], [p]);
    expect(r.registrants.flatMap((x) => x.payments)).toEqual([]);
    expect(r.suggestions).toEqual([
      { payment: p, tier: 'certain', candidates: ['a', 'b'], reason: 'Kaksi yhtä hyvää vaihtoehtoa.', crossFrom: null },
    ]);
  });

  it('a certain tie broken only by the amount is a suggestion, not automatic', () => {
    const a = registrant({ id: 'a', row: 2, displayName: 'Matti Meikäläinen', expectedCents: 1500 });
    const b = registrant({ id: 'b', row: 3, displayName: 'Matti Meikäläinen', expectedCents: 2000 });
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834'], amountCents: 2000 });
    const r = run([a, b], [p]);
    expect(r.registrants.flatMap((x) => x.payments)).toEqual([]);
    expect(r.suggestions).toEqual([{ payment: p, tier: 'certain', candidates: ['b'], reason: null, crossFrom: null }]);
  });

  it('a covered registrant yields', () => {
    const liisa = registrant({ id: 'liisa', row: 3, displayName: 'Liisa Meikäläinen' });
    const p1 = payment({ id: 'mp:sale:1', date: '2026-11-21', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const p2 = payment({ id: 'mp:sale:2', date: '2026-11-20', payerName: 'Pekka Meikäläinen', texts: ['1834'] });
    const r = run([matti, liisa], [p2, p1]);
    expect(auto(r, 'matti')).toEqual([['mp:sale:1', 'auto']]);
    expect(auto(r, 'liisa')).toEqual([]);
    expect(r.suggestions).toEqual([{ payment: p2, tier: 'weak', candidates: ['liisa'], reason: null, crossFrom: null }]);
  });

  it('a second certain payment still goes to a covered registrant when no one else fits', () => {
    const p1 = payment({ id: 'mp:sale:1', date: '2026-11-20', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const p2 = payment({ id: 'mp:sale:2', date: '2026-11-21', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const r = run([matti], [p2, p1]);
    expect(auto(r, 'matti')).toEqual([['mp:sale:1', 'auto'], ['mp:sale:2', 'auto']]);
    expect(r.registrants[0]).toMatchObject({ paidCents: 3000, status: 'double' });
  });

  it('a refund is never assigned automatically', () => {
    const p = payment({ id: 'mp:refund:1', kind: 'refund', amountCents: -1500, payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const r = run([matti], [p]);
    expect(auto(r, 'matti')).toEqual([]);
    expect(r.suggestions).toEqual([{ payment: p, tier: 'certain', candidates: ['matti'], reason: null, crossFrom: null }]);
  });

  it('a refund with the reference but no name match is unregistered and lowers the received sum', () => {
    const sale = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const refund = payment({ id: 'mp:refund:1', kind: 'refund', amountCents: -500, payerName: 'Testi Asiakas', texts: ['1834'] });
    const r = run([matti], [sale, refund]);
    expect(r.unregistered).toEqual([refund]);
    expect(r.totals.receivedCents).toBe(1000);
    expect(r.totals.mobilepayRef).toEqual({ count: 2, cents: 1000 });
  });

  it('a payment with the reference but no name match is unregistered', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Testi Asiakas', texts: ['1834'] });
    const r = run([matti], [p]);
    expect(r.unregistered).toEqual([p]);
    expect(r.suggestions).toEqual([]);
    expect(r.registrants[0]!.status).toBe('unpaid');
  });

  it('only payments carrying exactly this reference are candidates', () => {
    const other = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['2045'] });
    const none = payment({ id: 'mp:sale:2', payerName: 'Matti Meikäläinen', texts: ['kiitos'] });
    const near = payment({ id: 'mp:sale:3', payerName: 'Matti Meikäläinen', texts: ['118340'] });
    const r = run([matti], [other, none, near]);
    expect(r.registrants[0]!.payments).toEqual([]);
    expect(r.suggestions).toEqual([]);
    expect(r.unregistered).toEqual([]);
  });

  it('an event that is not ready lists every payment with its reference as unregistered', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const r = matchEvents(input(null, [p], { notReadyReason: 'Valitse sarakkeille roolit, niin maksut tarkistetaan.' })).events[0]!;
    expect(r.ready).toBe(false);
    expect(r.notReadyReason).toBe('Valitse sarakkeille roolit, niin maksut tarkistetaan.');
    expect(r.registrants).toEqual([]);
    expect(r.unregistered).toEqual([p]);
    expect(r.totals.receivedCents).toBe(1500);
  });

  it('stage 2 lists stay empty', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['kiitos'] });
    const res = matchEvents(input([matti], [p]));
    expect(res.unmatchedNoRef).toEqual([]);
    expect(res.multiRef).toEqual([]);
    expect(res.otherEventPayments).toBe(0);
  });

  it('deterministic', () => {
    const regs = [
      matti,
      registrant({ id: 'liisa', row: 3, displayName: 'Liisa Virtanen', expectedCents: 1500 }),
      registrant({ id: 'mattiV', row: 4, displayName: 'Matti Virtanen', expectedCents: 2000 }),
      registrant({ id: 'liisaM', row: 5, displayName: 'Liisa Meikäläinen' }),
      registrant({ id: 'jere', row: 6, displayName: 'Jere Testinen', expectedCents: null }),
    ];
    const pays = [
      payment({ id: 'mp:sale:1', date: '2026-11-22', payerName: 'Matti Meikäläinen', texts: ['1834'] }),
      payment({ id: 'mp:sale:2', date: '2026-11-20', payerName: 'Pekka Meikäläinen', texts: ['1834'] }),
      payment({ id: 'mp:sale:3', date: '2026-11-20', payerName: 'Pekka Virtanen', texts: ['1834'], amountCents: 2000 }),
      payment({ id: 'op:3', channel: 'transfer', date: '2026-11-21', payerName: 'Pekka Virtanen', texts: ['00001834', ''] }),
      payment({ id: 'mp:sale:4', date: '2026-11-21', payerName: 'Jeremias Testinen', texts: ['1834'] }),
      payment({ id: 'mp:sale:5', date: '2026-11-23', payerName: 'Testi Asiakas', texts: ['1834'] }),
      payment({ id: 'mp:sale:6', date: '2026-11-20', payerName: 'Testi Asiakas', texts: ['1834'], amountCents: 1000 }),
    ];
    const permute = <T>(xs: readonly T[]) => [3, 0, 6, 2, 5, 1, 4].filter((i) => i < xs.length).map((i) => xs[i]!);
    const a = matchEvents(input(regs, pays));
    const b = matchEvents(input(permute(regs), permute(pays)));
    expect(b).toEqual(a);
    expect(a.events[0]!.registrants.map((r) => r.registrant.row)).toEqual([2, 3, 4, 5, 6]);
    expect(a.events[0]!.unregistered.map((p) => p.id)).toEqual(['mp:sale:6', 'mp:sale:5']);
  });

  it('totals', () => {
    const liisa = registrant({ id: 'liisa', row: 3, displayName: 'Liisa Virtanen', expectedCents: 2000 });
    const unmapped = registrant({ id: 'jere', row: 4, displayName: 'Jere Testinen', expectedCents: null });
    const short = registrant({ id: 'outi', row: 5, displayName: 'Outi Esimerkki', expectedCents: 2000 });
    const pays = [
      payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834'] }),
      payment({ id: 'op:1', channel: 'transfer', amountCents: 2000, payerName: 'Liisa Virtanen', texts: ['00001834', ''] }),
      payment({ id: 'mp:sale:2', date: '2026-11-21', payerName: 'Pekka Virtanen', texts: ['1834'] }),
      payment({ id: 'mp:sale:3', amountCents: 1000, payerName: 'Testi Asiakas', texts: ['1834'] }),
      payment({ id: 'mp:sale:4', amountCents: 1200, payerName: 'Outi Esimerkki', texts: ['1834 Outi'] }),
      payment({ id: 'mp:sale:5', amountCents: 9900, payerName: 'Matti Meikäläinen', texts: ['2045'] }),
    ];
    const r = run([matti, liisa, unmapped, short], pays);
    expect(r.totals).toEqual({
      expectedCents: 1500 + 2000 + 2000,
      registrants: 4,
      unmapped: 1,
      resolved: 0,
      receivedCents: 1500 + 2000 + 1000 + 1200,
      mobilepayRef: { count: 3, cents: 1500 + 1000 + 1200 },
      mobilepayNoRef: { count: 0, cents: 0 },
      transfer: { count: 1, cents: 2000 },
      paid: 2,
      suggestions: 1,
      unpaid: 1,
      unregistered: 1,
      deviations: 1,
    });
    expect(r.registrants.find((x) => x.registrant.id === 'outi')).toMatchObject({
      status: 'short',
      paidCents: 1200,
      message: 'Maksettu 12,00 € / odotettu 20,00 € – puuttuu 8,00 €.',
    });
  });
});
