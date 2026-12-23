/** Decides which registrant each payment belongs to, and checks the amounts. Spec §4 "Täsmäytys". */
import { formatCents } from '../bookkeeping/values';
import { compareEvents, eventTitle, type EventItem } from '../catalogue';
import type { UsedPayment } from '../data';
import type { TaxEvent } from './events';
import { bestTier, nameWords, TIER_RANK, type Tier } from './names';
import { gateReason, ownEvent } from './own-event';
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
  /** Why the treasurer has to decide, when the tier alone does not tell it. */
  readonly reason: string | null;
  /** Id of the payment's own event, when it is suggested to another one. */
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
  /** Every event, also those that are not selected: they decide which event a payment belongs to. */
  readonly allEvents: readonly EventItem[];
  readonly payments: readonly TaxPayment[];
  readonly knownRefs: ReadonlySet<string>;
  /** References that also have links without an event. */
  readonly directRefs: ReadonlySet<string>;
  /** The sales points of all links on each reference, whichever event they belong to, direct links included. */
  readonly referencePoints: ReadonlyMap<string, ReadonlySet<string>>;
  /** Payments already used by checked events. */
  readonly used: readonly UsedPayment[];
  readonly eventSalesPoint: string;
  readonly today: string;
  /** By event id. */
  readonly decisions: Readonly<Record<string, readonly Decision[]>>;
}

export interface MatchResult {
  readonly events: readonly EventResult[];
  /**
   * Stage 2 payments without a suggestion in any event: MobilePay ones inside some event's window, and OP transfers
   * inside the window of an event whose price they are a multiple of.
   */
  readonly unmatchedNoRef: readonly TaxPayment[];
  /**
   * Payments whose own event is not selected, or that are decided in an unselected event, and that no selected event
   * suggests or lists. Transfers are counted only when a selected event has the same reference.
   */
  readonly otherEventPayments: number;
  /**
   * Payments of a selected event without usable registrations that are not suggested to another event of the reference.
   * Only for references with several events; with one, they stay in the event's unregistered list.
   */
  readonly notReadyPayments: number;
  /** Payments of this run left out because a checked event has used them, and those events in compareEvents order. */
  readonly used: { readonly count: number; readonly eventIds: readonly string[] };
  /** Payment id → id of its own event; null with no reference, several, or a reference without events. */
  readonly ownEvents: ReadonlyMap<string, string | null>;
  readonly multiRef: readonly TaxPayment[];
  /**
   * R12: payments of this run that are assigned or resolved under two or more events. `winner` is the id of the
   * event whose decision is applied. Sorted by payment id.
   */
  readonly conflicts: readonly DecisionConflict[];
}

export interface DecisionConflict {
  readonly paymentId: string;
  /** In compareEvents order; may include events that are not selected. */
  readonly eventIds: readonly string[];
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

/** The own event of a payment that is suggested to another event, and the reason to show. */
interface Cross {
  readonly from: string;
  readonly reason: string;
}

/** A payment considered for one event in the assignment loop (stage 1 and cross-assigned). */
interface Candidate {
  readonly payment: TaxPayment;
  /** Where a cross-assigned payment comes from; null in the payment's own event. */
  readonly cross: Cross | null;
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
  /** Payments decided in another event, see `linkedElsewhere`: the reason to show, by payment id. Never automatic here. */
  readonly linkedElsewhere: ReadonlyMap<string, string>;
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

/**
 * §4 "Kohdistus tapahtuman sisällä", steps 2–4. Refunds are never automatic (Ratkaistut kysymykset 2), and neither is
 * a payment that `gateOf` tells may belong elsewhere or that is decided in another event. Returns the payments that
 * match nobody.
 */
function assign(work: EventWork, candidates: readonly Candidate[], gateOf: (p: TaxPayment) => string | null): TaxPayment[] {
  const unmatched: TaxPayment[] = [];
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
      unmatched.push(c.payment);
      continue;
    }
    const atBest = tiers.filter((t) => t.tier === best).map((t) => t.r);
    const { pool, unique, pick } = choose(work, atBest, c.payment.amountCents);
    const gate = gateOf(c.payment);
    const linked = work.linkedElsewhere.get(c.payment.id) ?? null;
    if (pick === null) {
      work.suggestions.push({
        payment: c.payment, tier: best, candidates: pool.map((r) => r.id).sort(cmpStr), reason: linked ?? c.cross?.reason ?? TIE, crossFrom: c.cross?.from ?? null,
      });
    } else if (
      best === 'certain' && unique && c.cross === null && gate === null && linked === null &&
      c.payment.kind === 'payment' && !work.rejectedPayments.has(c.payment.id)
    ) {
      lock(work, pick, c.payment, 'auto');
    } else {
      work.suggestions.push({
        payment: c.payment, tier: best, candidates: [pick.id], reason: linked ?? c.cross?.reason ?? gate, crossFrom: c.cross?.from ?? null,
      });
    }
  }
  return unmatched;
}

