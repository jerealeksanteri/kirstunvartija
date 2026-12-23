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

  it('a reject there changes nothing', () => {
    const decisions = { e27: [{ type: 'reject', paymentId: p.id, registrantId: 'matti' }] } as const;
    expect(locked(both(p, { e26Status: 'unchecked', selected: ['e26'], decisions }).events[0]!)).toEqual([['matti', p.id, 'auto']]);
  });
});

describe('a payment decided in an event of another reference that is not selected', () => {
  const LINKED_TRIP = 'Maksu on jo liitetty tapahtumaan Kevätretki.';
  const stranger = { payerName: 'Testi Asiakas' };
  const o: BothOptions = { selected: ['e27'], others: [trip] };
  const decide = (p: TaxPayment): Decision[] => [assign(p, 'liisa'), { type: 'resolvePayment', paymentId: p.id, note: 'Palautettu' }];

  it('is never automatic, but a suggestion that names the event, in both channels', () => {
    for (const p of [paid('2027-11-05'), paid('2027-11-05', transfer)]) {
      expect(locked(both(p, o).events[0]!)).toEqual([['matti', p.id, 'auto']]);
      for (const d of decide(p)) {
        const res = both(p, { ...o, decisions: { trip: [d] } });
        expect(locked(res.events[0]!)).toEqual([]);
        expect(res.events[0]!.suggestions).toMatchObject([{ tier: 'certain', candidates: ['matti'], reason: LINKED_TRIP }]);
        expect(res.otherEventPayments).toBe(0);
      }
    }
  });

  it('without a reference its suggestion names the event, also at a tie', () => {
    const twins = [matti, { ...matti, id: 'matti-2', row: 3 }];
    for (const p of [paid('2027-11-05', { texts: ['kiitos'] }), paid('2027-11-05', { texts: ['kiitos'], ...transfer })]) {
      expect(both(p, o).events[0]!.suggestions.map((s) => s.reason)).toEqual([null]);
      for (const d of decide(p)) {
        for (const registrants of [[matti], twins]) {
          const res = both(p, { ...o, registrants: { e27: registrants }, decisions: { trip: [d] } });
          expect(res.events[0]!.suggestions.map((s) => s.reason)).toEqual([LINKED_TRIP]);
        }
      }
    }
  });

  it('without a reference and matching nobody it stays in the unmatched list, in no sum', () => {
    const p = paid('2027-11-05', { ...stranger, texts: ['kiitos'] });
    const res = both(p, { ...o, decisions: { trip: [assign(p, 'liisa')] } });
    expect(res).toMatchObject({ unmatchedNoRef: [p], otherEventPayments: 0 });
    expect(res.events[0]!.totals.receivedCents).toBe(0);
  });

  it('matching nobody it leaves the event, and the money is counted in one event only', () => {
    for (const p of [paid('2027-11-05', stranger), paid('2027-11-05', { ...stranger, ...transfer })]) {
      const run = (selected: string[]) => both(p, { ...o, selected, registrants: { trip: [liisa] }, decisions: { trip: [assign(p, 'liisa')] } });
      const res = run(['e27']);
      expect(res.otherEventPayments).toBe(1);
      expect(res.events[0]).toMatchObject({ unregistered: [], suggestions: [], totals: { receivedCents: 0 } });
      const cents = (selected: string[]) => run(selected).events.map((e) => e.totals.receivedCents);
      expect([cents(['trip']), cents(['e27', 'trip'])]).toEqual([[1500], [0, 1500]]);
    }
  });

  it('a pair rejected here is counted, and can still be taken back', () => {
    const p = paid('2027-11-05');
    const decisions = { e27: [{ type: 'reject', paymentId: p.id, registrantId: 'matti' }], trip: [assign(p, 'liisa')] } as const;
    const res = both(p, { ...o, decisions });
    expect(res.otherEventPayments).toBe(1);
    expect(res.events[0]).toMatchObject({ unregistered: [], suggestions: [], rejected: [p] });
  });

  it('is counted when its own event is not ready, also with one event on the reference', () => {
    const own = { ...stranger, texts: ['1847'] };
    const p = paid('2027-11-05', own);
    const one = both(p, { selected: ['trip'], others: [trip], registrants: { trip: null }, decisions: { e27: [assign(p, 'matti')] } });
    expect(one).toMatchObject({ otherEventPayments: 1, notReadyPayments: 0 });
    expect(one.events[0]!.unregistered).toEqual([]);
    const q = paid('2027-11-05', stranger);
    const several = both(q, { ...o, registrants: { e27: null }, decisions: { trip: [assign(q, 'liisa')] } });
    expect(several).toMatchObject({ otherEventPayments: 1, notReadyPayments: 0 });
  });

  it('the reason wins where the payment is suggested outside its own event', () => {
    const p = paid('2027-11-05', { payerName: 'Liisa Virtanen' });
    const party: EventItem = { ...trip, id: 'party', reference: '1850', name: 'Vappu' };
    const cross = both(p, { selected: ['e27', 'trip'], others: [trip, party], registrants: { trip: [liisa] }, decisions: { party: [assign(p, 'x')] } });
    expect(of(cross, 'trip').suggestions).toMatchObject([{ reason: 'Maksu on jo liitetty tapahtumaan Vappu.', crossFrom: 'e27' }]);
    // Decided in the other year of its own reference, but suggested to an event of another one.
    const year = both(p, { e26Status: 'unchecked', selected: ['e27', 'trip'], others: [trip], registrants: { trip: [liisa] }, decisions: { e26: [assign(p, 'x')] } });
    expect(of(year, 'trip').suggestions.map((s) => s.reason)).toEqual(['Maksu on jo liitetty tapahtumaan Pikkujoulut (1.11.2026–30.11.2026).']);
    // Its own event is not selected.
    const m = paid('2027-11-05');
    const late = both(m, { e26Status: 'unchecked', selected: ['e26'], others: [trip], decisions: { trip: [assign(m, 'liisa')] } });
    expect(late.events[0]!.suggestions).toMatchObject([{ reason: LINKED_TRIP, crossFrom: 'e27' }]);
  });

  it('with two references it stays in the events that show it, and is counted when none does', () => {
    const party: EventItem = { ...trip, id: 'party', reference: '1850', name: 'Vappu' };
    const p = paid('2027-11-05', { texts: ['1847 1850'] });
    const t: BothOptions = { selected: ['trip', 'party'], others: [trip, party], decisions: { e27: [assign(p, 'matti')] } };
    const shown = both(p, { ...t, registrants: { party: null } });
    expect(shown).toMatchObject({ multiRef: [p], otherEventPayments: 0 });
    expect(of(shown, 'trip').unregistered).toEqual([p]);
    expect(shown.events.map((e) => e.totals.receivedCents)).toEqual([0, 0]);
    const hidden = both(p, { ...t, registrants: { trip: null, party: null } });
    expect(hidden).toMatchObject({ multiRef: [], otherEventPayments: 1 });
    expect(hidden.events.flatMap((e) => e.unregistered)).toEqual([]);
  });

  it('a decision in a selected event is applied as before', () => {
    const p = paid('2027-11-05');
    const res = both(p, { selected: ['e27', 'trip'], others: [trip], registrants: { trip: [liisa] }, decisions: { trip: [assign(p, 'liisa')] } });
    expect(locked(of(res, 'trip'))).toEqual([['liisa', p.id, 'decision']]);
    expect(of(res, 'e27')).toMatchObject({ suggestions: [], unregistered: [], totals: { receivedCents: 0 } });
    expect(res.conflicts).toEqual([]);
  });
});

