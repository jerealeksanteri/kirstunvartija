/** Which registrant has which collection case, and who can be moved to collection. */
import { formatCents } from '../bookkeeping/values';
import { lastContact, type Debt, type NewDebt } from '../debts';
import { formatDate, plural } from '../format';
import type { EventResult, RegistrantResult, RegistrantStatus } from './match';
import { nameWords } from './names';
import type { Registrant } from './registrations';

export interface EventDebts {
  readonly byRegistrant: ReadonlyMap<string, Debt>;
  /** Registrants whose e-mail has an open case, but it is not clear whose it is. */
  readonly ambiguous: ReadonlySet<string>;
  /** Registrant ids of the event's cases: the database allows one case per event and id. */
  readonly taken: ReadonlySet<string>;
  /** Cases of the event that fit nobody in the file. */
  readonly missing: number;
}

const OWES: readonly RegistrantStatus[] = ['unpaid', 'short'];
const HAS_PAID: readonly RegistrantStatus[] = ['paid', 'double', 'multiple', 'over'];

const euros = (cents: number): string => `${formatCents(cents)} €`;

/** As the registration reader stores them. */
const emailKey = (email: string): string => email.trim().toLowerCase();

/** The same words in any order. */
const nameKey = (name: string): string => nameWords(name).sort().join(' ');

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

/**
 * An id made of an e-mail depends on the row order and can move to another person, so a case is linked only when the
 * name agrees too.
 */
export function linkDebts(debts: readonly Debt[], eventId: string, registrants: readonly Registrant[]): EventDebts {
  const cases = new Map(debts.filter((d) => d.eventId === eventId).map((d) => [d.registrantId, d]));
  const taken = new Set(cases.keys());
  const byRegistrant = new Map<string, Debt>();
  const unlinked: Registrant[] = [];
  for (const r of registrants) {
    const debt = cases.get(r.id);
    // Without an e-mail the id comes from the file's id column or from the name itself.
    if (!debt || (r.email !== '' && nameKey(debt.name) !== nameKey(r.displayName))) unlinked.push(r);
    else {
      byRegistrant.set(r.id, debt);
      cases.delete(r.id);
    }
  }
  // The id changes when the columns are mapped differently, so what is left is matched by e-mail and name.
  const people = byEmail(unlinked);
  const ambiguous = new Set<string>();
  let missing = 0;
  for (const [email, group] of byEmail([...cases.values()])) {
    let candidates = email === '' ? [] : (people.get(email) ?? []);
    const left: Debt[] = [];
    for (const debt of group) {
      const key = nameKey(debt.name);
      const sameName = candidates.filter((r) => nameKey(r.displayName) === key);
      if (sameName.length === 1 && group.filter((d) => nameKey(d.name) === key).length === 1) {
        byRegistrant.set(sameName[0]!.id, debt);
        candidates = candidates.filter((r) => r !== sameName[0]);
      } else left.push(debt);
    }
    if (left.length > 0) for (const r of candidates) ambiguous.add(r.id);
    missing += Math.max(left.length - candidates.length, 0);
  }
  // Such a row gets no transfer button, so it must say why.
  for (const r of unlinked) if (taken.has(r.id) && !byRegistrant.has(r.id)) ambiguous.add(r.id);
  return { byRegistrant, ambiguous, taken, missing };
}

/**
 * The registrant the case is linked to in the event's results, or null when it is nobody. Undefined when the event
 * has no ready results: then only the id of the transfer is known.
 */
export function registrantOf(debt: Debt, debts: readonly Debt[], results: readonly EventResult[]): string | null | undefined {
  const r = results.find((x) => x.event.id === debt.eventId);
  if (!r?.ready) return undefined;
  const { byRegistrant } = linkDebts(debts, debt.eventId, r.registrants.map((x) => x.registrant));
  return [...byRegistrant].find(([, linked]) => linked.id === debt.id)?.[0] ?? null;
}

/** Whether another registrant has the same e-mail: then the id can move to another person when the rows change. */
export function sharesEmail(r: Registrant, registrants: readonly Registrant[]): boolean {
  return r.email !== '' && registrants.some((x) => x.id !== r.id && emailKey(x.email) === emailKey(r.email));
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
    if (!OWES.includes(r.status) || links.byRegistrant.has(id) || links.taken.has(id)) continue;
    if (mode === 'all' && links.ambiguous.has(id)) continue;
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

/** Those who have paid and whose e-mail has a case that may be theirs. */
function paidUnclear(r: EventResult, links: EventDebts): number {
  return r.registrants.filter((p) => HAS_PAID.includes(p.status) && links.ambiguous.has(p.registrant.id)).length;
}

export function leftOut(r: EventResult, links: EventDebts): number {
  return r.registrants.filter((p) => OWES.includes(p.status) && !links.byRegistrant.has(p.registrant.id)).length;
}

/** What the event's card tells about its cases besides the rows. */
export function debtHints(r: EventResult, links: EventDebts): string[] {
  const hints: string[] = [];
  const paid = paidWithDebt(r, links);
  if (paid > 0) hints.push(`${paid} maksaneella on yhä avoin perintätapaus.`);
  const unclear = paidUnclear(r, links);
  if (unclear > 0) hints.push(`${unclear} maksaneella voi olla avoin perintätapaus. Tarkista Perinnästä.`);
  if (links.missing > 0) {
    const cases = plural(links.missing, 'perintätapaus', 'perintätapausta');
    hints.push(`${cases} ei löydy ilmoittautumisista. Tarkista ${links.missing === 1 ? 'se' : 'ne'} Perinnästä.`);
  }
  return hints;
}

/** The end of the toast after a transfer: `n` people were not moved. */
export function noAmountNote(n: number): string {
  if (n === 0) return '';
  return ` ${n} ilmoittautuneen summa puuttuu, joten ${n === 1 ? 'häntä' : 'heitä'} ei siirretty.`;
}

/** The end of the question that marks the event checked: `n` people would be forgotten. */
export function leftOutNote(n: number): string {
  if (n === 0) return '';
  const people = plural(n, 'maksamaton tai vajaasti maksanut', 'maksamatonta tai vajaasti maksanutta');
  return ` ${people} ei ole perinnässä. ${n === 1 ? 'Hänen' : 'Heidän'} tietonsa eivät säily.`;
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
