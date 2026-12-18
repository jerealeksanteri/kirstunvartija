/** Decides which registrant each payment belongs to, and checks the amounts. Spec §4 "Täsmäytys". */
import { formatCents } from '../bookkeeping/values';
import { compareRefs, type TaxEvent } from './events';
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
  /** Registrants marked resolved (not in the expected amount). */
  readonly resolvedRegistrants: number;
  readonly receivedCents: number;
  readonly mobilepayRef: Channel;
  readonly mobilepayNoRef: Channel;
  readonly transfer: Channel;
  /** Payments listed in this event that carry several known references: R11 keeps them out of the received amount. */
  readonly multiRef: Channel;
  /** Payments marked resolved in this event: they are not in the received amount either. */
  readonly resolved: Channel;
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
  /**
   * Payments with a reject under this event that are in none of this event's lists, not taken by a decision and not in
   * the run-level unmatched list (so Kumoa stays reachable). Another event may still list them, for example as a suggestion.
   */
  readonly rejected: readonly TaxPayment[];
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
  /**
   * Stage 2 payments without a suggestion in any event: MobilePay ones inside some event's window, and OP transfers
   * inside the window of an event whose price they are a multiple of.
   */
  readonly unmatchedNoRef: readonly TaxPayment[];
  readonly otherEventPayments: number;
  readonly multiRef: readonly TaxPayment[];
  /**
   * R12: payments of this run that are assigned or resolved under two or more event references. `winner` is the
   * reference whose decision is applied. Sorted by payment id.
   */
  readonly conflicts: readonly DecisionConflict[];
}

export interface DecisionConflict {
  readonly paymentId: string;
  /** Sorted by compareRefs; may include events that are not selected. */
  readonly refs: readonly string[];
  readonly winner: string;
}

const TIE = 'Kaksi yhtä hyvää vaihtoehtoa.';

const euros = (cents: number) => `${formatCents(cents)} €`;

