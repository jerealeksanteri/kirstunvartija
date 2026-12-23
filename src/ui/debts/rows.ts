/** What the Perintä page says about the cases, without the DOM. */
import { formatCents } from '../../domain/bookkeeping/values';
import type { CloseReason, ContactType, Debt, DebtContact, DebtRow } from '../../domain/debts';
import { formatDate, plural } from '../../domain/format';
import { debtMessageValues, renderMessage } from '../../domain/taxman/messages';
import type { MessageTemplates } from '../taxman/copy';

export const CONTACT_LABELS: Record<ContactType, string> = { reminder: 'Muistutus', collection: 'Perintä', other: 'Muu' };

const CLOSE_VERBS: Record<CloseReason, string> = { paid: 'Merkitäänkö maksetuksi', waived: 'Luovutaanko saatavasta' };

export const euros = (cents: number): string => `${formatCents(cents)} €`;

/** '' when nothing is open. */
export function openCount(n: number): string {
  return n === 0 ? '' : plural(n, 'avoin', 'avointa');
}

/** Beside Vie tiedot: the file has no cases. '' when nothing is open. */
export function exportNote(n: number): string {
  if (n === 0) return '';
  const cases = n === 1 ? '1 avoin perintätapaus' : `${n} avointa perintätapausta`;
  return `${cases} ei siirry tiedoston mukana. Selvitä ${n === 1 ? 'se' : 'ne'} ennen kuin rahastonhoitaja vaihtuu.`;
}

export function totalLine(debts: readonly Debt[]): string {
  if (debts.length === 0) return '';
  return `${openCount(debts.length)} · ${euros(debts.reduce((sum, d) => sum + d.amountCents, 0))}`;
}

export function contactText(c: DebtContact): string {
  return `${CONTACT_LABELS[c.type]} ${formatDate(c.date)}`;
}

/** Newest first. */
export function historyLine(debt: Debt): string {
  return [...debt.contacts].reverse().map(contactText).join(' · ');
}

export function shownName(debt: Debt): string {
  return debt.name || '—';
}

export function closeQuestion(reason: CloseReason, { debt, event }: DebtRow): string {
  return `${CLOSE_VERBS[reason]}: ${shownName(debt)}, ${event.title}, ${euros(debt.amountCents)}? ` +
    'Tapauksen tiedot poistetaan, eikä niitä saa takaisin.';
}

export function debtMessage({ debt, event }: DebtRow, t: MessageTemplates, type: 'reminder' | 'collection'): string {
  return renderMessage(t[type], debtMessageValues(event, t.org, debt));
}

/** The selection without the cases that have been closed. */
export function stillOpen(selected: ReadonlySet<string>, debts: readonly Debt[]): Set<string> {
  return new Set(debts.map((d) => d.id).filter((id) => selected.has(id)));
}
