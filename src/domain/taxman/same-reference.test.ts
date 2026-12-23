/** Two years of an event on one vakioviite: which year a payment goes to, and when the app may decide it alone. */
import { describe, expect, it } from 'vitest';
import type { EventItem } from '../catalogue';
import { both, e26, matti, paid, payment, registrant, type BothOptions } from './fixtures';
import type { EventResult, MatchResult } from './match';
import type { TaxPayment } from './payments';
import type { Decision } from './store';

const OPEN_26 = 'Samalla viitteellä on avoin tapahtuma Pikkujoulut (1.11.2026–30.11.2026) – tarkista, kumpaan maksu kuuluu.';
const DIRECT = 'Viitteellä on myös linkkejä ilman tapahtumaa – tarkista, mistä maksu on.';
const DURING_27 = 'Maksu tuli tapahtuman Pikkujoulut (1.11.2027–30.11.2027) aikana.';

const e25: EventItem = { ...e26, id: 'e25', start: '2025-11-01', due: '2025-11-30', status: 'unchecked' };
const trip: EventItem = { ...e26, id: 'trip', reference: '1847', name: 'Kevätretki', start: '2027-04-01', due: '2027-04-30' };

const liisa = registrant({ id: 'liisa', row: 3, displayName: 'Liisa Virtanen' });
const assign = (p: TaxPayment, registrantId: string): Decision => ({ type: 'assign', paymentId: p.id, registrantId });
const transfer = { channel: 'transfer', salesPoint: null } as const;

const of = (res: MatchResult, id: string): EventResult => res.events.find((e) => e.event.id === id)!;
const locked = (e: EventResult) => e.registrants.flatMap((r) => r.payments.map((l) => [r.registrant.id, l.payment.id, l.how]));

describe('rule 1: automatic only when nothing else could claim the payment', () => {
  it('the earlier event is checked: automatic', () => {
    const p = paid('2027-11-05');
    const [e] = both(p, { selected: ['e27'] }).events;
    expect(locked(e!)).toEqual([['matti', p.id, 'auto']]);
    expect(e!.suggestions).toEqual([]);
  });

  it('the earlier event is open: a suggestion that names it with its dates', () => {
    const [e] = both(paid('2027-11-05'), { e26Status: 'unchecked', selected: ['e27'] }).events;
    expect(locked(e!)).toEqual([]);
    expect(e!.suggestions).toMatchObject([{ tier: 'certain', candidates: ['matti'], reason: OPEN_26, crossFrom: null }]);
  });

  it('a later open event does not matter', () => {
    const p = paid('2026-11-05');
    for (const selected of [['e26'], ['e26', 'e27']]) {
      const res = both(p, { e26Status: 'unchecked', selected });
      expect(locked(of(res, 'e26'))).toEqual([['matti', p.id, 'auto']]);
    }
  });

  it('direct links on the reference: always a suggestion', () => {
    for (const p of [paid('2026-11-05'), paid('2027-11-05')]) {
      const res = both(p, { directRefs: ['1834'] });
      expect(res.events.flatMap(locked)).toEqual([]);
      expect(res.events.flatMap((e) => e.suggestions.map((s) => s.reason))).toEqual([DIRECT]);
    }
    const p = paid('2027-11-05');
    expect(locked(of(both(p, { directRefs: ['1847'] }), 'e27'))).toEqual([['matti', p.id, 'auto']]);
  });

  it('two open earlier events: names the latest of them', () => {
    const res = both(paid('2027-11-05'), { e26Status: 'unchecked', selected: ['e27'], others: [e25] });
    expect(res.events[0]!.suggestions.map((s) => s.reason)).toEqual([OPEN_26]);
  });

  it('the open event is named before the direct links', () => {
    const res = both(paid('2027-11-05'), { e26Status: 'unchecked', selected: ['e27'], directRefs: ['1834'] });
    expect(res.events[0]!.suggestions.map((s) => s.reason)).toEqual([OPEN_26]);
  });

  it('a pick that would not be automatic anyway gets the reason too, but a tie keeps its own', () => {
    const likely = paid('2027-11-05', { payerName: 'Matti Meikäläine' });
    const refund = paid('2027-11-05', { kind: 'refund', amountCents: -1500 });
    const o: BothOptions = { e26Status: 'unchecked', selected: ['e27'] };
    for (const p of [likely, refund]) expect(both(p, o).events[0]!.suggestions.map((s) => s.reason)).toEqual([OPEN_26]);
    const twins = [matti, { ...matti, id: 'matti-2', row: 3 }];
    const tie = both(paid('2027-11-05'), { ...o, registrants: { e27: twins } }).events[0]!;
    expect(tie.suggestions.map((s) => s.reason)).toEqual(['Kaksi yhtä hyvää vaihtoehtoa.']);
  });

  it('a decision wins over the gate', () => {
    const p = paid('2027-11-05');
    const res = both(p, { e26Status: 'unchecked', directRefs: ['1834'], decisions: { e27: [assign(p, 'matti')] } });
    expect(locked(of(res, 'e27'))).toEqual([['matti', p.id, 'decision']]);
    expect(res.events.flatMap((e) => e.suggestions)).toEqual([]);
  });
});

