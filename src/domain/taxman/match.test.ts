import { describe, expect, it } from 'vitest';
import type { TaxEvent } from './events';
import { payment, registrant, taxEvent } from './fixtures';
import { amountStatus, matchEvents as matchAll, type EventResult, type MatchInput as FullInput } from './match';
import type { TaxPayment } from './payments';
import type { Registrant } from './registrations';
import type { Decision } from './store';

/** Every reference has one event here: the inputs that tell the years of a reference apart are filled in. */
type MatchInput = Omit<FullInput, 'allEvents' | 'directRefs' | 'referencePoints' | 'used'>;

const matchEvents = (input: MatchInput) => {
  const selected = input.events.map((e) => e.event);
  const others = ['2045', '2046'].map((reference) => taxEvent({ reference }));
  const referencePoints = new Map([
    ...selected.map((e) => [e.reference, new Set(e.salesPoints)] as const),
    // Links of references that are not selected: their payments stay out, as before.
    ['2045', new Set(['23456'])] as const,
  ]);
  return matchAll({ ...input, allEvents: [...selected, ...others], directRefs: new Set(), referencePoints, used: [] });
};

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
  it('paid when nothing is expected and nothing is paid', () => {
    expect(amountStatus(0, [], [0, 1500])).toEqual({ status: 'paid', message: null });
    expect(amountStatus(0, [1500, -1500], [0, 1500])).toEqual({ status: 'paid', message: null });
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
    // Dated before the event starts, so stage 2 does not suggest the payments without a reference either.
    const none = payment({ id: 'mp:sale:2', date: '2026-10-15', payerName: 'Matti Meikäläinen', texts: ['kiitos'] });
    const near = payment({ id: 'mp:sale:3', date: '2026-10-15', payerName: 'Matti Meikäläinen', texts: ['118340'] });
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

  it('a registrant who owes nothing is paid, not unpaid', () => {
    const free = registrant({ id: 'free', row: 3, displayName: 'Liisa Virtanen', expectedCents: 0 });
    const r = run([matti, free], []);
    expect(r.registrants[1]).toMatchObject({ status: 'paid', paidCents: 0, message: null });
    expect(r.totals).toMatchObject({ paid: 1, unpaid: 1, deviations: 0 });
  });

  it('a payment without a reference that matches a name is a stage 2 suggestion, not a list entry', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['kiitos'] });
    const res = matchEvents(input([matti], [p]));
    expect(res.events[0]!.suggestions).toEqual([{ payment: p, tier: 'certain', candidates: ['matti'], reason: null, crossFrom: null }]);
    expect(res.events[0]!.registrants[0]!.payments).toEqual([]);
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
      resolvedRegistrants: 0,
      receivedCents: 1500 + 2000 + 1000 + 1200,
      mobilepayRef: { count: 3, cents: 1500 + 1000 + 1200 },
      mobilepayNoRef: { count: 0, cents: 0 },
      transfer: { count: 1, cents: 2000 },
      multiRef: { count: 0, cents: 0 },
      resolved: { count: 0, cents: 0 },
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

// Two selected events. The event sales (stage 2) come from 34567; X's links sell at 12345 and Y's at 23456.
const X = taxEvent();
const Y = taxEvent({ reference: '1847', name: 'Kevätretki', pricesCents: [2000], start: '2026-11-10', salesPoints: ['23456'] });

function two(
  xRegs: readonly Registrant[] | null,
  yRegs: readonly Registrant[] | null,
  payments: readonly TaxPayment[],
  decisions: Readonly<Record<string, readonly Decision[]>> = {},
): MatchInput {
  return {
    events: [
      { event: X, registrants: xRegs, notReadyReason: xRegs ? null : 'Ei valmis.' },
      { event: Y, registrants: yRegs, notReadyReason: yRegs ? null : 'Ei valmis.' },
    ],
    payments,
    knownRefs: new Set(['1834', '1847', '2045', '2046']),
    eventSalesPoint: '34567',
    today: '2026-12-17',
    decisions,
  };
}

const withDecisions = (registrants: readonly Registrant[], payments: readonly TaxPayment[], decisions: readonly Decision[]) =>
  matchEvents({ ...input(registrants, payments), decisions: { '1834': decisions } }).events[0]!;

const liisa = registrant({ id: 'liisa', row: 2, displayName: 'Liisa Virtanen' });
const mattiY = registrant({ id: 'matti-y', row: 3, displayName: 'Matti Meikäläinen', expectedCents: 2000 });
const op = (partial: Partial<TaxPayment> & { readonly id: string }) =>
  payment({ channel: 'transfer', salesPoint: null, texts: ['', ''], ...partial });

describe('matchEvents, stage 2', () => {
  it('an MP payment without a reference is suggested to the right event', () => {
    const toY = payment({ id: 'mp:sale:1', salesPoint: '34567', payerName: 'Liisa Virtanen', texts: ['kiitos'] });
    const both = payment({ id: 'mp:sale:2', salesPoint: '34567', payerName: 'Matti Meikäläinen', texts: [''], amountCents: 2000 });
    const linkSale = payment({ id: 'mp:sale:3', salesPoint: '12345', payerName: 'Matti Meikäläinen', texts: ['kiitos'] });
    const res = matchEvents(two([matti], [liisa, mattiY], [toY, both, linkSale]));
    const [x, y] = res.events;
    expect(x!.suggestions).toEqual([{ payment: both, tier: 'certain', candidates: ['matti'], reason: null, crossFrom: null }]);
    expect(y!.suggestions).toEqual([
      { payment: toY, tier: 'certain', candidates: ['liisa'], reason: null, crossFrom: null },
      { payment: both, tier: 'certain', candidates: ['matti-y'], reason: null, crossFrom: null },
    ]);
    expect([...x!.registrants, ...y!.registrants].flatMap((r) => r.payments)).toEqual([]);
    expect(x!.unregistered).toEqual([]);
    expect(y!.unregistered).toEqual([]);
    expect(res.unmatchedNoRef).toEqual([]);
  });

  it('a stage 2 suggestion skips covered registrants and uses the amount to break a tie', () => {
    const liisaM = registrant({ id: 'liisaM', row: 3, displayName: 'Liisa Meikäläinen', expectedCents: 1500 });
    const outiM = registrant({ id: 'outiM', row: 4, displayName: 'Outi Meikäläinen', expectedCents: 2000 });
    const paid = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const noRef = payment({ id: 'mp:sale:2', salesPoint: '34567', payerName: 'Pekka Meikäläinen', texts: [''], amountCents: 2000 });
    const tie = payment({ id: 'mp:sale:3', salesPoint: '34567', payerName: 'Pekka Meikäläinen', texts: [''], amountCents: 900 });
    const x = matchEvents(two([matti, liisaM, outiM], [], [paid, noRef, tie])).events[0]!;
    expect(auto(x, 'matti')).toEqual([['mp:sale:1', 'auto']]);
    expect(x.suggestions).toEqual([
      { payment: tie, tier: 'weak', candidates: ['liisaM', 'outiM'], reason: 'Kaksi yhtä hyvää vaihtoehtoa.', crossFrom: null },
      { payment: noRef, tier: 'weak', candidates: ['outiM'], reason: null, crossFrom: null },
    ]);
  });

  it('a candidate outside the event window is ignored', () => {
    const early = payment({ id: 'mp:sale:1', date: '2026-10-20', salesPoint: '34567', payerName: 'Matti Meikäläinen' });
    const future = payment({ id: 'mp:sale:2', date: '2026-12-18', salesPoint: '34567', payerName: 'Matti Meikäläinen' });
    const inY = payment({ id: 'mp:sale:3', date: '2026-11-05', salesPoint: '34567', payerName: 'Matti Meikäläinen', amountCents: 2000 });
    const referenced = payment({ id: 'mp:sale:4', date: '2026-10-20', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const res = matchEvents(two([matti], [mattiY], [early, future, inY, referenced]));
    const [x, y] = res.events;
    expect(auto(x!, 'matti')).toEqual([['mp:sale:4', 'auto']]);
    // 2026-11-05 is before Y starts (2026-11-10). It is inside X's window, but matti is already covered there.
    expect(x!.suggestions).toEqual([]);
    expect(y!.suggestions).toEqual([]);
    expect(res.unmatchedNoRef).toEqual([inY]);
  });

  it('the window includes its first day and today', () => {
    const first = payment({ id: 'mp:sale:1', date: '2026-11-01', payerName: 'Matti Meikäläinen' });
    const last = payment({ id: 'mp:sale:2', date: '2026-12-17', payerName: 'Liisa Virtanen' });
    const r = run([matti, liisa], [first, last]);
    expect(r.suggestions.map((s) => [s.payment.id, s.candidates])).toEqual([['mp:sale:1', ['matti']], ['mp:sale:2', ['liisa']]]);
  });

  it('an event without a start date has an open window', () => {
    const p = payment({ id: 'mp:sale:1', date: '2025-01-01', salesPoint: '12345', payerName: 'Matti Meikäläinen' });
    const r = matchEvents(input([matti], [p], { event: taxEvent({ start: '' }) })).events[0]!;
    expect(r.suggestions.map((s) => s.payment.id)).toEqual(['mp:sale:1']);
  });

  it('an OP payment without a reference is a candidate only at a price multiple', () => {
    const p1500 = op({ id: 'op:1', amountCents: 1500, payerName: 'Matti Meikäläinen', texts: ['', 'kiitos'] });
    const p3000 = op({ id: 'op:2', amountCents: 3000, payerName: 'Matti Meikäläinen', texts: ['', 'kiitos'] });
    const p1700 = op({ id: 'op:3', amountCents: 1700, payerName: 'Matti Meikäläinen', texts: ['', 'kiitos'] });
    const nameless = op({ id: 'op:4', amountCents: 1500, payerName: 'Testi Asiakas', texts: ['', 'kiitos'] });
    const res = matchEvents(input([matti], [p1500, p3000, p1700, nameless]));
    const r = res.events[0]!;
    expect(r.suggestions).toEqual([
      { payment: p1500, tier: 'certain', candidates: ['matti'], reason: null, crossFrom: null },
      { payment: p3000, tier: 'certain', candidates: ['matti'], reason: null, crossFrom: null },
    ]);
    expect(r.registrants[0]!.payments).toEqual([]);
    expect(r.unregistered).toEqual([]);
    // R18: at a price multiple inside the window but without a suggestion, it is listed with the MobilePay ones.
    expect(res.unmatchedNoRef).toEqual([nameless]);
  });

  it('an unmatched OP transfer without a reference is listed only at a price multiple inside a window', () => {
    const mp = payment({ id: 'mp:sale:1', date: '2026-11-21', salesPoint: '34567', payerName: 'Testi Asiakas' });
    const toY = op({ id: 'op:1', amountCents: 4000, payerName: 'Testi Asiakas' });
    const notMultiple = op({ id: 'op:2', amountCents: 1700, payerName: 'Testi Asiakas' });
    const outside = op({ id: 'op:3', date: '2026-10-15', amountCents: 1500, payerName: 'Testi Asiakas' });
    const beforeY = op({ id: 'op:4', date: '2026-11-05', amountCents: 2000, payerName: 'Testi Asiakas' });
    const refund = op({ id: 'op:5', kind: 'refund', amountCents: -1500, payerName: 'Testi Asiakas' });
    const res = matchEvents(two([matti], [liisa], [mp, toY, notMultiple, outside, beforeY, refund]));
    expect(res.unmatchedNoRef).toEqual([toY, mp]);
    expect(res.events.flatMap((e) => [...e.suggestions, ...e.unregistered, ...e.rejected])).toEqual([]);
  });

  it('an OP payment uses the price of the event it is suggested to', () => {
    const p = op({ id: 'op:1', amountCents: 2000, payerName: 'Matti Meikäläinen' });
    const [x, y] = matchEvents(two([matti], [mattiY], [p])).events;
    expect(x!.suggestions).toEqual([]);
    expect(y!.suggestions.map((s) => s.candidates)).toEqual([['matti-y']]);
  });

  it('an OP payment with another saved link\'s reference is not a candidate', () => {
    const p = op({ id: 'op:1', payerName: 'Matti Meikäläinen', texts: ['00002045', ''] });
    const res = matchEvents(input([matti], [p]));
    expect(res.events[0]!.suggestions).toEqual([]);
    expect(res.events[0]!.unregistered).toEqual([]);
    expect(res.unmatchedNoRef).toEqual([]);
    expect(res.otherEventPayments).toBe(0);
  });

  it('MP payments with only other events\' references are counted', () => {
    const one = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['2045'] });
    const two_ = payment({ id: 'mp:sale:2', payerName: 'Matti Meikäläinen', texts: ['2045 ja 2046'] });
    const res = matchEvents(input([matti], [one, two_]));
    expect(res.otherEventPayments).toBe(2);
    expect(res.multiRef).toEqual([]);
    expect(res.events[0]!.suggestions).toEqual([]);
  });

  it('unmatched MP payments without a reference are listed once', () => {
    const p = payment({ id: 'mp:sale:1', date: '2026-11-15', salesPoint: '34567', payerName: 'Testi Asiakas', texts: ['kiitos'] });
    const outside = payment({ id: 'mp:sale:2', date: '2026-10-15', salesPoint: '34567', payerName: 'Testi Asiakas' });
    const opNone = op({ id: 'op:1', amountCents: 1700, payerName: 'Testi Asiakas' });
    const res = matchEvents(two([matti], [liisa], [p, outside, opNone]));
    expect(res.unmatchedNoRef).toEqual([p]);
    expect(res.events.flatMap((e) => [...e.suggestions, ...e.unregistered])).toEqual([]);
  });

  it('a payment from another sales point is ignored', () => {
    const ref = payment({ id: 'mp:sale:1', salesPoint: '23456', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const noRef = payment({ id: 'mp:sale:2', salesPoint: '23456', payerName: 'Testi Asiakas', texts: ['kiitos'] });
    const other = payment({ id: 'mp:sale:3', salesPoint: '23456', payerName: 'Testi Asiakas', texts: ['2045'] });
    const res = matchEvents(input([matti], [ref, noRef, other]));
    const r = res.events[0]!;
    expect(r.registrants[0]!.payments).toEqual([]);
    expect(r.suggestions).toEqual([]);
    expect(r.unregistered).toEqual([]);
    expect(r.totals.receivedCents).toBe(0);
    expect(res.unmatchedNoRef).toEqual([]);
    expect(res.otherEventPayments).toBe(0);
  });

  it('a payment from a link sales point without a reference is not a stage 2 candidate', () => {
    const p = payment({ id: 'mp:sale:1', salesPoint: '23456', payerName: 'Testi Asiakas', texts: ['kiitos'] });
    const res = matchEvents(two([matti], [liisa], [p]));
    expect(res.unmatchedNoRef).toEqual([]);
  });
});

describe('matchEvents, cross-assignment', () => {
  const p = payment({ id: 'mp:sale:1', payerName: 'Liisa Virtanen', texts: ['1834'] });

  it('cross-assignment', () => {
    const [x, y] = matchEvents(two([matti], [liisa], [p])).events;
    expect(y!.suggestions).toEqual([
      { payment: p, tier: 'certain', candidates: ['liisa'], reason: 'Maksussa on tapahtuman Pikkujoulut viite.', crossFrom: '1834' },
    ]);
    expect(y!.registrants[0]!.payments).toEqual([]);
    expect(x!.unregistered).toEqual([]);
    expect(x!.suggestions).toEqual([]);
    expect(x!.totals.receivedCents).toBe(0);

    const rejected = matchEvents(two([matti], [liisa], [p], { '1847': [{ type: 'reject', paymentId: p.id, registrantId: 'liisa' }] }));
    expect(rejected.events[0]!.unregistered).toEqual([p]);
    expect(rejected.events[0]!.totals.receivedCents).toBe(1500);
    expect(rejected.events[1]!.suggestions).toEqual([]);
  });

  it('an accepted cross-assignment counts as MobilePay without a reference', () => {
    const y = matchEvents(two([matti], [liisa], [p], { '1847': [{ type: 'assign', paymentId: p.id, registrantId: 'liisa' }] })).events[1]!;
    expect(auto(y, 'liisa')).toEqual([['mp:sale:1', 'decision']]);
    expect(y.totals.mobilepayNoRef).toEqual({ count: 1, cents: 1500 });
    expect(y.totals.mobilepayRef).toEqual({ count: 0, cents: 0 });
  });

  it('a cross candidate at tier certain is a suggestion, never automatic', () => {
    const only = registrant({ id: 'liisa', displayName: 'Liisa Virtanen', expectedCents: 1500 });
    const y = matchEvents(two([matti], [only], [p])).events[1]!;
    expect(y.registrants[0]!.payments).toEqual([]);
    expect(y.registrants[0]!.status).toBe('unpaid');
    expect(y.suggestions.map((s) => [s.tier, s.candidates, s.crossFrom])).toEqual([['certain', ['liisa'], '1834']]);
  });

  it('no cross-assignment when the payer matches in the own event at least likely', () => {
    const liisaX = registrant({ id: 'liisa-x', displayName: 'Liisa Virtane' });
    const [x, y] = matchEvents(two([liisaX], [liisa], [p])).events;
    expect(x!.suggestions.map((s) => [s.tier, s.crossFrom])).toEqual([['likely', null]]);
    expect(y!.suggestions).toEqual([]);
  });

  it('a weak match in the other event is not enough', () => {
    const virtanen = registrant({ id: 'outi', displayName: 'Outi Virtanen' });
    const [x, y] = matchEvents(two([matti], [virtanen], [p])).events;
    expect(x!.unregistered).toEqual([p]);
    expect(y!.suggestions).toEqual([]);
  });
});

describe('matchEvents, decisions', () => {
  const jere = registrant({ id: 'jere', displayName: 'Jere Testinen' });

  it('an accepted suggestion becomes a decision', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Jeremias Testinen', texts: ['1834'] });
    const r = withDecisions([jere], [p], [{ type: 'assign', paymentId: p.id, registrantId: 'jere' }]);
    expect(auto(r, 'jere')).toEqual([['mp:sale:1', 'decision']]);
    expect(r.registrants[0]!.status).toBe('paid');
    expect(r.suggestions).toEqual([]);
  });

  it('a linked unregistered payment pays its registrant, who leaves unpaid', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Testi Asiakas', texts: ['1834'] });
    const r = withDecisions([matti], [p], [{ type: 'assign', paymentId: p.id, registrantId: 'matti' }]);
    expect(auto(r, 'matti')).toEqual([['mp:sale:1', 'decision']]);
    expect(r.unregistered).toEqual([]);
    expect(r.totals).toMatchObject({ paid: 1, unpaid: 0, unregistered: 0, receivedCents: 1500 });
  });

  it('a link holds across sales points and windows', () => {
    const p = payment({ id: 'mp:sale:1', date: '2026-10-01', salesPoint: '23456', payerName: 'Testi Asiakas' });
    const r = withDecisions([matti], [p], [{ type: 'assign', paymentId: p.id, registrantId: 'matti' }]);
    expect(auto(r, 'matti')).toEqual([['mp:sale:1', 'decision']]);
  });

  it('a decision lock comes before the automatic assignment', () => {
    const decided = payment({ id: 'mp:sale:1', payerName: 'Testi Asiakas', texts: ['1834'] });
    const certain = payment({ id: 'mp:sale:2', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const liisaM = registrant({ id: 'liisaM', row: 3, displayName: 'Liisa Meikäläinen' });
    const r = withDecisions([matti, liisaM], [decided, certain], [{ type: 'assign', paymentId: decided.id, registrantId: 'matti' }]);
    expect(auto(r, 'matti')).toEqual([['mp:sale:1', 'decision'], ['mp:sale:2', 'auto']]);
    expect(r.registrants[0]!.status).toBe('double');
  });

  it('a payment with a rejection is never automatic', () => {
    const a = registrant({ id: 'a', row: 2, displayName: 'Matti Meikäläinen' });
    const b = registrant({ id: 'b', row: 3, displayName: 'Matti Meikäläinen' });
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const r = withDecisions([a, b], [p], [{ type: 'reject', paymentId: p.id, registrantId: 'a' }]);
    expect(r.registrants.flatMap((x) => x.payments)).toEqual([]);
    expect(r.suggestions).toEqual([{ payment: p, tier: 'certain', candidates: ['b'], reason: null, crossFrom: null }]);
  });

  it('rejecting an automatically assigned pair unlocks it, and removing the reject assigns it again', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const before = withDecisions([matti], [p], []);
    expect(auto(before, 'matti')).toEqual([['mp:sale:1', 'auto']]);
    const after = withDecisions([matti], [p], [{ type: 'reject', paymentId: p.id, registrantId: 'matti' }]);
    expect(auto(after, 'matti')).toEqual([]);
    expect(after.suggestions).toEqual([]);
    expect(after.unregistered).toEqual([p]);
    expect(auto(withDecisions([matti], [p], []), 'matti')).toEqual([['mp:sale:1', 'auto']]);
  });

  it('a rejection naming a registrant absent from this run still prevents the automatic assignment', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834'] });
    const r = withDecisions([matti], [p], [{ type: 'reject', paymentId: p.id, registrantId: 'nimi:poistunut' }]);
    expect(r.registrants[0]!.payments).toEqual([]);
    expect(r.suggestions).toEqual([{ payment: p, tier: 'certain', candidates: ['matti'], reason: null, crossFrom: null }]);
  });

  it('a payment assigned in two events goes to the event with the smaller reference, in any event order', () => {
    const p = payment({ id: 'mp:sale:1', salesPoint: '34567', payerName: 'Matti Meikäläinen' });
    const inp = two([matti], [mattiY], [p], {
      '1847': [{ type: 'assign', paymentId: p.id, registrantId: 'matti-y' }],
      '1834': [{ type: 'assign', paymentId: p.id, registrantId: 'matti' }],
    });
    const a = matchEvents(inp);
    const b = matchEvents({ ...inp, events: [...inp.events].reverse() });
    expect(b.events).toEqual([...a.events].reverse());
    expect(auto(a.events[0]!, 'matti')).toEqual([['mp:sale:1', 'decision']]);
    expect(auto(a.events[1]!, 'matti-y')).toEqual([]);
  });

  it('the smaller reference is compared by length first', () => {
    const short = taxEvent({ reference: '987', name: 'Syysretki' });
    const p = payment({ id: 'mp:sale:1', salesPoint: '34567', payerName: 'Matti Meikäläinen' });
    const base = two([matti], [mattiY], [p], {
      '1834': [{ type: 'assign', paymentId: p.id, registrantId: 'matti' }],
      '987': [{ type: 'assign', paymentId: p.id, registrantId: 'matti-y' }],
    });
    const inp: MatchInput = { ...base, events: [base.events[0]!, { ...base.events[1]!, event: short }] };
    for (const events of [inp.events, [...inp.events].reverse()]) {
      const res = matchEvents({ ...inp, events });
      const byRef = (ref: string) => res.events.find((e) => e.event.reference === ref)!;
      expect(auto(byRef('987'), 'matti-y')).toEqual([['mp:sale:1', 'decision']]);
      expect(auto(byRef('1834'), 'matti')).toEqual([]);
    }
  });

  it('a rejected pair is not a candidate', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Jeremias Testinen', texts: ['1834'] });
    const r = withDecisions([jere], [p], [{ type: 'reject', paymentId: p.id, registrantId: 'jere' }]);
    expect(r.suggestions).toEqual([]);
    expect(r.unregistered).toEqual([p]);
  });

  it('a rejected payment without a reference goes to the unmatched list in either channel', () => {
    const mp = payment({ id: 'mp:sale:1', salesPoint: '34567', payerName: 'Liisa Virtanen' });
    const o = op({ id: 'op:1', amountCents: 2000, payerName: 'Liisa Virtanen' });
    const reject = (id: string): Decision => ({ type: 'reject', paymentId: id, registrantId: 'liisa' });
    const res = matchEvents(two([], [liisa], [mp, o], { '1847': [reject(mp.id), reject(o.id)] }));
    expect(res.events[1]!.suggestions).toEqual([]);
    expect(res.unmatchedNoRef).toEqual([mp, o]);
  });

  it('a rejected OP transfer goes to the unmatched list, and returns as a suggestion when the reject is removed', () => {
    const o = op({ id: 'op:1', amountCents: 2000, payerName: 'Liisa Virtanen' });
    const reject: Decision = { type: 'reject', paymentId: o.id, registrantId: 'liisa' };
    const before = matchEvents(two([], [liisa], [o], {}));
    expect(before.events[1]!.suggestions.map((s) => s.payment)).toEqual([o]);
    expect(before.unmatchedNoRef).toEqual([]);
    const after = matchEvents(two([], [liisa], [o], { '1847': [reject] }));
    expect(after.events[1]!.suggestions).toEqual([]);
    expect(after.unmatchedNoRef).toEqual([o]);
    expect(after.events.map((e) => e.rejected)).toEqual([[], []]);
  });

  it('a payment rejected in one event but suggested in another is listed in the first event\'s rejected', () => {
    const o = op({ id: 'op:1', amountCents: 6000, payerName: 'Liisa Virtanen' });
    const res = matchEvents(two([liisa], [liisa], [o], { '1847': [{ type: 'reject', paymentId: o.id, registrantId: 'liisa' }] }));
    const [x, y] = res.events;
    expect(x!.suggestions.map((s) => s.payment)).toEqual([o]);
    expect(y!.suggestions).toEqual([]);
    expect(y!.rejected).toEqual([o]);
    expect(res.unmatchedNoRef).toEqual([]);
  });

  it('a rejected payment that lands in ❓ is not duplicated in rejected', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Jeremias Testinen', texts: ['1834'] });
    const r = withDecisions([jere], [p], [{ type: 'reject', paymentId: p.id, registrantId: 'jere' }]);
    expect(r.unregistered).toEqual([p]);
    expect(r.rejected).toEqual([]);
  });

  it('a rejected payment in the unmatched list is not in rejected', () => {
    const mp = payment({ id: 'mp:sale:1', salesPoint: '34567', payerName: 'Liisa Virtanen' });
    const res = matchEvents(two([], [liisa], [mp], { '1847': [{ type: 'reject', paymentId: mp.id, registrantId: 'liisa' }] }));
    expect(res.unmatchedNoRef).toEqual([mp]);
    expect(res.events[1]!.rejected).toEqual([]);
  });

  it('rejected is sorted by date, amount and id', () => {
    // Multiples of both prices: suggested in X, rejected in Y.
    const a = op({ id: 'op:b', amountCents: 12000, payerName: 'Liisa Virtanen' });
    const b = op({ id: 'op:a', amountCents: 12000, payerName: 'Liisa Virtanen' });
    const c = op({ id: 'op:c', amountCents: 6000, payerName: 'Liisa Virtanen' });
    const rej = (id: string): Decision => ({ type: 'reject', paymentId: id, registrantId: 'liisa' });
    const res = matchEvents(two([liisa], [liisa], [a, b, c], { '1847': [rej(a.id), rej(b.id), rej(c.id)] }));
    expect(res.events[1]!.rejected.map((p) => p.id)).toEqual(['op:c', 'op:a', 'op:b']);
  });

  it('a resolved registrant is not unpaid', () => {
    const liisaM = registrant({ id: 'liisaM', row: 3, displayName: 'Liisa Meikäläinen' });
    const p = payment({ id: 'mp:sale:1', payerName: 'Liisa Meikäläinen', texts: ['1834'] });
    const r = withDecisions([matti, liisaM], [p], [
      { type: 'resolveRegistrant', registrantId: 'matti', note: 'Maksoi käteisellä.' },
      { type: 'resolveRegistrant', registrantId: 'liisaM', note: 'Maksoi Matin kanssa.' },
    ]);
    expect(r.registrants[0]).toMatchObject({ status: 'resolved', note: 'Maksoi käteisellä.', payments: [] });
    expect(r.registrants[1]).toMatchObject({ status: 'resolved', note: 'Maksoi Matin kanssa.', paidCents: 1500 });
    expect(auto(r, 'liisaM')).toEqual([['mp:sale:1', 'auto']]);
    expect(r.totals).toMatchObject({ unpaid: 0, paid: 0, resolvedRegistrants: 2, expectedCents: 0, receivedCents: 1500 });
  });

  it('a resolved registrant is not a stage 2 candidate', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['kiitos'] });
    const res = matchEvents({
      ...input([matti], [p]),
      decisions: { '1834': [{ type: 'resolveRegistrant', registrantId: 'matti', note: 'Maksoi käteisellä.' }] },
    });
    expect(res.events[0]!.suggestions).toEqual([]);
    expect(res.unmatchedNoRef).toEqual([p]);
  });

  it('a resolved payment leaves ❓', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Testi Asiakas', texts: ['1834'] });
    const r = withDecisions([matti], [p], [{ type: 'resolvePayment', paymentId: p.id, note: 'Palautettu.' }]);
    expect(r.unregistered).toEqual([]);
    expect(r.resolvedPayments).toEqual([{ payment: p, note: 'Palautettu.' }]);
    expect(r.totals.unregistered).toBe(0);
  });

  it('resolved payments are totalled beside the received amount', () => {
    const a = payment({ id: 'mp:sale:1', payerName: 'Testi Asiakas', texts: ['1834'] });
    const b = payment({ id: 'mp:sale:2', amountCents: 2500, payerName: 'Testi Asiakas', texts: ['1834'] });
    const r = withDecisions([matti], [a, b], [
      { type: 'resolvePayment', paymentId: a.id, note: 'Palautettu.' },
      { type: 'resolvePayment', paymentId: b.id, note: 'Lahjoitus.' },
    ]);
    expect(r.totals).toMatchObject({ receivedCents: 0, resolved: { count: 2, cents: 4000 }, multiRef: { count: 0, cents: 0 } });
  });

  it('a resolved unmatched payment leaves the unmatched list', () => {
    const p = payment({ id: 'mp:sale:1', salesPoint: '34567', payerName: 'Testi Asiakas' });
    const res = matchEvents(two([matti], [liisa], [p], { '1847': [{ type: 'resolvePayment', paymentId: p.id, note: 'Lahjoitus.' }] }));
    expect(res.unmatchedNoRef).toEqual([]);
    expect(res.events[1]!.resolvedPayments).toEqual([{ payment: p, note: 'Lahjoitus.' }]);
    expect(res.events[0]!.resolvedPayments).toEqual([]);
  });

  it('a stale decision is ignored', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Jeremias Testinen', texts: ['1834'] });
    const plain = withDecisions([jere], [p], []);
    const stale = withDecisions([jere], [p], [
      { type: 'assign', paymentId: 'mp:sale:404', registrantId: 'jere' },
      { type: 'assign', paymentId: p.id, registrantId: 'nimi:poistunut' },
      { type: 'reject', paymentId: 'mp:sale:404', registrantId: 'jere' },
      { type: 'resolvePayment', paymentId: 'mp:sale:404', note: 'x' },
      { type: 'resolveRegistrant', registrantId: 'nimi:poistunut', note: 'x' },
    ]);
    expect(stale).toEqual(plain);
    expect(stale.suggestions).toHaveLength(1);
  });

  it('an assignment to event B removes the payment from event A\'s suggestions', () => {
    const p = payment({ id: 'mp:sale:1', salesPoint: '34567', payerName: 'Matti Meikäläinen', amountCents: 2000 });
    const res = matchEvents(two([matti], [mattiY], [p], { '1847': [{ type: 'assign', paymentId: p.id, registrantId: 'matti-y' }] }));
    const [x, y] = res.events;
    expect(x!.suggestions).toEqual([]);
    expect(auto(y!, 'matti-y')).toEqual([['mp:sale:1', 'decision']]);
    expect(y!.totals.mobilepayNoRef).toEqual({ count: 1, cents: 2000 });
    expect(res.unmatchedNoRef).toEqual([]);
  });

  it('a payment assigned to selected event B is only suggested in event A, also when B does not have the registrant', () => {
    const linked = 'Maksu on jo liitetty tapahtumaan Kevätretki.';
    const assigned = (id: string): Record<string, readonly Decision[]> => ({ '1847': [{ type: 'assign', paymentId: id, registrantId: 'matti-y' }] });
    for (const channel of [{}, { channel: 'transfer', salesPoint: null }] as const) {
      const p = payment({ id: 'p:1', payerName: 'Matti Meikäläinen', texts: ['1834'], ...channel });
      for (const yRegs of [null, [liisa]]) {
        const res = matchEvents(two([matti], yRegs, [p], assigned(p.id)));
        const [x, y] = res.events;
        expect(auto(x!, 'matti')).toEqual([]);
        expect(x!.registrants[0]!.status).toBe('unpaid');
        expect(x!.suggestions).toMatchObject([{ payment: p, candidates: ['matti'], reason: linked }]);
        expect(y!.totals.receivedCents).toBe(0);
        expect(res.otherEventPayments).toBe(0);
      }
      // Without the decision it is automatic in A, and with the registrant in B the decision is applied.
      expect(auto(matchEvents(two([matti], null, [p])).events[0]!, 'matti')).toEqual([['p:1', 'auto']]);
      const applied = matchEvents(two([matti], [mattiY], [p], assigned(p.id))).events;
      expect(applied[0]!.suggestions).toEqual([]);
      expect(auto(applied[1]!, 'matti-y')).toEqual([['p:1', 'decision']]);
    }
  });
});

