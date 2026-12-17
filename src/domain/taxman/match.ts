/** Decides which registrant each payment belongs to, and checks the amounts. Spec §4 "Täsmäytys". */
import { formatCents } from '../bookkeeping/values';
import type { TaxEvent } from './events';
import { bestTier, nameWords, TIER_RANK, type Tier } from './names';
import type { TaxPayment } from './payments';
import { findReferences } from './references';
import type { Registrant } from './registrations';
import type { Decision } from './store';

export type RegistrantStatus = 'paid' | 'unpaid' | 'short' | 'double' | 'multiple' | 'over' | 'unchecked' | 'resolved';

export interface RegistrantResult {
  readonly registrant: Registrant;
  readonly payments: readonly { readonly payment: TaxPayment; readonly how: 'auto' | 'decision' }[];
  readonly paidCents: number;
  readonly status: RegistrantStatus;
  /** The Finnish amount message from §4 "Summan tarkistus". */
  readonly message: string | null;
  /** resolveRegistrant note */
  readonly note: string | null;
}

export interface Suggestion {
  readonly payment: TaxPayment;
  readonly tier: Tier;
  /** Registrant ids, sorted. */
  readonly candidates: readonly string[];
  /** 'Maksussa on tapahtuman <nimi> viite.' | 'Kaksi yhtä hyvää vaihtoehtoa.' | null */
  readonly reason: string | null;
  /** Reference of the event whose reference the payment carries. */
  readonly crossFrom: string | null;
}

export interface Channel {
  readonly count: number;
  readonly cents: number;
}

export interface EventTotals {
  readonly expectedCents: number;
  readonly registrants: number;
  readonly unmapped: number;
  readonly resolved: number;
  readonly receivedCents: number;
  readonly mobilepayRef: Channel;
  readonly mobilepayNoRef: Channel;
  readonly transfer: Channel;
  readonly paid: number;
  readonly suggestions: number;
  readonly unpaid: number;
  readonly unregistered: number;
  readonly deviations: number;
}

export interface EventResult {
  readonly event: TaxEvent;
  readonly ready: boolean;
  readonly notReadyReason: string | null;
  readonly registrants: readonly RegistrantResult[];
  readonly suggestions: readonly Suggestion[];
  /** ❓ Paid without registering. */
  readonly unregistered: readonly TaxPayment[];
  readonly resolvedPayments: readonly { readonly payment: TaxPayment; readonly note: string }[];
  readonly totals: EventTotals;
}

export interface MatchInput {
  readonly events: readonly {
    readonly event: TaxEvent;
    readonly registrants: readonly Registrant[] | null;
    readonly notReadyReason: string | null;
  }[];
  readonly payments: readonly TaxPayment[];
  readonly knownRefs: ReadonlySet<string>;
  readonly eventSalesPoint: string;
  readonly today: string;
  readonly decisions: Readonly<Record<string, readonly Decision[]>>;
}

export interface MatchResult {
  readonly events: readonly EventResult[];
  /** Stage 2 MobilePay payments without a suggestion. */
  readonly unmatchedNoRef: readonly TaxPayment[];
  readonly otherEventPayments: number;
  readonly multiRef: readonly TaxPayment[];
}

const TIE = 'Kaksi yhtä hyvää vaihtoehtoa.';

const euros = (cents: number) => `${formatCents(cents)} €`;

export function amountStatus(
  expected: number | null,
  payments: readonly number[],
  prices: readonly number[],
): { status: RegistrantStatus; message: string | null } {
  if (payments.length === 0) return { status: 'unpaid', message: null };
  if (expected === null) return { status: 'unchecked', message: null };
  const sum = payments.reduce((a, b) => a + b, 0);
  if (sum === expected) return { status: 'paid', message: null };
  if (sum > 0 && sum < expected) {
    return { status: 'short', message: `Maksettu ${euros(sum)} / odotettu ${euros(expected)} – puuttuu ${euros(expected - sum)}.` };
  }
  if (sum <= 0) return { status: 'unpaid', message: null };
  const positive = payments.filter((c) => c > 0);
  if (positive.length >= 2 && expected > 0 && sum % expected === 0) {
    return { status: 'double', message: 'Maksettu kahdesti – palauta ylimääräinen maksu.' };
  }
  const single = positive.length === 1 ? positive[0]! : null;
  if (single !== null && prices.some((p) => p > 0 && single % p === 0 && single / p >= 2)) {
    return { status: 'multiple', message: `Maksu on ${euros(single)} – maksoiko useammasta lipusta?` };
  }
  return { status: 'over', message: `Maksettu ${euros(sum)}, odotettu ${euros(expected)}.` };
}

