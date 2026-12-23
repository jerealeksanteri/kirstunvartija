/** Which registrant has which collection case, and who can be moved to collection. */
import { formatCents } from '../bookkeeping/values';
import { lastContact, type Debt, type NewDebt } from '../debts';
import { formatDate, plural } from '../format';
import type { EventResult, RegistrantResult, RegistrantStatus } from './match';
import type { Registrant } from './registrations';

export interface EventDebts {
  readonly byRegistrant: ReadonlyMap<string, Debt>;
  /** Registrants whose e-mail has an open case, but it is not clear whose it is. */
  readonly ambiguous: ReadonlySet<string>;
  /** Cases of the event that fit nobody in the file. */
  readonly missing: number;
}

const OWES: readonly RegistrantStatus[] = ['unpaid', 'short'];
const HAS_PAID: readonly RegistrantStatus[] = ['paid', 'double', 'multiple', 'over'];

const euros = (cents: number): string => `${formatCents(cents)} €`;

/** As the registration reader stores them. */
const emailKey = (email: string): string => email.trim().toLowerCase();

function byEmail<T extends { readonly email: string }>(list: readonly T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of list) {
    const key = emailKey(item.email);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export function linkDebts(debts: readonly Debt[], eventId: string, registrants: readonly Registrant[]): EventDebts {
  const cases = new Map(debts.filter((d) => d.eventId === eventId).map((d) => [d.registrantId, d]));
  const byRegistrant = new Map<string, Debt>();
  const unlinked: Registrant[] = [];
  for (const r of registrants) {
    const debt = cases.get(r.id);
    if (!debt) unlinked.push(r);
    else {
      byRegistrant.set(r.id, debt);
      cases.delete(r.id);
    }
  }
  // The id changes when the columns are mapped differently, so what is left is matched by e-mail.
  const people = byEmail(unlinked);
  const ambiguous = new Set<string>();
  let missing = 0;
  for (const [email, group] of byEmail([...cases.values()])) {
    const candidates = email === '' ? [] : (people.get(email) ?? []);
    if (candidates.length === 0) missing += group.length;
    else if (candidates.length === 1 && group.length === 1) byRegistrant.set(candidates[0]!.id, group[0]!);
    else for (const r of candidates) ambiguous.add(r.id);
  }
  return { byRegistrant, ambiguous, missing };
}

/** What is still owed; null when the expected amount is not known. */
export function missingCents(r: RegistrantResult): number | null {
  const expected = r.registrant.expectedCents;
  return expected === null ? null : Math.max(expected - r.paidCents, 0);
}

/** `one`: the row's own button, which also takes an ambiguous registrant. `all`: the list's button. */
export function newDebts(
  results: readonly RegistrantResult[],
  links: EventDebts,
  mode: 'one' | 'all',
): { readonly add: NewDebt[]; readonly noAmount: number } {
  const add: NewDebt[] = [];
  let noAmount = 0;
  for (const r of results) {
    const { id, displayName, email } = r.registrant;
    if (!OWES.includes(r.status) || links.byRegistrant.has(id) || (mode === 'all' && links.ambiguous.has(id))) continue;
    const amountCents = missingCents(r);
    if (amountCents === null) noAmount++;
    else add.push({ registrantId: id, name: displayName, email, amountCents });
  }
  return { add, noAmount };
}

/** True when the amount in Perintä is not what is missing now. */
export function amountDiffers(r: RegistrantResult, debt: Debt): boolean {
  const missing = missingCents(r);
  return OWES.includes(r.status) && missing !== null && missing !== debt.amountCents;
}

export function debtNote(r: RegistrantResult, debt: Debt): string {
  if (!OWES.includes(r.status)) return 'Perintätapaus on yhä auki.';
  if (amountDiffers(r, debt)) return `Perinnässä ${euros(debt.amountCents)} · puuttuu nyt ${euros(missingCents(r)!)}`;
  const last = lastContact(debt);
  return `Perinnässä · ${euros(debt.amountCents)} · ${last ? `viimeksi ${formatDate(last.date)}` : 'ei yhteyttä'}`;
}

export function paidWithDebt(r: EventResult, links: EventDebts): number {
  return r.registrants.filter((p) => HAS_PAID.includes(p.status) && links.byRegistrant.has(p.registrant.id)).length;
}

export function leftOut(r: EventResult, links: EventDebts): number {
  return r.registrants.filter(
    (p) => OWES.includes(p.status) && !links.byRegistrant.has(p.registrant.id) && !links.ambiguous.has(p.registrant.id),
  ).length;
}

/** The question before a transfer when someone on the list may have paid already, or null. */
export function transferQuestion(c: { hasStatement: boolean; hasReport: boolean; suggestions: number }): string | null {
  const reasons: string[] = [];
  if (!c.hasStatement) reasons.push('OP:n tiliotetta ei ole lisätty, joten tilisiirrolla maksaneet ovat listalla.');
  if (!c.hasReport) reasons.push('MobilePayn raporttia ei ole lisätty, joten MobilePaylla maksaneet ovat listalla.');
  if (c.suggestions > 0) {
    const open = plural(c.suggestions, 'kuitattava ehdotus', 'kuitattavaa ehdotusta');
    reasons.push(`Tapahtumassa on ${open}, joten joku listalla voi olla jo maksanut.`);
  }
  return reasons.length === 0 ? null : [...reasons, 'Siirretäänkö silti perintään?'].join(' ');
}