describe('matchEvents, several references', () => {
  it('two references in one payment', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834 ja 1847'] });
    const res = matchEvents(two([matti], [mattiY], [p]));
    const [x, y] = res.events;
    expect(res.multiRef).toEqual([p]);
    expect(x!.unregistered).toEqual([p]);
    expect(y!.unregistered).toEqual([p]);
    expect([...x!.suggestions, ...y!.suggestions]).toEqual([]);
    expect([...x!.registrants, ...y!.registrants].flatMap((r) => r.payments)).toEqual([]);
    expect(res.otherEventPayments).toBe(0);
    // R11: listed in both, counted as received in neither.
    for (const e of [x!, y!]) {
      expect(e.totals).toMatchObject({
        unregistered: 1,
        receivedCents: 0,
        mobilepayRef: { count: 0, cents: 0 },
        mobilepayNoRef: { count: 0, cents: 0 },
        transfer: { count: 0, cents: 0 },
        multiRef: { count: 1, cents: 1500 },
      });
    }
  });

  it('a selected and a non-selected reference', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['1834 2045'] });
    const res = matchEvents(input([matti], [p]));
    expect(res.multiRef).toEqual([p]);
    expect(res.events[0]!.unregistered).toEqual([p]);
    expect(res.otherEventPayments).toBe(0);
  });
});