/**
 * §4 "Vaihe 2" for one event: the best tier among the registrants not yet covered and not resolved, at least weak.
 * Also for a payment whose own event `cross` is not selected. Always a suggestion. Returns whether one was made.
 */
function suggestToUnpaid(work: EventWork, payment: TaxPayment, cross: Cross | null = null): boolean {
  const tiers = scoreTiers(work, payment).filter((t) => !isCovered(work, t.r) && !work.notes.has(t.r.id));
  const best = topTier(tiers);
  if (TIER_RANK[best] < TIER_RANK.weak) return false;
  const atBest = tiers.filter((t) => t.tier === best).map((t) => t.r);
  const { pool, pick } = choose(work, atBest, payment.amountCents);
  const reason = work.linkedElsewhere.get(payment.id) ?? cross?.reason ?? null;
  work.suggestions.push(
    pick === null
      ? { payment, tier: best, candidates: pool.map((r) => r.id).sort(cmpStr), reason: reason ?? TIE, crossFrom: cross?.from ?? null }
      : { payment, tier: best, candidates: [pick.id], reason, crossFrom: cross?.from ?? null },
  );
  return true;
}

const matchesLikely = (work: EventWork, payment: TaxPayment) => TIER_RANK[topTier(scoreTiers(work, payment))] >= TIER_RANK.likely;

/** §4 "Väärä viite": the selected ready events other than `own` where the payer matches at least likely. */
function crossTargets(own: EventWork, works: readonly EventWork[], payment: TaxPayment): EventWork[] {
  if (!own.ready || matchesLikely(own, payment)) return [];
  return works.filter((y) => y !== own && y.ready && matchesLikely(y, payment));
}

/** The reason to show for a payment that came during `own` but is suggested to another event of the same reference. */
const duringReason = (own: EventItem, all: readonly EventItem[]) => `Maksu tuli tapahtuman ${eventTitle(own, all)} aikana.`;

/**
 * The ready events of the same reference as `own` where the payer matches at least likely, for a payment whose own
 * event has no registrations to compare with.
 */
const sameReferenceTargets = (own: EventWork, works: readonly EventWork[], payment: TaxPayment) =>
  works.filter((y) => y !== own && y.ready && y.event.reference === own.event.reference && matchesLikely(y, payment));

/** A payment without a reference is a candidate only from the event's start to today. */
const inWindow = (event: TaxEvent, date: string, today: string) => (event.start === '' || event.start <= date) && date <= today;

const isPriceMultiple = (cents: number, prices: readonly number[]) =>
  cents > 0 && prices.some((p) => p > 0 && cents % p === 0);

/**
 * §4 step 5 and §5 "Käsin tehtävät päätökset". Assignments lock first, then resolved payments leave
 * processing. Events are visited in compareEvents order, so when a payment is assigned (or resolved) in two
 * events, the smaller reference or the earlier year wins whatever the input order. Decisions naming a payment
 * or registrant absent from this run are ignored. Returns the payments taken out of matching, each with the
 * id of the event whose decision took it.
 */
function applyDecisions(
  works: readonly EventWork[],
  payments: readonly TaxPayment[],
  decisions: MatchInput['decisions'],
): Map<string, string> {
  const byId = new Map(payments.map((p) => [p.id, p] as const));
  const handled = new Map<string, string>();
  const listOf = (w: EventWork) => decisions[w.event.id] ?? [];
  const ordered = [...works].sort((a, b) => compareEvents(a.event, b.event));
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
          handled.set(p.id, w.event.id);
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
        handled.set(p.id, w.event.id);
      }
    }
  }
  return handled;
}

/** The ids of the events where each payment is assigned or resolved. */
function decidedIn(decisions: MatchInput['decisions']): Map<string, Set<string>> {
  const eventsOf = new Map<string, Set<string>>();
  for (const [eventId, list] of Object.entries(decisions)) {
    for (const d of list) {
      if (d.type !== 'assign' && d.type !== 'resolvePayment') continue;
      const set = eventsOf.get(d.paymentId) ?? new Set<string>();
      set.add(eventId);
      eventsOf.set(d.paymentId, set);
    }
  }
  return eventsOf;
}

/**
 * Why a payment is not automatic in `event`: the treasurer has decided it in an event that is not selected, or in
 * another event of the reference. Accepting it here would remove that decision, so a suggestion always tells it.
 */