describe('rule 2: the name fits only the other selected year', () => {
  const p = paid('2027-11-05', { payerName: 'Liisa Virtanen' });

  it('suggests it there', () => {
    const res = both(p, { registrants: { e26: [liisa] } });
    expect(of(res, 'e26').suggestions).toEqual([
      { payment: p, tier: 'certain', candidates: ['liisa'], reason: DURING_27, crossFrom: 'e27' },
    ]);
    expect(locked(of(res, 'e26'))).toEqual([]);
    expect(of(res, 'e27')).toMatchObject({ suggestions: [], unregistered: [] });
  });

  it('a weak match is not enough', () => {
    const outi = registrant({ id: 'outi', displayName: 'Outi Virtanen' });
    const res = both(p, { registrants: { e26: [outi] } });
    expect(of(res, 'e26').suggestions).toEqual([]);
    expect(of(res, 'e27').unregistered).toEqual([p]);
  });

  it('another reference keeps the old reason', () => {
    const res = both(p, { selected: ['e27', 'trip'], others: [trip], registrants: { trip: [liisa] } });
    expect(of(res, 'trip').suggestions.map((s) => [s.reason, s.crossFrom])).toEqual([
      ['Maksussa on tapahtuman Pikkujoulut (1.11.2027–30.11.2027) viite.', 'e27'],
    ]);
  });
});