describe('matchEvents, conflicting decisions', () => {
  const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['kiitos'], salesPoint: '34567' });
  const q = payment({ id: 'mp:sale:0', payerName: 'Liisa Virtanen', texts: ['kiitos'], salesPoint: '34567' });

  it('lists a payment decided in two events, with the event it counts in', () => {
    const res = matchEvents(two([matti], [mattiY], [p], {
      '1847': [{ type: 'assign', paymentId: p.id, registrantId: 'matti-y' }],
      '1834': [{ type: 'resolvePayment', paymentId: p.id, note: 'x' }],
      '2045': [{ type: 'assign', paymentId: p.id, registrantId: 'muu' }],
    }));
    // The assignment wins over the resolution (assignments are applied first).
    expect(res.conflicts).toEqual([{ paymentId: p.id, eventIds: ['1834', '1847', '2045'], winner: '1847' }]);
  });

  it('the smaller reference wins between two assignments, sorted by payment id', () => {
    const res = matchEvents(two([matti, liisa], [mattiY, liisa], [p, q], {
      '1847': [{ type: 'assign', paymentId: p.id, registrantId: 'matti-y' }, { type: 'resolvePayment', paymentId: q.id, note: 'y' }],
      '1834': [{ type: 'assign', paymentId: p.id, registrantId: 'matti' }, { type: 'resolvePayment', paymentId: q.id, note: 'x' }],
    }));
    expect(res.conflicts).toEqual([
      { paymentId: q.id, eventIds: ['1834', '1847'], winner: '1834' },
      { paymentId: p.id, eventIds: ['1834', '1847'], winner: '1834' },
    ]);
  });

  it('ignores payments absent from the run, rejects, decisions in one event only and unapplied decisions', () => {
    const res = matchEvents(two([matti], [mattiY], [p], {
      '1834': [{ type: 'assign', paymentId: p.id, registrantId: 'matti' }, { type: 'assign', paymentId: 'mp:sale:404', registrantId: 'matti' }],
      '1847': [{ type: 'reject', paymentId: p.id, registrantId: 'matti-y' }, { type: 'resolvePayment', paymentId: 'mp:sale:404', note: 'x' }],
    }));
    expect(res.conflicts).toEqual([]);
    expect(matchEvents(two([matti], [mattiY], [p])).conflicts).toEqual([]);
    // Decided only in events that are not selected: no decision is applied in this run, so nothing to warn about here.
    const unselected = matchEvents(two([matti], [mattiY], [p], {
      '2045': [{ type: 'resolvePayment', paymentId: p.id, note: 'x' }],
      '2046': [{ type: 'resolvePayment', paymentId: p.id, note: 'y' }],
    }));
    expect(unselected.conflicts).toEqual([]);
  });
});