export function amountStatus(
  expected: number | null,
  payments: readonly number[],
  prices: readonly number[],
): { status: RegistrantStatus; message: string | null } {
  const sum = payments.reduce((a, b) => a + b, 0);
  // Nothing expected and nothing (net) paid: there is nothing to chase.
  if (expected === 0 && sum === 0) return { status: 'paid', message: null };
  if (payments.length === 0) return { status: 'unpaid', message: null };
  if (expected === null) return { status: 'unchecked', message: null };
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

/** A payment considered for one event in the assignment loop (stage 1 and cross-assigned). */
interface Candidate {
  readonly payment: TaxPayment;
  /** The payment carries this event's own reference. */
  readonly ownRef: boolean;
  /** Reference of the event whose reference a cross-assigned payment carries. */
  readonly crossFrom: string | null;
  /** 'Maksussa on tapahtuman <nimi> viite.' for a cross-assigned payment. */
  readonly crossReason: string | null;
}

interface Locked {
  readonly payment: TaxPayment;
  readonly how: 'auto' | 'decision';
}

/** Mutable working state of one event while payments are assigned. */
interface EventWork {
  readonly event: TaxEvent;
  readonly ready: boolean;
  readonly notReadyReason: string | null;
  readonly registrants: readonly Registrant[];
  readonly byId: ReadonlyMap<string, Registrant>;
  readonly locked: Map<string, Locked[]>;
  readonly suggestions: Suggestion[];
  readonly unregistered: TaxPayment[];
  readonly resolvedPayments: { readonly payment: TaxPayment; readonly note: string }[];
  /** Rejected (payment, registrant) pairs, see `pairKey`. */
  readonly rejected: Set<string>;
  /** Payments with any reject in this event, even one naming an absent registrant (R10: never automatic here). */
  readonly rejectedPayments: Set<string>;
  /** resolveRegistrant notes by registrant id. */
  readonly notes: Map<string, string>;
}

interface Scored {
  readonly r: Registrant;
  readonly tier: Tier;
}

const pairKey = (paymentId: string, registrantId: string) => `${paymentId}\n${registrantId}`;

/** Best tier of a registrant against a payment's name sources (§4 "Varmuustasot"). */
function pairTier(r: Registrant, payerWords: readonly string[], messageWords: readonly string[]): Tier {
  const byName = bestTier(r.nameSources, [payerWords, messageWords]);
  const byPayer = bestTier(r.payerSources, [payerWords]);
  return TIER_RANK[byPayer] > TIER_RANK[byName] ? byPayer : byName;
}

/** Every registrant's tier for the payment; a rejected pair scores `none` (§4 step 5). */
function scoreTiers(work: EventWork, payment: TaxPayment): Scored[] {
  const payerWords = nameWords(payment.payerName);
  const messageWords = nameWords(payment.texts.join(' '));
  return work.registrants.map((r) => ({
    r,
    tier: work.rejected.has(pairKey(payment.id, r.id)) ? 'none' : pairTier(r, payerWords, messageWords),
  }));
}

const topTier = (tiers: readonly Scored[]): Tier =>
  tiers.reduce<Tier>((b, t) => (TIER_RANK[t.tier] > TIER_RANK[b] ? t.tier : b), 'none');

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

/**
 * §4 step 3 over the registrants at the payment's best tier. `unique` holds when one registrant
 * remained before the amount rule (R8: only then can the pick be automatic).
 */
function choose(work: EventWork, atBest: readonly Registrant[], amountCents: number) {
  const open = atBest.filter((r) => !isCovered(work, r));
  // When every best-tier registrant is covered, they all stay; a sole one can still be auto (it shows `double`).
  const pool = open.length > 0 ? open : atBest;
  const unique = pool.length === 1;
  let pick: Registrant | null = unique ? pool[0]! : null;
  if (pick === null) {
    const exact = pool.filter((r) => r.expectedCents !== null && r.expectedCents - lockedSum(work, r.id) === amountCents);
    if (exact.length === 1) pick = exact[0]!;
  }
  return { pool, unique, pick };
}

/** §4 "Kohdistus tapahtuman sisällä", steps 2–4. Refunds are never automatic (Ratkaistut kysymykset 2). */
function assign(work: EventWork, candidates: readonly Candidate[]): void {
  const scored = candidates.map((c) => {
    const tiers = scoreTiers(work, c.payment);
    return { c, tiers, best: topTier(tiers) };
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
    const { pool, unique, pick } = choose(work, atBest, c.payment.amountCents);
    if (pick === null) {
      work.suggestions.push({
        payment: c.payment, tier: best, candidates: pool.map((r) => r.id).sort(cmpStr), reason: c.crossReason ?? TIE, crossFrom: c.crossFrom,
      });
    } else if (best === 'certain' && unique && c.ownRef && c.payment.kind === 'payment' && !work.rejectedPayments.has(c.payment.id)) {
      lock(work, pick, c.payment, 'auto');
    } else {
      work.suggestions.push({ payment: c.payment, tier: best, candidates: [pick.id], reason: c.crossReason, crossFrom: c.crossFrom });
    }
  }
}

/**
 * §4 "Vaihe 2" for one event: the best tier among the registrants not yet covered and not resolved, at least weak.
 * Always a suggestion. Returns whether one was made.
 */
function suggestWithoutRef(work: EventWork, payment: TaxPayment): boolean {
  const tiers = scoreTiers(work, payment).filter((t) => !isCovered(work, t.r) && !work.notes.has(t.r.id));
  const best = topTier(tiers);
  if (TIER_RANK[best] < TIER_RANK.weak) return false;
  const atBest = tiers.filter((t) => t.tier === best).map((t) => t.r);
  const { pool, pick } = choose(work, atBest, payment.amountCents);
  work.suggestions.push(
    pick === null
      ? { payment, tier: best, candidates: pool.map((r) => r.id).sort(cmpStr), reason: TIE, crossFrom: null }
      : { payment, tier: best, candidates: [pick.id], reason: null, crossFrom: null },
  );
  return true;
}

/** §4 "Väärä viite": the selected ready events other than `own` where the payer matches at least likely. */
function crossTargets(own: EventWork, works: readonly EventWork[], payment: TaxPayment): EventWork[] {
  if (!own.ready || TIER_RANK[topTier(scoreTiers(own, payment))] >= TIER_RANK.likely) return [];
  return works.filter((y) => y !== own && y.ready && TIER_RANK[topTier(scoreTiers(y, payment))] >= TIER_RANK.likely);
}

/** A payment without a reference is a candidate only from the event's start to today. */
const inWindow = (event: TaxEvent, date: string, today: string) => (event.start === '' || event.start <= date) && date <= today;

const isPriceMultiple = (cents: number, prices: readonly number[]) =>
  cents > 0 && prices.some((p) => p > 0 && cents % p === 0);

/**
 * §4 step 5 and §5 "Käsin tehtävät päätökset". Assignments lock first, then resolved payments leave
 * processing. Events are visited in reference order, so when a payment is assigned (or resolved) in two
 * events, the event with the smaller reference wins whatever the input order. Decisions naming a payment
 * or registrant absent from this run are ignored. Returns the payments taken out of matching, each with the
 * reference of the event whose decision took it.
 */
function applyDecisions(
  works: readonly EventWork[],
  payments: readonly TaxPayment[],
  decisions: MatchInput['decisions'],
): Map<string, string> {
  const byId = new Map(payments.map((p) => [p.id, p] as const));
  const handled = new Map<string, string>();
  const listOf = (w: EventWork) => decisions[w.event.reference] ?? [];
  const ordered = [...works].sort((a, b) => compareRefs(a.event.reference, b.event.reference));
  for (const w of ordered) {
    for (const d of listOf(w)) {
      if (d.type === 'reject') {
        w.rejected.add(pairKey(d.paymentId, d.registrantId));
        w.rejectedPayments.add(d.paymentId);
      } else if (d.type === 'resolveRegistrant') {
        if (w.byId.has(d.registrantId)) w.notes.set(d.registrantId, d.note);
      } else if (d.type === 'assign') {
        const p = byId.get(d.paymentId);
        const r = w.byId.get(d.registrantId);
        if (p && r && !handled.has(p.id)) {
          lock(w, r, p, 'decision');
          handled.set(p.id, w.event.reference);
        }
      }
    }
  }
  for (const w of ordered) {
    for (const d of listOf(w)) {
      if (d.type !== 'resolvePayment') continue;
      const p = byId.get(d.paymentId);
      if (p && !handled.has(p.id)) {
        w.resolvedPayments.push({ payment: p, note: d.note });
        handled.set(p.id, w.event.reference);
      }
    }
  }
  return handled;
}

/** R12: payments assigned or resolved in two or more events, with the event whose decision was applied. */
function decisionConflicts(decisions: MatchInput['decisions'], handled: ReadonlyMap<string, string>): DecisionConflict[] {
  const refsOf = new Map<string, Set<string>>();
  for (const [ref, list] of Object.entries(decisions)) {
    for (const d of list) {
      if (d.type !== 'assign' && d.type !== 'resolvePayment') continue;
      const set = refsOf.get(d.paymentId) ?? new Set<string>();
      set.add(ref);
      refsOf.set(d.paymentId, set);
    }
  }
  const out: DecisionConflict[] = [];
  for (const [paymentId, refs] of refsOf) {
    const winner = handled.get(paymentId);
    if (refs.size < 2 || winner === undefined) continue;
    out.push({ paymentId, refs: [...refs].sort(compareRefs), winner });
  }
  return out.sort((a, b) => cmpStr(a.paymentId, b.paymentId));
}

const DEVIATIONS: readonly RegistrantStatus[] = ['short', 'double', 'multiple', 'over', 'unchecked'];

const channel = (ps: readonly TaxPayment[]): Channel => ({
  count: ps.length,
  cents: ps.reduce((s, p) => s + p.amountCents, 0),
});

function assemble(
  work: EventWork,
  refs: ReadonlyMap<string, readonly string[]>,
  rejectedCandidates: readonly TaxPayment[],
  handled: ReadonlyMap<string, string>,
  unmatchedNoRef: readonly TaxPayment[],
): EventResult {
  const { event } = work;
  const registrants: RegistrantResult[] = work.registrants.map((registrant) => {
    const payments = [...(work.locked.get(registrant.id) ?? [])].sort((a, b) => byPaymentKey(a.payment, b.payment));
    const amounts = payments.map((l) => l.payment.amountCents);
    const paidCents = amounts.reduce((s, a) => s + a, 0);
    const note = work.notes.get(registrant.id) ?? null;
    if (note !== null) return { registrant, payments, paidCents, status: 'resolved', message: null, note };
    const { status, message } = amountStatus(registrant.expectedCents, amounts, event.pricesCents);
    return { registrant, payments, paidCents, status, message, note };
  });
  const suggestions = [...work.suggestions].sort((a, b) => byPaymentKey(a.payment, b.payment));
  const unregistered = [...work.unregistered].sort(byPaymentKey);
  const resolvedPayments = [...work.resolvedPayments].sort((a, b) => byPaymentKey(a.payment, b.payment));

  const shown = new Set<string>([
    ...registrants.flatMap((r) => r.payments.map((l) => l.payment.id)),
    ...suggestions.map((x) => x.payment.id),
    ...unregistered.map((p) => p.id),
    ...resolvedPayments.map((x) => x.payment.id),
    ...handled.keys(),
    ...unmatchedNoRef.map((p) => p.id),
  ]);
  const rejected = rejectedCandidates.filter((p) => work.rejectedPayments.has(p.id) && !shown.has(p.id)).sort(byPaymentKey);

  const carriesRef = (p: TaxPayment) => (refs.get(p.id) ?? []).includes(event.reference);
  // R11: a payment with several references is listed in each named event but received in none (no double count).
  const singleRef = (p: TaxPayment) => (refs.get(p.id) ?? []).length === 1;
  const received = [
    ...registrants.flatMap((r) => r.payments.map((l) => l.payment)),
    ...unregistered.filter((p) => carriesRef(p) && singleRef(p)),
  ];
  const mobilepay = received.filter((p) => p.channel === 'mobilepay');
  const count = (pred: (r: RegistrantResult) => boolean) => registrants.filter(pred).length;

  const totals: EventTotals = {
    expectedCents: registrants
      .filter((r) => r.status !== 'resolved')
      .reduce((s, r) => s + (r.registrant.expectedCents ?? 0), 0),
    registrants: registrants.length,
    unmapped: count((r) => r.registrant.expectedCents === null),
    resolvedRegistrants: count((r) => r.status === 'resolved'),
    receivedCents: channel(received).cents,
    mobilepayRef: channel(mobilepay.filter(carriesRef)),
    mobilepayNoRef: channel(mobilepay.filter((p) => !carriesRef(p))),
    transfer: channel(received.filter((p) => p.channel === 'transfer')),
    multiRef: channel(unregistered.filter((p) => (refs.get(p.id) ?? []).length >= 2)),
    resolved: channel(resolvedPayments.map((x) => x.payment)),
    paid: count((r) => r.status === 'paid'),
    suggestions: suggestions.length,
    unpaid: count((r) => r.status === 'unpaid'),
    unregistered: unregistered.length,
    deviations: count((r) => DEVIATIONS.includes(r.status)),
  };

  return {
    event, ready: work.ready, notReadyReason: work.notReadyReason, registrants, suggestions, unregistered, resolvedPayments, rejected, totals,
  };
}

/**
 * Runs in three steps: (1) manual decisions, (2) payments with exactly one selected reference
 * (stage 1, with cross-assignment), (3) payments without a known reference (stage 2) against the
 * registrants still not covered. Relies on unique payment ids (readPaymentFiles de-duplicates them in payments.ts).
 */
export function matchEvents(input: MatchInput): MatchResult {
  const payments = [...input.payments].sort(byPaymentKey);
  const refs = new Map(payments.map((p) => [p.id, findReferences(p.texts.join(' '), input.knownRefs)] as const));

  const works: EventWork[] = input.events.map(({ event, registrants, notReadyReason }) => {
    const sorted = registrants ? [...registrants].sort(byRow) : [];
    return {
      event,
      ready: registrants !== null,
      notReadyReason: registrants === null ? notReadyReason : null,
      registrants: sorted,
      byId: new Map(sorted.map((r) => [r.id, r] as const)),
      locked: new Map(),
      suggestions: [],
      unregistered: [],
      resolvedPayments: [],
      rejected: new Set(),
      rejectedPayments: new Set(),
      notes: new Map(),
    };
  });
  const byRef = new Map(works.map((w) => [w.event.reference, w] as const));

  // (1) Decisions override the calculation, across sales points, windows and references.
  const handled = applyDecisions(works, payments, input.decisions);

  // MobilePay counts only from the event sales point and the selected events' link sales points (§4 "Mitkä rivit ovat maksuja").
  const salesPoints = new Set([input.eventSalesPoint, ...input.events.flatMap((e) => e.event.salesPoints)]);
  const open = payments.filter(
    (p) => !handled.has(p.id) && (p.channel !== 'mobilepay' || (p.salesPoint !== null && salesPoints.has(p.salesPoint))),
  );

  // (2) Payments with a known reference.
  const candidates = new Map<EventWork, Candidate[]>(works.map((w) => [w, []]));
  const withoutRef: TaxPayment[] = [];
  const multiRef: TaxPayment[] = [];
  let otherEventPayments = 0;
  for (const payment of open) {
    const found = refs.get(payment.id) ?? [];
    const selected = found.filter((ref) => byRef.has(ref));
    if (found.length === 0) {
      withoutRef.push(payment);
    } else if (selected.length === 0) {
      if (payment.channel === 'mobilepay') otherEventPayments++;
    } else if (found.length >= 2) {
      multiRef.push(payment);
      for (const ref of selected) byRef.get(ref)!.unregistered.push(payment);
    } else {
      const own = byRef.get(found[0]!)!;
      const targets = crossTargets(own, works, payment);
      if (targets.length === 0) {
        candidates.get(own)!.push({ payment, ownRef: true, crossFrom: null, crossReason: null });
      } else {
        const crossReason = `Maksussa on tapahtuman ${own.event.name} viite.`;
        for (const y of targets) candidates.get(y)!.push({ payment, ownRef: false, crossFrom: own.event.reference, crossReason });
      }
    }
  }
  for (const w of works) {
    const list = candidates.get(w)!;
    if (w.ready) assign(w, list);
    else w.unregistered.push(...list.map((c) => c.payment));
  }

  // (3) Payments without a known reference: always suggestions, never automatic. One that is a candidate somewhere
  // but gets no suggestion anywhere goes to the run-level unmatched list (R18: OP transfers too).
  const unmatchedNoRef: TaxPayment[] = [];
  for (const payment of withoutRef) {
    let windows = works.filter((w) => inWindow(w.event, payment.date, input.today));
    if (payment.channel === 'mobilepay') {
      if (payment.salesPoint !== input.eventSalesPoint) continue;
    } else {
      if (payment.kind !== 'payment') continue;
      windows = windows.filter((w) => isPriceMultiple(payment.amountCents, w.event.pricesCents));
    }
    let suggested = false;
    for (const w of windows) if (w.ready && suggestWithoutRef(w, payment)) suggested = true;
    if (!suggested && windows.length > 0) unmatchedNoRef.push(payment);
  }

  return {
    events: works.map((w) => assemble(w, refs, payments, handled, unmatchedNoRef)),
    unmatchedNoRef,
    otherEventPayments,
    multiRef,
    conflicts: decisionConflicts(input.decisions, handled),
  };
}