describe('rule 3: its own event is not selected', () => {
  const only26: BothOptions = { e26Status: 'unchecked', selected: ['e26'] };

  it("a weak match among the earlier event's unpaid is suggested", () => {
    const p = paid('2027-11-05', { payerName: 'Pekka Meikäläinen' });
    const res = both(p, only26);
    expect(res.events[0]!.suggestions).toEqual([
      { payment: p, tier: 'weak', candidates: ['matti'], reason: DURING_27, crossFrom: 'e27' },
    ]);
    expect(res.otherEventPayments).toBe(0);
  });

  it('a certain match is only suggested too, in either channel', () => {
    for (const p of [paid('2027-11-05'), paid('2027-11-05', transfer)]) {
      const [e] = both(p, only26).events;
      expect(locked(e!)).toEqual([]);
      expect(e!.suggestions.map((s) => [s.tier, s.reason])).toEqual([['certain', DURING_27]]);
    }
  });

  it('a tie has the same reason', () => {
    const twins = [matti, { ...matti, id: 'matti-2', row: 3 }];
    const [e] = both(paid('2027-11-05'), { ...only26, registrants: { e26: twins } }).events;
    expect(e!.suggestions).toMatchObject([{ candidates: ['matti', 'matti-2'], reason: DURING_27 }]);
  });

  it('someone who has already paid is not suggested', () => {
    const first = paid('2026-11-05');
    const res = both([paid('2027-11-05'), first], only26);
    expect(locked(res.events[0]!)).toEqual([['matti', first.id, 'auto']]);
    expect(res.events[0]!.suggestions).toEqual([]);
    expect(res.otherEventPayments).toBe(1);
  });

  it('someone marked resolved is not suggested', () => {
    const decisions = { e26: [{ type: 'resolveRegistrant', registrantId: 'matti', note: 'Käteinen' }] } as const;
    const res = both(paid('2027-11-05'), { ...only26, decisions });
    expect(res.events[0]!.suggestions).toEqual([]);
    expect(res.otherEventPayments).toBe(1);
  });

  it('no match: counted in otherEventPayments, both channels', () => {
    const mp = paid('2027-11-05', { payerName: 'Testi Asiakas' });
    const op = paid('2027-11-06', { payerName: 'Testi Asiakas', ...transfer });
    const res = both([mp, op], only26);
    expect(res.otherEventPayments).toBe(2);
    expect(res.events[0]).toMatchObject({ suggestions: [], unregistered: [], rejected: [] });
    // An earlier event without registrations cannot be compared, so the payments are counted as well.
    expect(both([mp, op], { ...only26, registrants: { e26: null } }).otherEventPayments).toBe(2);
  });

  it('a later selected event gets nothing', () => {
    const mp = paid('2026-11-05');
    const op = paid('2026-11-06', transfer);
    const res = both([mp, op], { selected: ['e27'] });
    expect(res.events[0]).toMatchObject({ suggestions: [], unregistered: [] });
    expect(locked(res.events[0]!)).toEqual([]);
    expect(res.otherEventPayments).toBe(2);
  });

  it('a rejected suggestion is counted and can be taken back', () => {
    const p = paid('2027-11-05');
    const res = both(p, { ...only26, decisions: { e26: [{ type: 'reject', paymentId: p.id, registrantId: 'matti' }] } });
    expect(res.events[0]!.suggestions).toEqual([]);
    expect(res.events[0]!.rejected).toEqual([p]);
    expect(res.otherEventPayments).toBe(1);
  });
});