describe('matchEvents, stage 2 determinism', () => {
  it('the same result in any payment order', () => {
    const pays = [
      payment({ id: 'mp:sale:1', salesPoint: '34567', payerName: 'Matti Meikäläinen', amountCents: 2000 }),
      payment({ id: 'mp:sale:2', payerName: 'Liisa Virtanen', texts: ['1834'] }),
      payment({ id: 'mp:sale:3', salesPoint: '34567', payerName: 'Testi Asiakas', date: '2026-11-15' }),
      op({ id: 'op:1', amountCents: 3000, payerName: 'Matti Meikäläinen' }),
      payment({ id: 'mp:sale:4', payerName: 'Matti Meikäläinen', texts: ['1834 ja 1847'] }),
      payment({ id: 'mp:sale:5', salesPoint: '23456', payerName: 'Testi Asiakas', texts: ['2045'] }),
    ];
    const decisions = { '1847': [{ type: 'reject', paymentId: 'mp:sale:1', registrantId: 'matti-y' }] as const };
    const a = matchEvents(two([matti], [liisa, mattiY], pays, decisions));
    const b = matchEvents(two([matti], [mattiY, liisa], [...pays].reverse(), decisions));
    expect(b).toEqual(a);
    expect(a.unmatchedNoRef.map((p) => p.id)).toEqual(['mp:sale:3']);
    expect(a.multiRef.map((p) => p.id)).toEqual(['mp:sale:4']);
    expect(a.otherEventPayments).toBe(1);
  });
});

