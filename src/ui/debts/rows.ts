/** What the Perintä page says about the cases, without the DOM. */
import { formatCents } from '../../domain/bookkeeping/values';
import type { CloseReason, Debt, DebtContact, DebtRow } from '../../domain/debts';
import { formatDate } from '../../domain/format';
import { debtMessageValues, renderMessage } from '../../domain/taxman/messages';
import { texts } from '../../texts';
import type { MessageTemplates } from '../taxman/copy';

export const euros = (cents: number): string => `${formatCents(cents)} €`;

/** '' when nothing is open. */
export function openCount(n: number): string {
  return n === 0 ? '' : texts.debts.open(n);
}

/** Beside Vie tiedot: the file has no cases. '' when nothing is open. */
export function exportNote(n: number): string {
  return n === 0 ? '' : texts.debts.notExported(n);
}

export function totalLine(debts: readonly Debt[]): string {
  if (debts.length === 0) return '';
  return `${openCount(debts.length)} · ${euros(debts.reduce((sum, d) => sum + d.amountCents, 0))}`;
}

export function contactText(c: DebtContact): string {
  return `${texts.debts.contactTypes[c.type]} ${formatDate(c.date)}`;
}

/** Newest first. */
export function historyLine(debt: Debt): string {
  return [...debt.contacts].reverse().map(contactText).join(' · ');
}

export function shownName(debt: Debt): string {
  return debt.name || '—';
}

export function closeQuestion(reason: CloseReason, { debt, event }: DebtRow): string {
  const words = texts.debts.close;
  const ask = reason === 'paid' ? words.paidQuestion : words.waivedQuestion;
  return ask(shownName(debt), event.title, euros(debt.amountCents));
}

export function debtMessage({ debt, event }: DebtRow, t: MessageTemplates, type: 'reminder' | 'collection'): string {
  return renderMessage(t[type], debtMessageValues(event, t.org, debt));
}

/** The selection without the cases that have been closed. */
export function stillOpen(selected: ReadonlySet<string>, debts: readonly Debt[]): Set<string> {
  return new Set(debts.map((d) => d.id).filter((id) => selected.has(id)));
}