describe('its own event is selected but its registrations are not ready', () => {
  const late = paid('2027-11-05');
  const not27: BothOptions = { e26Status: 'unchecked', registrants: { e27: null } };

  it('a late payment for the earlier event is suggested there', () => {
    const res = both(late, not27);
    expect(of(res, 'e26').suggestions).toEqual([
      { payment: late, tier: 'certain', candidates: ['matti'], reason: DURING_27, crossFrom: 'e27' },
    ]);
    expect(of(res, 'e27')).toMatchObject({ unregistered: [], totals: { receivedCents: 0 } });
    expect(res.notReadyPayments).toBe(0);
  });

  it('a likely match in a later event is suggested too', () => {
    const p = paid('2026-11-05');
    const res = both(p, { registrants: { e26: null } });
    expect(of(res, 'e27').suggestions).toMatchObject([
      { candidates: ['matti'], reason: 'Maksu tuli tapahtuman Pikkujoulut (1.11.2026–30.11.2026) aikana.', crossFrom: 'e26' },
    ]);
    const weak = both(paid('2026-11-05', { payerName: 'Pekka Meikäläinen' }), { registrants: { e26: null } });
    expect(of(weak, 'e27').suggestions).toEqual([]);
    expect(weak.notReadyPayments).toBe(1);
  });

  it('a weak match is suggested only among the unpaid of an earlier event', () => {
    const p = paid('2027-11-05', { payerName: 'Pekka Meikäläinen' });
    expect(of(both(p, not27), 'e26').suggestions).toMatchObject([{ tier: 'weak', reason: DURING_27, crossFrom: 'e27' }]);
    const covered = both([paid('2026-11-05'), p], not27);
    expect(of(covered, 'e26').suggestions).toEqual([]);
    expect(covered.notReadyPayments).toBe(1);
  });

  it('the rest are counted, both channels', () => {
    const stranger = { payerName: 'Testi Asiakas' };
    const res = both([paid('2027-11-05', stranger), paid('2027-11-06', { ...stranger, ...transfer })], not27);
    expect(res).toMatchObject({ notReadyPayments: 2, otherEventPayments: 0 });
    expect(res.events.flatMap((e) => [...e.suggestions, ...e.unregistered])).toEqual([]);
    expect(both(late, { registrants: { e26: null, e27: null } }).notReadyPayments).toBe(1);
  });

  it('a rejected suggestion is counted and can be taken back', () => {
    const reject: Decision = { type: 'reject', paymentId: late.id, registrantId: 'matti' };
    const res = both(late, { ...not27, decisions: { e26: [reject] } });
    expect(res.notReadyPayments).toBe(1);
    expect(of(res, 'e26')).toMatchObject({ suggestions: [], rejected: [late] });
  });

  it('a payment with two references is compared or counted only when no ready event lists it', () => {
    const p = paid('2027-11-05', { texts: ['1834 ja 1847'] });
    const o: BothOptions = { ...not27, others: [trip] };
    const hidden = both(p, { ...o, registrants: { e27: null, trip: null }, selected: ['e26', 'e27', 'trip'] });
    expect(of(hidden, 'e26').suggestions).toMatchObject([{ candidates: ['matti'], reason: DURING_27, crossFrom: 'e27' }]);
    expect(hidden).toMatchObject({ multiRef: [], notReadyPayments: 0 });
    expect(hidden.events.flatMap((e) => e.unregistered)).toEqual([]);
    // Its own event of 1834 is not selected, and the one of 1847 is not ready.
    const other = both(p, { ...o, registrants: { trip: null }, selected: ['e26', 'trip'] });
    expect(of(other, 'e26').suggestions).toMatchObject([{ reason: DURING_27, crossFrom: 'e27' }]);
    const stranger = both({ ...p, payerName: 'Testi Asiakas' }, { ...o, selected: ['e26', 'e27'] });
    expect(stranger.notReadyPayments).toBe(1);
    const listed = both(p, { ...o, selected: ['e26', 'e27', 'trip'] });
    expect(of(listed, 'trip').unregistered).toEqual([p]);
    expect(listed).toMatchObject({ multiRef: [p], notReadyPayments: 0 });
    expect(of(listed, 'e26').suggestions).toEqual([]);
  });

  it('a reference with one event works as before', () => {
    const p = paid('2027-11-05', { texts: ['1847'] });
    const res = both(p, { selected: ['e26', 'trip'], others: [trip], registrants: { trip: null } });
    expect(of(res, 'trip').unregistered).toEqual([p]);
    expect(res.notReadyPayments).toBe(0);
    expect(of(res, 'e26').suggestions).toEqual([]);
  });
});