describe('matchEvents, event ids that differ from the references', () => {
  // The ids sort the other way round than the references.
  const X1 = taxEvent({ id: 'e2' });
  const Y1 = taxEvent({ ...Y, id: 'e1' });
  const both = (payments: readonly TaxPayment[], decisions: MatchInput['decisions'] = {}, yRegs = [liisa]): MatchInput => ({
    ...two([matti], yRegs, payments, decisions),
    events: [
      { event: X1, registrants: [matti], notReadyReason: null },
      { event: Y1, registrants: yRegs, notReadyReason: null },
    ],
  });

  it('finds decisions by event id, not by reference', () => {
    const event = taxEvent({ id: 'e1' });
    const p = payment({ id: 'mp:sale:1', payerName: 'Testi Asiakas', texts: ['1834'] });
    const d: Decision = { type: 'assign', paymentId: p.id, registrantId: 'matti' };
    const of = (key: string) => matchEvents({ ...input([matti], [p], { event }), decisions: { [key]: [d] } }).events[0]!;
    expect(auto(of('e1'), 'matti')).toEqual([[p.id, 'decision']]);
    expect(auto(of('1834'), 'matti')).toEqual([]);
  });

  it('names the events of a conflict by id, and the smaller reference still wins', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', texts: ['kiitos'], salesPoint: '34567' });
    const res = matchEvents(both([p], {
      e1: [{ type: 'assign', paymentId: p.id, registrantId: 'matti-y' }],
      e2: [{ type: 'assign', paymentId: p.id, registrantId: 'matti' }],
    }, [mattiY]));
    expect(res.conflicts).toEqual([{ paymentId: p.id, eventIds: ['e2', 'e1'], winner: 'e2' }]);
    expect(auto(res.events[0]!, 'matti')).toEqual([[p.id, 'decision']]);
  });

  it('a cross suggestion names the event of the reference by id, and a reject under the other id removes it', () => {
    const p = payment({ id: 'mp:sale:1', payerName: 'Liisa Virtanen', texts: ['1834'] });
    const y = matchEvents(both([p])).events[1]!;
    expect(y.suggestions).toEqual([
      { payment: p, tier: 'certain', candidates: ['liisa'], reason: 'Maksussa on tapahtuman Pikkujoulut viite.', crossFrom: 'e2' },
    ]);
    const rejected = matchEvents(both([p], { e1: [{ type: 'reject', paymentId: p.id, registrantId: 'liisa' }] })).events[1]!;
    expect(rejected.suggestions).toEqual([]);
    expect(rejected.rejected).toEqual([p]);
  });
});
