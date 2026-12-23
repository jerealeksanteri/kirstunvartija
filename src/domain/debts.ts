/** Cases of debt collection, as the treasurer saved them. */

import { parseAmount } from './amount';
import type { Outcome } from './catalogue';
import type { AppData } from './data';
import { isIsoDate } from './format';
import { buildEvents, type TaxEvent } from './taxman/events';
import { addDecision } from './taxman/store';

export type ContactType = 'reminder' | 'collection' | 'other';

export interface DebtContact {
  readonly date: string;
  readonly type: ContactType;
}

export interface Debt {
  readonly id: string;
  readonly eventId: string;
  readonly registrantId: string;
  readonly name: string;
  readonly email: string;
  readonly amountCents: number;
  readonly note: string;
  readonly created: string;
  /** Oldest first. */
  readonly contacts: readonly DebtContact[];
}

export type NewDebt = Pick<Debt, 'registrantId' | 'name' | 'email' | 'amountCents'>;
export type CloseReason = 'paid' | 'waived';

export interface DebtRow {
  readonly debt: Debt;
  readonly event: TaxEvent;
  /** Titles of the same person's cases in the other group. */
  readonly others: readonly string[];
}

const NOTHING = 'Anna summa, joka on yli 0 €. Jos kaikki on maksettu, valitse Merkitse maksetuksi.';
const RESOLVED_NOTE: Record<CloseReason, string> = { paid: 'Maksettu (Perintä)', waived: 'Luovuttu saatavasta' };

const changeDebt = (d: AppData, id: string, change: (debt: Debt) => Debt): AppData => ({
  ...d,
  debts: d.debts.map((debt) => (debt.id === id ? change(debt) : debt)),
});

/** A registrant has at most one case in an event: one already there is skipped. */
export function addDebts(
  d: AppData,
  eventId: string,
  list: readonly NewDebt[],
  today: string,
  newId: () => string,
): AppData {
  const taken = new Set(d.debts.filter((c) => c.eventId === eventId).map((c) => c.registrantId));
  const added: Debt[] = [];
  for (const { registrantId, name, email, amountCents } of list) {
    if (taken.has(registrantId)) continue;
    taken.add(registrantId);
    added.push({ id: newId(), eventId, registrantId, name, email, amountCents, note: '', created: today, contacts: [] });
  }
  return { ...d, debts: [...d.debts, ...added] };
}

/** Error text for the date of a contact, or null. */
export function checkContactDate(date: string, today: string): string | null {
  if (!isIsoDate(date)) return 'Anna päivä.';
  return date > today ? 'Päivä ei voi olla tulevaisuudessa.' : null;
}

export function addContact(d: AppData, ids: readonly string[], contact: DebtContact): AppData {
  const chosen = new Set(ids);
  const debts = d.debts.map((debt) =>
    chosen.has(debt.id)
      ? { ...debt, contacts: [...debt.contacts, contact].sort((a, b) => a.date.localeCompare(b.date)) }
      : debt,
  );
  return { ...d, debts };
}

export function removeContact(d: AppData, id: string, index: number): AppData {
  return changeDebt(d, id, (debt) => ({ ...debt, contacts: debt.contacts.filter((_, i) => i !== index) }));
}

export function editDebt(d: AppData, id: string, input: { amount: string; note: string }): Outcome<AppData> {
  const parsed = parseAmount(input.amount);
  if (!parsed.ok) {
    // Nothing left to pay means closing the case, so an empty or zero amount says that instead.
    const nothing = Number(input.amount.replace(/[\s€]/g, '').replace(',', '.')) === 0;
    return { ok: false, errors: { amount: nothing ? NOTHING : parsed.error } };
  }
  const amountCents = Math.round(parsed.value * 100);
  return { ok: true, data: changeDebt(d, id, (debt) => ({ ...debt, amountCents, note: input.note.trim() })) };
}

export function setDebtAmount(d: AppData, id: string, amountCents: number): AppData {
  return changeDebt(d, id, (debt) => ({ ...debt, amountCents }));
}

/** Whether closing a case can also mark its registrant resolved: a checked event keeps no decisions. */
export function canResolve(d: AppData, eventId: string, registrantId: string): boolean {
  if (d.events.find((e) => e.id === eventId)?.status !== 'unchecked') return false;
  const decisions = d.taxman.decisions[eventId] ?? [];
  // An earlier mark keeps its note.
  return !decisions.some((x) => x.type === 'resolveRegistrant' && x.registrantId === registrantId);
}

/**
 * `resolveId` is the registrant to mark resolved too, or null. The caller finds it in the registration file: the id
 * saved with the case may belong to another person by now.
 */
export function closeDebt(d: AppData, id: string, reason: CloseReason, resolveId: string | null): AppData {
  const closed = d.debts.find((debt) => debt.id === id);
  if (!closed) return d;
  const next = { ...d, debts: d.debts.filter((debt) => debt !== closed) };
  if (resolveId === null || !canResolve(d, closed.eventId, resolveId)) return next;
  // Never the case's own note: it goes with the case.
  const taxman = addDecision(d.taxman, closed.eventId, {
    type: 'resolveRegistrant',
    registrantId: resolveId,
    note: RESOLVED_NOTE[reason],
  });
  return { ...next, taxman };
}

export function lastContact(debt: Debt): DebtContact | null {
  return debt.contacts.at(-1) ?? null;
}

/** The collection message claims that the person has been reminded, so it waits for a recorded one. */
export function defaultMessage(debt: Debt): 'reminder' | 'collection' {
  return debt.contacts.some((c) => c.type !== 'other') ? 'collection' : 'reminder';
}

type Placed = Omit<DebtRow, 'others'>;

const byName = (a: Placed, b: Placed): number =>
  a.debt.name.localeCompare(b.debt.name, 'fi') || a.debt.id.localeCompare(b.debt.id);

/** The cases of one e-mail side by side, where the first of them is. Without an e-mail nobody is the same person. */
function samePersonTogether(rows: readonly Placed[]): Placed[] {
  const people = new Map<string | Placed, Placed[]>();
  for (const row of rows) {
    const key = row.debt.email || row;
    people.set(key, [...(people.get(key) ?? []), row]);
  }
  return [...people.values()].flat();
}

const withOthers = (rows: readonly Placed[], otherGroup: readonly Placed[]): DebtRow[] =>
  rows.map((row) => ({
    ...row,
    others: otherGroup
      .filter((o) => row.debt.email !== '' && o.debt.email === row.debt.email)
      .map((o) => o.event.title),
  }));

/** The page's two groups: the contacted ones, longest silent first, then the others by due date. */
export function debtGroups(d: AppData, today: string): { readonly waiting: DebtRow[]; readonly none: DebtRow[] } {
  const events = new Map(buildEvents(d, today).map((e) => [e.id, e]));
  // Deleting an event takes its cases with it, so each case has one.
  const rows = d.debts.map((debt) => ({ debt, event: events.get(debt.eventId)! }));
  const lastDate = (r: Placed): string => lastContact(r.debt)!.date;
  // A missing due date sorts last.
  const due = (r: Placed): string => r.event.due || '9999';

  const waiting = samePersonTogether(
    rows
      .filter((r) => r.debt.contacts.length > 0)
      .sort((a, b) => lastDate(a).localeCompare(lastDate(b)) || byName(a, b)),
  );
  const none = samePersonTogether(
    rows.filter((r) => r.debt.contacts.length === 0).sort((a, b) => due(a).localeCompare(due(b)) || byName(a, b)),
  );
  return { waiting: withOthers(waiting, none), none: withOthers(none, waiting) };
}