describe('a payment decided in another event of the reference', () => {
  const LINKED_27 = 'Maksu on jo liitetty tapahtumaan Pikkujoulut (1.11.2027–30.11.2027).';
  const p = paid('2027-10-31');
  const resolve: Decision = { type: 'resolvePayment', paymentId: p.id, note: 'Palautettu' };

  it('is never automatic, but a suggestion that names the event', () => {
    for (const d of [assign(p, 'matti'), resolve]) {
      const [e] = both(p, { e26Status: 'unchecked', selected: ['e26'], decisions: { e27: [d] } }).events;
      expect(locked(e!)).toEqual([]);
      expect(e!.suggestions).toMatchObject([{ tier: 'certain', candidates: ['matti'], reason: LINKED_27, crossFrom: null }]);
    }
  });

  it('also when that event is selected but its decision cannot be applied yet', () => {
    const res = both(p, { e26Status: 'unchecked', registrants: { e27: null }, decisions: { e27: [assign(p, 'matti')] } });
    expect(of(res, 'e26').suggestions.map((s) => s.reason)).toEqual([LINKED_27]);
  });

  it('the reason wins over the others', () => {
    const later = paid('2027-11-05');
    const decisions = { e26: [assign(later, 'matti')] };
    const linked26 = 'Maksu on jo liitetty tapahtumaan Pikkujoulut (1.11.2026–30.11.2026).';
    const reasons = (payment: TaxPayment, o: BothOptions) =>
      both(payment, { e26Status: 'unchecked', ...o }).events.flatMap((e) => e.suggestions.map((s) => s.reason));
    expect(reasons(later, { selected: ['e27'], directRefs: ['1834'], decisions })).toEqual([linked26]);
    // Its own event is not selected (rule 3), and two registrants fit equally well.
    expect(reasons(later, { selected: ['e26'], decisions: { e27: [assign(later, 'matti')] } })).toEqual([LINKED_27]);
    const twins = [matti, { ...matti, id: 'matti-2', row: 3 }];
    expect(reasons(later, { selected: ['e27'], registrants: { e27: twins }, decisions })).toEqual([linked26]);
  });

  it('a reject there or a decision in an event of another reference changes nothing', () => {
    const o: BothOptions = { e26Status: 'unchecked', selected: ['e26'], others: [trip] };
    const reject: Decision = { type: 'reject', paymentId: p.id, registrantId: 'matti' };
    for (const [id, d] of [['e27', reject], ['trip', assign(p, 'matti')]] as const) {
      expect(locked(both(p, { ...o, decisions: { [id]: [d] } }).events[0]!)).toEqual([['matti', p.id, 'auto']]);
    }
  });
});

describe('a payment made at the sales point of another link on the reference', () => {
  const referencePoints = { '1834': ['12345', '34567'], '1847': ['23456'] };
  const p = paid('2027-11-05', { salesPoint: '34567' });

  it('is in the run', () => {
    expect(locked(both(p, { selected: ['e27'], referencePoints }).events[0]!)).toEqual([['matti', p.id, 'auto']]);
    const late = both(p, { e26Status: 'unchecked', selected: ['e26'], referencePoints });
    expect(late.events[0]!.suggestions.map((s) => s.reason)).toEqual([DURING_27]);
    expect(both({ ...p, payerName: 'Testi Asiakas' }, { selected: ['e26'], referencePoints }).otherEventPayments).toBe(1);
  });

  it('only with that reference', () => {
    const o: BothOptions = { selected: ['e27', 'trip'], others: [trip], referencePoints };
    for (const texts of [['kiitos'], ['1847']]) {
      const res = both({ ...p, texts }, o);
      expect(res).toMatchObject({ unmatchedNoRef: [], otherEventPayments: 0 });
      expect(res.events.flatMap((e) => [...locked(e), ...e.suggestions, ...e.unregistered])).toEqual([]);
    }
  });

  it('is left out as before when no selected event has the reference', () => {
    const res = both({ ...p, texts: ['1847'], salesPoint: '23456' }, { selected: ['e27'], others: [trip], referencePoints });
    expect(res.otherEventPayments).toBe(0);
  });
});

it("received money is counted once, in the payment's own event", () => {
  const stranger = { payerName: 'Testi Asiakas' };
  for (const [p, own, other] of [
    [paid('2026-11-05'), 'e26', 'e27'],
    [paid('2027-11-05'), 'e27', 'e26'],
    [paid('2026-11-05', stranger), 'e26', 'e27'],
    [paid('2027-11-05', { ...stranger, ...transfer }), 'e27', 'e26'],
  ] as const) {
    const res = both(p);
    expect(of(res, own).totals.receivedCents).toBe(1500);
    expect(of(res, other).totals.receivedCents).toBe(0);
  }
});

it('a decision moves the money to the chosen event, as MobilePay with a reference', () => {
  const p = paid('2027-11-05');
  const res = both(p, { decisions: { e26: [assign(p, 'matti')] } });
  expect(of(res, 'e26').totals).toMatchObject({
    receivedCents: 1500, mobilepayRef: { count: 1, cents: 1500 }, mobilepayNoRef: { count: 0, cents: 0 },
  });
  expect(of(res, 'e27').totals).toMatchObject({ receivedCents: 0, unregistered: 0, suggestions: 0 });
  expect(res.ownEvents.get(p.id)).toBe('e27');
});