function linkedElsewhere(
  event: EventItem,
  all: readonly EventItem[],
  selected: ReadonlySet<string>,
  decided: ReadonlyMap<string, ReadonlySet<string>>,
): Map<string, string> {
  const others = all.filter((e) => e.id !== event.id && (e.reference === event.reference || !selected.has(e.id))).sort(compareEvents);
  const out = new Map<string, string>();
  for (const [paymentId, ids] of decided) {
    const other = others.find((e) => ids.has(e.id));
    if (other) out.set(paymentId, `Maksu on jo liitetty tapahtumaan ${eventTitle(other, all)}.`);
  }
  return out;
}

/** R12: payments assigned or resolved in two or more events, with the event whose decision was applied. */
function decisionConflicts(
  decided: ReadonlyMap<string, ReadonlySet<string>>,
  handled: ReadonlyMap<string, string>,
  order: (ids: ReadonlySet<string>) => string[],
): DecisionConflict[] {
  const out: DecisionConflict[] = [];
  for (const [paymentId, ids] of decided) {
    const winner = handled.get(paymentId);
    if (ids.size < 2 || winner === undefined) continue;
    out.push({ paymentId, eventIds: order(ids), winner });
  }
  return out.sort((a, b) => cmpStr(a.paymentId, b.paymentId));
}

