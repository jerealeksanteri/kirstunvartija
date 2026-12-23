import type { FormMapping } from './mapping';
import type { Role } from './settings';

export type Decision =
  | { readonly type: 'assign'; readonly paymentId: string; readonly registrantId: string }
  | { readonly type: 'reject'; readonly paymentId: string; readonly registrantId: string }
  | { readonly type: 'resolvePayment'; readonly paymentId: string; readonly note: string }
  | { readonly type: 'resolveRegistrant'; readonly registrantId: string; readonly note: string };

/** Decisions and mappings are keyed by event id. */
export interface TaxmanState {
  readonly version: 1;
  readonly decisions: Readonly<Record<string, readonly Decision[]>>;
  readonly mappings: Readonly<Record<string, FormMapping>>;
}

const ROLES: readonly string[] = ['ignore', 'email', 'name1', 'name2', 'name3', 'price', 'payerName', 'id'];

export function emptyState(): TaxmanState {
  return { version: 1, decisions: {}, mappings: {} };
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === 'string';

function parseDecision(x: unknown): Decision | null {
  if (!isObj(x)) return null;
  switch (x.type) {
    case 'assign':
    case 'reject':
      return isStr(x.paymentId) && isStr(x.registrantId)
        ? { type: x.type, paymentId: x.paymentId, registrantId: x.registrantId }
        : null;
    case 'resolvePayment':
      return isStr(x.paymentId) && isStr(x.note) ? { type: 'resolvePayment', paymentId: x.paymentId, note: x.note } : null;
    case 'resolveRegistrant':
      return isStr(x.registrantId) && isStr(x.note)
        ? { type: 'resolveRegistrant', registrantId: x.registrantId, note: x.note }
        : null;
    default:
      return null;
  }
}

function parseMapping(x: unknown): FormMapping | null {
  if (!isObj(x)) return null;
  const roles: Record<string, Role> = {};
  if (isObj(x.roles)) {
    for (const [h, r] of Object.entries(x.roles)) if (isStr(r) && ROLES.includes(r)) roles[h] = r as Role;
  }
  // Stored before the confirmation existed: a blank answer's 0 € came from the old automatic default, not the user.
  const legacy = typeof x.pricesConfirmed !== 'boolean';
  const prices: Record<string, Record<string, number>> = {};
  if (isObj(x.prices)) {
    for (const [h, vals] of Object.entries(x.prices)) {
      if (!isObj(vals)) continue;
      const out: Record<string, number> = {};
      for (const [v, n] of Object.entries(vals)) {
        if (typeof n !== 'number' || !Number.isInteger(n) || (legacy && n === 0 && v.trim() === '')) continue;
        out[v] = n;
      }
      prices[h] = out;
    }
  }
  // Legacy amounts are all treated as suggestions; otherwise only listed values that have an amount are.
  const listed = (h: string): string[] => {
    if (legacy) return Object.keys(prices[h] ?? {});
    const raw = isObj(x.suggested) ? x.suggested[h] : undefined;
    return Array.isArray(raw) ? raw.filter((v): v is string => isStr(v) && Object.hasOwn(prices[h] ?? {}, v)) : [];
  };
  const suggested: Record<string, string[]> = {};
  for (const h of Object.keys(prices)) {
    const values = listed(h);
    if (values.length > 0) suggested[h] = values;
  }
  return { roles, prices, pricesConfirmed: x.pricesConfirmed === true, suggested };
}

export function parseState(raw: unknown): TaxmanState {
  if (!isObj(raw) || raw.version !== 1) return emptyState();
  const decisions: Record<string, readonly Decision[]> = {};
  if (isObj(raw.decisions)) {
    for (const [eventId, list] of Object.entries(raw.decisions)) {
      if (!Array.isArray(list)) continue;
      const ds = list.map(parseDecision).filter((d): d is Decision => d !== null);
      if (ds.length > 0) decisions[eventId] = ds;
    }
  }
  const mappings: Record<string, FormMapping> = {};
  if (isObj(raw.mappings)) {
    for (const [eventId, m] of Object.entries(raw.mappings)) {
      const parsed = parseMapping(m);
      if (parsed) mappings[eventId] = parsed;
    }
  }
  return { version: 1, decisions, mappings };
}

function sameDecision(a: Decision, b: Decision): boolean {
  return JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
}

function withDecisions(s: TaxmanState, decisions: Record<string, readonly Decision[]>): TaxmanState {
  const tidy: Record<string, readonly Decision[]> = {};
  for (const [eventId, list] of Object.entries(decisions)) if (list.length > 0) tidy[eventId] = list;
  return { ...s, decisions: tidy };
}

export function addDecision(s: TaxmanState, eventId: string, d: Decision): TaxmanState {
  const next: Record<string, readonly Decision[]> = {};
  for (const [key, list] of Object.entries(s.decisions)) {
    next[key] = list.filter((e) => {
      switch (d.type) {
        case 'assign':
          if ((e.type === 'assign' || e.type === 'resolvePayment') && e.paymentId === d.paymentId) return false;
          return !(key === eventId && e.type === 'reject' && e.paymentId === d.paymentId && e.registrantId === d.registrantId);
        case 'reject':
          return !(
            key === eventId &&
            (e.type === 'assign' || e.type === 'reject') &&
            e.paymentId === d.paymentId &&
            e.registrantId === d.registrantId
          );
        case 'resolvePayment':
          return !((e.type === 'assign' || e.type === 'resolvePayment') && e.paymentId === d.paymentId);
        case 'resolveRegistrant':
          return !(key === eventId && e.type === 'resolveRegistrant' && e.registrantId === d.registrantId);
      }
    });
  }
  next[eventId] = [...(next[eventId] ?? []), d];
  return withDecisions(s, next);
}

export function removeDecision(s: TaxmanState, eventId: string, d: Decision): TaxmanState {
  const list = s.decisions[eventId];
  if (!list) return s;
  return withDecisions(s, { ...s.decisions, [eventId]: list.filter((e) => !sameDecision(e, d)) });
}

export function clearDecisions(s: TaxmanState, eventId: string): TaxmanState {
  const { [eventId]: _gone, ...rest } = s.decisions;
  return { ...s, decisions: rest };
}

/**
 * Stores the event's mapping. Of the price values only those with an amount (a manual 0 € included) are kept: the
 * other values may be any answers, such as names, which are never persisted.
 */
export function setMapping(s: TaxmanState, eventId: string, m: FormMapping): TaxmanState {
  const prices: Record<string, Record<string, number>> = {};
  for (const [h, values] of Object.entries(m.prices)) {
    prices[h] = Object.fromEntries(Object.entries(values).filter((e): e is [string, number] => e[1] !== null));
  }
  const suggested: Record<string, string[]> = {};
  for (const [h, values] of Object.entries(m.suggested)) {
    const kept = values.filter((v) => Object.hasOwn(prices[h] ?? {}, v));
    if (kept.length > 0) suggested[h] = kept;
  }
  return { ...s, mappings: { ...s.mappings, [eventId]: { roles: m.roles, prices, pricesConfirmed: m.pricesConfirmed, suggested } } };
}

export function pruneState(s: TaxmanState, knownIds: ReadonlySet<string>): TaxmanState {
  const keep = <T>(o: Readonly<Record<string, T>>): Record<string, T> =>
    Object.fromEntries(Object.entries(o).filter(([eventId]) => knownIds.has(eventId)));
  return { ...s, decisions: keep(s.decisions), mappings: keep(s.mappings) };
}

export function decisionCount(s: TaxmanState, eventId: string): number {
  return s.decisions[eventId]?.length ?? 0;
}