it('a payment with two references is listed only in its own year of each', () => {
  const p = paid('2027-11-05', { texts: ['1834 ja 1847'] });
  const trip28 = { ...trip, id: 'trip28', start: '2028-04-01', due: '2028-04-30' };
  const res = both(p, { selected: ['e26', 'e27', 'trip', 'trip28'], others: [trip, trip28] });
  expect(res.events.filter((e) => e.unregistered.length > 0).map((e) => e.event.id)).toEqual(['e27', 'trip']);
  expect(res.multiRef).toEqual([p]);
  expect(res.ownEvents.get(p.id)).toBeNull();
  // Neither of its own events is selected.
  const none = both(p, { selected: ['e26'], others: [trip] });
  expect(none).toMatchObject({ multiRef: [], otherEventPayments: 1 });
  expect(none.events[0]).toMatchObject({ suggestions: [], unregistered: [] });
});

it('the earlier event wins between two decisions, whatever the input order', () => {
  const p = paid('2027-11-05');
  const decisions = { e27: [assign(p, 'matti')], e26: [assign(p, 'matti')] };
  for (const selected of [['e26', 'e27'], ['e27', 'e26']]) {
    const res = both(p, { selected, decisions });
    expect(res.conflicts).toEqual([{ paymentId: p.id, eventIds: ['e26', 'e27'], winner: 'e26' }]);
    expect(locked(of(res, 'e26'))).toEqual([['matti', p.id, 'decision']]);
    expect(locked(of(res, 'e27'))).toEqual([]);
  }
});

it('gives the own event of every payment, or null', () => {
  const none = payment({ id: 'none', date: '2027-11-05', texts: ['kiitos'] });
  const noEvents = payment({ id: 'no-events', date: '2027-11-05', texts: ['2045'] });
  const elsewhere = paid('2026-11-06', { salesPoint: '34567' });
  const res = both([paid('2026-11-05'), paid('2027-11-05'), none, noEvents, elsewhere], { selected: ['e27'] });
  expect(Object.fromEntries(res.ownEvents)).toEqual({
    'mp:sale:2026-11-05': 'e26', 'mp:sale:2027-11-05': 'e27', none: null, 'no-events': null, 'mp:sale:2026-11-06': 'e26',
  });
});