const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The stable, total payment order: date, then amount, then id. */
const byPaymentKey = (a: TaxPayment, b: TaxPayment) =>
  cmpStr(a.date, b.date) || a.amountCents - b.amountCents || cmpStr(a.id, b.id);

const byRow = (a: Registrant, b: Registrant) => a.row - b.row || cmpStr(a.id, b.id);

/** A payment considered for one event. Task 10 adds stage 2 and cross-assigned candidates. */
interface Candidate {
  readonly payment: TaxPayment;
  /** The payment carries this event's own reference. */
  readonly ownRef: boolean;
  readonly crossFrom: string | null;
}

interface Locked {
  readonly payment: TaxPayment;
  readonly how: 'auto' | 'decision';
}

/** Mutable working state of one event while payments are assigned. */
interface EventWork {
  readonly registrants: readonly Registrant[];
  readonly locked: Map<string, Locked[]>;
  readonly suggestions: Suggestion[];
  readonly unregistered: TaxPayment[];
}

/** Best tier of a registrant against a payment's name sources (§4 "Varmuustasot"). */
function pairTier(r: Registrant, payerWords: readonly string[], messageWords: readonly string[]): Tier {
  const byName = bestTier(r.nameSources, [payerWords, messageWords]);
  const byPayer = bestTier(r.payerSources, [payerWords]);
  return TIER_RANK[byPayer] > TIER_RANK[byName] ? byPayer : byName;
}

const lockedSum = (work: EventWork, id: string) =>
  (work.locked.get(id) ?? []).reduce((s, l) => s + l.payment.amountCents, 0);

function isCovered(work: EventWork, r: Registrant): boolean {
  const locked = work.locked.get(r.id) ?? [];
  if (r.expectedCents === null) return locked.length > 0;
  return lockedSum(work, r.id) >= r.expectedCents;
}

function lock(work: EventWork, r: Registrant, payment: TaxPayment, how: Locked['how']): void {
  const list = work.locked.get(r.id);
  if (list) list.push({ payment, how });
  else work.locked.set(r.id, [{ payment, how }]);
}

/** Stage 1: payments whose only known reference is this event's. */
function stageOneCandidates(event: TaxEvent, refs: ReadonlyMap<string, readonly string[]>, payments: readonly TaxPayment[]): Candidate[] {
  return payments
    .filter((p) => {
      const found = refs.get(p.id) ?? [];
      return found.length === 1 && found[0] === event.reference;
    })
    .map((payment) => ({ payment, ownRef: true, crossFrom: null }));
}

/** §4 "Kohdistus tapahtuman sisällä", steps 2–4. Refunds are never automatic (Ratkaistut kysymykset 2). */
function assign(work: EventWork, candidates: readonly Candidate[]): void {
  const scored = candidates.map((c) => {
    const payerWords = nameWords(c.payment.payerName);
    const messageWords = nameWords(c.payment.texts.join(' '));
    const tiers = work.registrants.map((r) => ({ r, tier: pairTier(r, payerWords, messageWords) }));
    const best = tiers.reduce<Tier>((b, t) => (TIER_RANK[t.tier] > TIER_RANK[b] ? t.tier : b), 'none');
    return { c, tiers, best };
  });
  scored.sort(
    (a, b) =>
      TIER_RANK[b.best] - TIER_RANK[a.best] || cmpStr(a.c.payment.date, b.c.payment.date) || cmpStr(a.c.payment.id, b.c.payment.id),
  );

  for (const { c, tiers, best } of scored) {
    if (best === 'none') {
      work.unregistered.push(c.payment);
      continue;
    }
    const atBest = tiers.filter((t) => t.tier === best).map((t) => t.r);
    const open = atBest.filter((r) => !isCovered(work, r));
    // When every best-tier registrant is covered, they all stay; a sole one can still be auto (it shows `double`).
    const pool = open.length > 0 ? open : atBest;
    const unique = pool.length === 1;
    let pick: Registrant | null = unique ? pool[0]! : null;
    if (pick === null) {
      const exact = pool.filter(
        (r) => r.expectedCents !== null && r.expectedCents - lockedSum(work, r.id) === c.payment.amountCents,
      );
      if (exact.length === 1) pick = exact[0]!;
    }
    if (pick === null) {
      work.suggestions.push({
        payment: c.payment, tier: best, candidates: pool.map((r) => r.id).sort(cmpStr), reason: TIE, crossFrom: c.crossFrom,
      });
    } else if (best === 'certain' && unique && c.ownRef && c.payment.kind === 'payment') {
      lock(work, pick, c.payment, 'auto');
    } else {
      work.suggestions.push({ payment: c.payment, tier: best, candidates: [pick.id], reason: null, crossFrom: c.crossFrom });
    }
  }
}