describe('a payment made at the sales point of another link on the reference', () => {
  const referencePoints = { '1834': ['12345', '34567'], '1847': ['23456'] };
  const p = paid('2027-11-05', { salesPoint: '34567' });

  const strange = (dates: string) => `Maksu tuli myyntipaikkaan, jota ei ole tapahtuman Pikkujoulut (${dates}) linkeissä.`;
  const STRANGE_26 = strange('1.11.2026–30.11.2026');
  const STRANGE_27 = strange('1.11.2027–30.11.2027');
  const reasons = (payment: TaxPayment, o: BothOptions) => {
    const res = both(payment, { referencePoints, ...o });
    expect(res.events.flatMap(locked)).toEqual([]);
    return res.events.flatMap((e) => e.suggestions.map((s) => [e.event.id, s.reason]));
  };

  it('is never automatic, but a suggestion', () => {
    // Through the link of 2027 before its start, and through the link of 2026 when that year is already checked.
    expect(reasons(paid('2027-10-20', { salesPoint: '34567' }), { e26Status: 'unchecked', selected: ['e26'] })).toEqual([['e26', STRANGE_26]]);
    expect(reasons(p, { selected: ['e27'] })).toEqual([['e27', STRANGE_27]]);
  });

  it('also when the other selected year has the sales point', () => {
    expect(reasons(p, { salesPoints: { e26: ['34567'] } })).toEqual([['e27', STRANGE_27]]);
    const own = both(p, { salesPoints: { e27: ['34567'] }, referencePoints });
    expect(locked(of(own, 'e27'))).toEqual([['matti', p.id, 'auto']]);
  });

  it('also at the event sales point, when it is in no link of the reference', () => {
    const o: BothOptions = { selected: ['e27'], salesPoints: { e27: ['34567'] }, referencePoints: { '1834': ['34567'] } };
    expect(reasons(paid('2027-11-05'), o)).toEqual([['e27', STRANGE_27]]);
  });

  it('also when the other link has no event', () => {
    const res = both({ ...p, texts: ['1847'] }, {
      selected: ['trip'], others: [trip], directRefs: ['1847'], referencePoints: { '1847': ['12345', '34567'] },
    });
    expect(res.events[0]!.suggestions.map((s) => s.reason)).toEqual(['Maksu tuli myyntipaikkaan, jota ei ole tapahtuman Kevätretki linkeissä.']);
  });

  it('the reason comes before the open event and the direct links, but after an earlier decision and a tie', () => {
    const o: BothOptions = { e26Status: 'unchecked', selected: ['e27'], directRefs: ['1834'] };
    expect(reasons(p, o)).toEqual([['e27', STRANGE_27]]);
    expect(reasons(p, { ...o, decisions: { e26: [assign(p, 'matti')] } })).toEqual([
      ['e27', 'Maksu on jo liitetty tapahtumaan Pikkujoulut (1.11.2026–30.11.2026).'],
    ]);
    const twins = [matti, { ...matti, id: 'matti-2', row: 3 }];
    expect(reasons(p, { ...o, registrants: { e27: twins } })).toEqual([['e27', 'Kaksi yhtä hyvää vaihtoehtoa.']]);
  });

  it('a transfer has no sales point, and a reference with one event works as before', () => {
    const t = paid('2027-11-05', transfer);
    expect(locked(both(t, { selected: ['e27'], salesPoints: { e27: ['34567'] }, referencePoints }).events[0]!)).toEqual([['matti', t.id, 'auto']]);
    // Paid at the event sales point, which is in no link of the only event.
    const one = paid('2027-11-05', { texts: ['1847'] });
    const res = both(one, { selected: ['trip'], others: [trip], salesPoints: { trip: ['23456'] }, referencePoints });
    expect(locked(res.events[0]!)).toEqual([['matti', one.id, 'auto']]);
  });

  it('is in the run', () => {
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

describe('a payment decided in an event that is not selected and matching nobody here', () => {
  const p = paid('2027-11-05', { payerName: 'Testi Asiakas' });
  const resolve: Decision = { type: 'resolvePayment', paymentId: p.id, note: 'Palautettu' };

  it('leaves the event and is counted among the others, in both channels', () => {
    for (const payment of [p, { ...p, ...transfer }]) {
      for (const d of [assign(p, 'matti'), resolve]) {
        const res = both(payment, { e26Status: 'unchecked', selected: ['e27'], decisions: { e26: [d] } });
        expect(res.otherEventPayments).toBe(1);
        expect(res.events[0]).toMatchObject({ unregistered: [], suggestions: [], totals: { receivedCents: 0 } });
      }
    }
  });

  it('the money is counted in one year only, whichever is selected', () => {
    const decisions = { e26: [assign(p, 'matti')] };
    const cents = (selected: string[]) =>
      both(p, { e26Status: 'unchecked', selected, decisions }).events.map((e) => e.totals.receivedCents);
    expect([cents(['e26']), cents(['e27']), cents(['e26', 'e27'])]).toEqual([[1500], [0], [1500, 0]]);
  });

  it('a pair rejected here can still be taken back', () => {
    const m = paid('2027-11-05');
    const decisions = { e27: [{ type: 'reject', paymentId: m.id, registrantId: 'matti' }], e26: [assign(m, 'matti')] } as const;
    const res = both(m, { e26Status: 'unchecked', selected: ['e27'], decisions });
    expect(res.otherEventPayments).toBe(1);
    expect(res.events[0]).toMatchObject({ unregistered: [], rejected: [m] });
  });

  it('is not told as a payment of an event that is not ready', () => {
    const res = both(p, { e26Status: 'unchecked', selected: ['e27'], registrants: { e27: null }, decisions: { e26: [assign(p, 'matti')] } });
    expect(res).toMatchObject({ otherEventPayments: 1, notReadyPayments: 0 });
  });

  it('with two references it stays in the event of the other reference', () => {
    const two = { ...p, texts: ['1834 ja 1847'] };
    const o: BothOptions = { e26Status: 'unchecked', others: [trip], decisions: { e26: [assign(p, 'matti')] } };
    const res = both(two, { ...o, selected: ['e27', 'trip'] });
    expect(res.events.filter((e) => e.unregistered.length > 0).map((e) => e.event.id)).toEqual(['trip']);
    expect(res).toMatchObject({ otherEventPayments: 0, multiRef: [two] });
    const alone = both(two, { ...o, selected: ['e27'] });
    expect(alone.events[0]!.unregistered).toEqual([]);
    expect(alone).toMatchObject({ otherEventPayments: 1, multiRef: [] });
  });

  it('with two references it is counted when the event of the other reference is not ready', () => {
    const liisas = paid('2027-11-05', { payerName: 'Liisa Virtanen', texts: ['1834 1847'] });
    const res = both(liisas, {
      e26Status: 'unchecked', others: [trip], selected: ['e27', 'trip'], registrants: { e27: [liisa], trip: null },
      decisions: { e26: [assign(liisas, 'matti')] },
    });
    expect(res.events.flatMap((e) => [...e.unregistered, ...e.suggestions])).toEqual([]);
    expect(res).toMatchObject({ otherEventPayments: 1, notReadyPayments: 0, multiRef: [] });
  });

  it('stays when the decision is in a selected event without the registrant', () => {
    const stale = both(p, { e26Status: 'unchecked', decisions: { e26: [assign(p, 'nimi:poistunut')] } });
    expect(of(stale, 'e27').unregistered).toEqual([p]);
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
    paid('2026-11-21', { salesPoint: '34567' }),
    paid('2027-11-22', { payerName: 'Pekka Peloton', salesPoint: '34567' }),
    paid('2027-11-23', { payerName: 'Liisa Virtanen', texts: ['1834 1847'] }),
    paid('2027-11-24', { payerName: 'Pekka Peloton', texts: ['kiitos'] }),
    paid('2027-11-25', { payerName: 'Testi Asiakas', texts: ['kiitos'] }),
    paid('2027-11-26', { payerName: 'Outi Esimerkki', texts: ['1847'] }),
  ].map((p, i) => ({ ...p, amountCents: 1500 + 2 ** i }));
  const [decided, resolved, used] = [mix[9]!, mix[13]!, mix[14]!];
  // Decided in the event that is not selected, whichever its reference is: a registrant's payment, strangers' of both
  // years, two without a reference and one with the other reference.
  const elsewhere = [mix[1]!, mix[4]!, mix[6]!, mix[20]!, mix[21]!, mix[22]!];
  const twoRefs = mix[19]!;

  const selections = [['e26'], ['e27'], ['e26', 'e27'], ['e27', 'e26'], ['e26', 'trip'], ['e27', 'trip'], ['e26', 'e27', 'trip']];
  const cases = selections.flatMap((selected) =>
    (['checked', 'unchecked'] as const).flatMap((e26Status) =>
      [[], ['1834']].flatMap((directRefs) =>
        [[], ['e26'], ['e27'], ['trip'], ['e27', 'trip']]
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
        ...(unselected && { [unselected]: [...elsewhere, twoRefs].map((p) => assign(p, 'matti')) }),
      },
      used: [{ paymentId: used.id, eventId: 'e25' }, { paymentId: decided.id, eventId: 'e25' }],
    });

    const multi = new Set(res.multiRef.map((p) => p.id));
    // The card of an event that is not ready shows no lists: only with one event per reference is that enough.
    const shown = (e: EventResult, p: TaxPayment) => e.ready || !p.texts.join(' ').includes('1834');
    const lists: Record<string, readonly string[]> = {
      matched: res.events.flatMap((e) => locked(e).map(([, id]) => id!)),
      suggested: res.events.flatMap((e) => e.suggestions.map((s) => s.payment.id)),
      unregistered: res.events.flatMap((e) => e.unregistered.filter((p) => shown(e, p)).map((p) => p.id)),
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
    if (unselected) {
      const here = [...lists.matched!, ...lists.unregistered!];
      expect(elsewhere.filter((p) => here.includes(p.id))).toEqual([]);
      const reasons = res.events.flatMap((e) => e.suggestions.filter((s) => elsewhere.includes(s.payment)).map((s) => s.reason));
      expect(reasons.filter((reason) => !reason?.startsWith('Maksu on jo liitetty tapahtumaan'))).toEqual([]);
    }
    // Automatic only from the event's own sales points.
    const auto = res.events.flatMap((e) => e.registrants.flatMap((r) => r.payments.filter((l) => l.how === 'auto').map((l) => l.payment.salesPoint)));
    expect(auto).not.toContain('34567');
    const hidden = res.events.flatMap((e) => e.unregistered.filter((p) => !shown(e, p)));
    expect(hidden.filter((p) => !lists.unregistered!.includes(p.id))).toEqual([]);
    // Only a payment that names several events may be listed as unregistered twice; nobody's payment is matched twice.
    expect(new Set(lists.matched).size).toBe(lists.matched!.length);
    const single = lists.unregistered!.filter((id) => !multi.has(id));
    expect(new Set(single).size).toBe(single.length);

    const received = mix.filter((p) => [...lists.matched!, ...single].includes(p.id));
    expect(res.events.reduce((sum, e) => sum + e.totals.receivedCents, 0)).toBe(received.reduce((sum, p) => sum + p.amountCents, 0));
    if (first) expect(lists.matched).toContain(decided.id);
  });
});