describe('every payment ends in exactly one place', () => {
  const outi = registrant({ id: 'outi', row: 4, displayName: 'Outi Esimerkki' });
  const pekka = registrant({ id: 'pekka', row: 5, displayName: 'Pekka Peloton' });
  // Different amounts, so that a sum shows which payments are in it.
  const mix: readonly TaxPayment[] = [
    paid('2026-11-05'),
    paid('2027-11-05'),
    paid('2027-11-06', { payerName: 'Liisa Virtanen' }),
    paid('2027-11-07', { payerName: 'Outi Virtanen', ...transfer }),
    paid('2027-11-08', { payerName: 'Testi Asiakas' }),
    paid('2027-11-09', { payerName: 'Testi Asiakas', ...transfer }),
    paid('2026-11-10', { payerName: 'Testi Asiakas', ...transfer }),
    paid('2027-11-11', { texts: ['1834 1847'] }),
    paid('2027-11-12', { payerName: 'Outi Esimerkki', texts: ['1847'] }),
    paid('2027-11-13', { payerName: 'Pekka Peloton' }),
    paid('2027-11-14', { payerName: 'Pekka Peloton', texts: ['kiitos'] }),
    paid('2027-11-15', { payerName: 'Testi Asiakas', texts: ['kiitos'] }),
    paid('2027-11-16', { payerName: 'Testi Asiakas', texts: ['2045'] }),
    paid('2027-11-17', { payerName: 'Testi Asiakas' }),
    paid('2027-11-18'),
    paid('2027-11-19', { payerName: 'Liisa Virtanen', salesPoint: '34567' }),
    paid('2026-11-20', { payerName: 'Outi Esimerkki' }),
  ].map((p, i) => ({ ...p, amountCents: 1500 + 2 ** i }));
  const [decided, resolved, used, elsewhere] = [mix[9]!, mix[13]!, mix[14]!, mix[1]!];

  const selections = [['e26'], ['e27'], ['e26', 'e27'], ['e27', 'e26'], ['e26', 'trip'], ['e26', 'e27', 'trip']];
  const cases = selections.flatMap((selected) =>
    (['checked', 'unchecked'] as const).flatMap((e26Status) =>
      [[], ['1834']].flatMap((directRefs) =>
        [[], ['e26'], ['e27'], ['e27', 'trip']]
          .filter((ids) => ids.every((id) => selected.includes(id)))
          .map((notReady) => ({ selected, e26Status, directRefs, notReady })))));

  it.each(cases)('%j', ({ notReady, ...o }) => {
    // The first ready event has decisions, and so has an event that is not selected.
    const first = o.selected.find((id) => !notReady.includes(id));
    const unselected = ['e26', 'e27', 'trip'].find((id) => !o.selected.includes(id));
    const everyone = { e26: [matti, liisa, pekka], e27: [matti, outi, pekka], trip: [liisa, outi, pekka] };
    const res = both(mix, {
      ...o,
      others: [trip],
      registrants: { ...everyone, ...Object.fromEntries(notReady.map((id) => [id, null])) },
      referencePoints: { '1834': ['12345', '34567'] },
      decisions: {
        ...(first && { [first]: [assign(decided, 'pekka'), { type: 'resolvePayment', paymentId: resolved.id, note: 'Palautettu' }] }),
        ...(unselected && { [unselected]: [assign(elsewhere, 'matti')] }),
      },
      used: [{ paymentId: used.id, eventId: 'e25' }, { paymentId: decided.id, eventId: 'e25' }],
    });

    const multi = new Set(res.multiRef.map((p) => p.id));
    const lists: Record<string, readonly string[]> = {
      matched: res.events.flatMap((e) => locked(e).map(([, id]) => id!)),
      suggested: res.events.flatMap((e) => e.suggestions.map((s) => s.payment.id)),
      unregistered: res.events.flatMap((e) => e.unregistered.map((p) => p.id)),
      resolved: res.events.flatMap((e) => e.resolvedPayments.map((x) => x.payment.id)),
      unmatched: res.unmatchedNoRef.map((p) => p.id),
    };
    const places = mix.map((p) => Object.keys(lists).filter((name) => lists[name]!.includes(p.id)));
    expect(places.filter((names) => names.length > 1)).toEqual([]);
    expect(places.filter((names) => names.length === 0)).toHaveLength(
      res.otherEventPayments + res.notReadyPayments + res.used.count,
    );
    // The decided payment is a used one too, but a decision wins.
    expect(res.used.count).toBe(first ? 1 : 2);
    if (unselected && unselected !== 'trip') expect(lists.matched).not.toContain(elsewhere.id);
    // The card of an event that is not ready shows no lists; its payments of a reference with several events are told.
    expect(res.events.filter((e) => !e.ready && e.event.reference === '1834').flatMap((e) => e.unregistered.filter((p) => !multi.has(p.id)))).toEqual([]);
    // Only a payment that names several events may be listed as unregistered twice; nobody's payment is matched twice.
    expect(new Set(lists.matched).size).toBe(lists.matched!.length);
    const single = lists.unregistered!.filter((id) => !multi.has(id));
    expect(new Set(single).size).toBe(single.length);

    const received = mix.filter((p) => [...lists.matched!, ...single].includes(p.id));
    expect(res.events.reduce((sum, e) => sum + e.totals.receivedCents, 0)).toBe(received.reduce((sum, p) => sum + p.amountCents, 0));
    if (first) expect(lists.matched).toContain(decided.id);
  });
});