const DEVIATIONS: readonly RegistrantStatus[] = ['short', 'double', 'multiple', 'over', 'unchecked'];

const channel = (ps: readonly TaxPayment[]): Channel => ({
  count: ps.length,
  cents: ps.reduce((s, p) => s + p.amountCents, 0),
});

function assemble(
  event: TaxEvent,
  ready: boolean,
  notReadyReason: string | null,
  work: EventWork,
  refs: ReadonlyMap<string, readonly string[]>,
): EventResult {
  const registrants: RegistrantResult[] = work.registrants.map((registrant) => {
    const payments = [...(work.locked.get(registrant.id) ?? [])].sort((a, b) => byPaymentKey(a.payment, b.payment));
    const amounts = payments.map((l) => l.payment.amountCents);
    const { status, message } = amountStatus(registrant.expectedCents, amounts, event.pricesCents);
    return { registrant, payments, paidCents: amounts.reduce((s, a) => s + a, 0), status, message, note: null };
  });
  const suggestions = [...work.suggestions].sort((a, b) => byPaymentKey(a.payment, b.payment));
  const unregistered = [...work.unregistered].sort(byPaymentKey);

  const carriesRef = (p: TaxPayment) => (refs.get(p.id) ?? []).includes(event.reference);
  const received = [
    ...registrants.flatMap((r) => r.payments.map((l) => l.payment)),
    ...unregistered.filter(carriesRef),
  ];
  const mobilepay = received.filter((p) => p.channel === 'mobilepay');
  const count = (pred: (r: RegistrantResult) => boolean) => registrants.filter(pred).length;

  const totals: EventTotals = {
    expectedCents: registrants
      .filter((r) => r.status !== 'resolved')
      .reduce((s, r) => s + (r.registrant.expectedCents ?? 0), 0),
    registrants: registrants.length,
    unmapped: count((r) => r.registrant.expectedCents === null),
    resolved: count((r) => r.status === 'resolved'),
    receivedCents: channel(received).cents,
    mobilepayRef: channel(mobilepay.filter(carriesRef)),
    mobilepayNoRef: channel(mobilepay.filter((p) => !carriesRef(p))),
    transfer: channel(received.filter((p) => p.channel === 'transfer')),
    paid: count((r) => r.status === 'paid'),
    suggestions: suggestions.length,
    unpaid: count((r) => r.status === 'unpaid'),
    unregistered: unregistered.length,
    deviations: count((r) => DEVIATIONS.includes(r.status)),
  };

  return { event, ready, notReadyReason, registrants, suggestions, unregistered, resolvedPayments: [], totals };
}

/** Relies on unique payment ids (readPaymentFiles de-duplicates them in payments.ts). */
export function matchEvents(input: MatchInput): MatchResult {
  const payments = [...input.payments].sort(byPaymentKey);
  const refs = new Map(payments.map((p) => [p.id, findReferences(p.texts.join(' '), input.knownRefs)] as const));

  const events = input.events.map(({ event, registrants, notReadyReason }) => {
    const candidates = stageOneCandidates(event, refs, payments);
    const work: EventWork = {
      registrants: registrants ? [...registrants].sort(byRow) : [],
      locked: new Map(),
      suggestions: [],
      unregistered: [],
    };
    if (registrants === null) {
      work.unregistered.push(...candidates.map((c) => c.payment));
      return assemble(event, false, notReadyReason, work, refs);
    }
    // Task 10: lock assign decisions and drop rejected pairs here, before the assignment loop.
    assign(work, candidates);
    return assemble(event, true, null, work, refs);
  });

  return { events, unmatchedNoRef: [], otherEventPayments: 0, multiRef: [] };
}