/** The ids in the order of their events; ids without an event come last. */
function inEventOrder(ids: ReadonlySet<string>, all: readonly EventItem[]): string[] {
  const known = all.filter((e) => ids.has(e.id)).sort(compareEvents).map((e) => e.id);
  return [...known, ...[...ids].filter((id) => !known.includes(id)).sort(cmpStr)];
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
 * Runs in four steps: (1) manual decisions, after which the payments used by checked events leave the run,
 * (2) payments with exactly one reference whose own event is selected (stage 1, with cross-assignment), (3) those whose
 * own event is not selected or not ready, against the unpaid of the earlier events of the reference, (4) payments without a known
 * reference (stage 2) against the registrants still not covered. Relies on unique payment ids (readPaymentFiles de-duplicates them in payments.ts).
 */
export function matchEvents(input: MatchInput): MatchResult {
  const payments = [...input.payments].sort(byPaymentKey);
  const refs = new Map(payments.map((p) => [p.id, findReferences(p.texts.join(' '), input.knownRefs)] as const));

  const decided = decidedIn(input.decisions);
  const selectedIds = new Set(input.events.map((e) => e.event.id));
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
      linkedElsewhere: linkedElsewhere(event, input.allEvents, selectedIds, decided),
    };
  });
  const byId = new Map(works.map((w) => [w.event.id, w] as const));
  /** The payment's own event of each reference it carries. */
  const owns = new Map(payments.map((p) => [p.id, refs.get(p.id)!.map((ref) => ownEvent(ref, p.date, input.allEvents))] as const));
  /** The own event of a payment with exactly one reference. */
  const onlyOwn = (p: TaxPayment): EventItem | null => {
    const own = owns.get(p.id)!;
    return own.length === 1 ? own[0]! : null;
  };

  /** With one event on the reference, a payment can only be that event's. */
  const hasSeveral = (reference: string) => input.allEvents.filter((e) => e.reference === reference).length > 1;

  /** The events where the payment is decided and that are not selected: its money belongs there. */
  const takenBy = (p: TaxPayment) => input.allEvents.filter((e) => !selectedIds.has(e.id) && decided.get(p.id)?.has(e.id));
  const takenElsewhere = (p: TaxPayment) => takenBy(p).length > 0;

  // (1) Decisions override the calculation, across sales points, windows and references.
  const handled = applyDecisions(works, payments, input.decisions);

  const usedIn = new Map<string, string[]>();
  for (const u of input.used) usedIn.set(u.paymentId, [...(usedIn.get(u.paymentId) ?? []), u.eventId]);
  const left = payments.filter((p) => handled.has(p.id) || !usedIn.has(p.id));
  const usedPayments = payments.filter((p) => !handled.has(p.id) && usedIn.has(p.id));

  // MobilePay counts only from the event sales point and the selected events' link sales points (§4 "Mitkä rivit ovat
  // maksuja"). With the reference of a selected event, the sales points of all links on that reference count too: a late
  // payment may come through another year's link.
  const salesPoints = new Set([input.eventSalesPoint, ...input.events.flatMap((e) => e.event.salesPoints)]);
  const selectedRefs = new Set(works.map((w) => w.event.reference));
  const fromLink = (p: TaxPayment, point: string) =>
    refs.get(p.id)!.some((ref) => selectedRefs.has(ref) && input.referencePoints.get(ref)?.has(point));
  const open = left.filter(
    (p) => !handled.has(p.id) && (p.channel !== 'mobilepay' || (p.salesPoint !== null && (salesPoints.has(p.salesPoint) || fromLink(p, p.salesPoint)))),
  );

  // (2) Payments with a known reference, in their own event of that reference.
  const candidates = new Map<EventWork, Candidate[]>(works.map((w) => [w, []]));
  const withoutRef: TaxPayment[] = [];
  const multiRef: TaxPayment[] = [];
  const notSelected: TaxPayment[] = [];
  const notReady: TaxPayment[] = [];
  let otherEventPayments = 0;
  for (const payment of open) {
    const found = refs.get(payment.id) ?? [];
    const selected = owns.get(payment.id)!.flatMap((e) => (e && byId.get(e.id)) ?? []);
    if (found.length === 0) {
      withoutRef.push(payment);
    } else if (selected.length === 0) {
      notSelected.push(payment);
    } else if (selected.every((w) => !w.ready) && found.some(hasSeveral)) {
      // The card of an event that is not ready shows no lists, so the payment must be suggested elsewhere or counted.
      let crossed = false;
      for (const own of selected) {
        const cross = { from: own.event.id, reason: duringReason(own.event, input.allEvents) };
        for (const y of sameReferenceTargets(own, works, payment)) {
          candidates.get(y)!.push({ payment, cross });
          crossed = true;
        }
      }
      if (!crossed) notReady.push(payment);
    } else if (found.length >= 2) {
      // The other references may still be for something else, so their events list the payment; it is in no sum.
      const taken = takenBy(payment);
      const listed = selected.filter((w) => !taken.some((e) => e.reference === w.event.reference));
      if (taken.length > 0 && !listed.some((w) => w.ready)) {
        // Decided elsewhere, and no card would show it.
        otherEventPayments++;
      } else {
        multiRef.push(payment);
        for (const w of listed) w.unregistered.push(payment);
      }
    } else {
      const own = selected[0]!;
      const targets = crossTargets(own, works, payment);
      if (targets.length === 0) candidates.get(own)!.push({ payment, cross: null });
      for (const y of targets) {
        const reason = y.event.reference === own.event.reference
          ? duringReason(own.event, input.allEvents)
          : `Maksussa on tapahtuman ${eventTitle(own.event, input.allEvents)} viite.`;
        candidates.get(y)!.push({ payment, cross: { from: own.event.id, reason } });
      }
    }
  }
  for (const w of works) {
    const list = candidates.get(w)!;
    const unmatched = w.ready ? assign(w, list, (p) => gateReason(w.event, p.salesPoint, input)) : list.map((c) => c.payment);
    for (const p of unmatched) {
      if (takenElsewhere(p)) otherEventPayments++;
      else w.unregistered.push(p);
    }
  }

  // (3) Payments whose own event is not selected or not ready may be late ones for an earlier event of the same
  // reference. The rest are counted; a transfer of an unselected event only when a selected event has its reference, as
  // the account has plenty of other income.
  const suggestToEarlier = (payment: TaxPayment, own: EventItem | null): boolean => {
    if (!own) return false;
    const cross = { from: own.id, reason: duringReason(own, input.allEvents) };
    const earlier = works.filter((w) => w.ready && w.event.reference === own.reference && compareEvents(w.event, own) < 0);
    let suggested = false;
    for (const w of earlier) if (suggestToUnpaid(w, payment, cross)) suggested = true;
    return suggested;
  };
  for (const payment of notSelected) {
    const counted = payment.channel === 'mobilepay' || refs.get(payment.id)!.some((ref) => selectedRefs.has(ref));
    if (!suggestToEarlier(payment, onlyOwn(payment)) && counted) otherEventPayments++;
  }
  let notReadyPayments = 0;
  for (const payment of notReady) {
    let suggested = false;
    for (const own of owns.get(payment.id)!) if (suggestToEarlier(payment, own)) suggested = true;
    if (suggested) continue;
    if (takenElsewhere(payment)) otherEventPayments++;
    else notReadyPayments++;
  }

  // (4) Payments without a known reference: always suggestions, never automatic. One that is a candidate somewhere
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
    for (const w of windows) if (w.ready && suggestToUnpaid(w, payment)) suggested = true;
    if (!suggested && windows.length > 0) unmatchedNoRef.push(payment);
  }

  return {
    events: works.map((w) => assemble(w, refs, left, handled, unmatchedNoRef)),
    unmatchedNoRef,
    otherEventPayments,
    notReadyPayments,
    used: {
      count: usedPayments.length,
      eventIds: inEventOrder(new Set(usedPayments.flatMap((p) => usedIn.get(p.id)!)), input.allEvents),
    },
    ownEvents: new Map(payments.map((p) => [p.id, onlyOwn(p)?.id ?? null] as const)),
    multiRef,
    conflicts: decisionConflicts(decided, handled, (ids) => inEventOrder(ids, input.allEvents)),
  };
}
