/** Reminder and collection messages, BCC lines and the list of unregistered payers. */
import { texts } from '../../texts';
import { centsForClipboard, formatCents } from '../bookkeeping/values';
import type { Debt } from '../debts';
import { formatDate } from '../format';
import type { Organisation } from '../settings';
import { MESSAGE_KEYS, renderPlainWith } from '../template';
import type { TaxEvent } from './events';
import { missingCents } from './debts';
import type { RegistrantResult } from './match';
import type { TaxPayment } from './payments';

const euros = (cents: number): string => `${formatCents(cents)} €`;

export function eventMessageValues(event: TaxEvent, org: Organisation): Record<string, string> {
  return {
    tapahtuma: event.name,
    summa: event.pricesCents.map(euros).join(' / '),
    erapaiva: formatDate(event.due),
    viite: event.reference,
    linkki: event.linkUrl ?? '',
    saaja: org.name,
    tilinumero: org.iban,
    bic: org.bic,
    nimi: '',
  };
}

export function personMessageValues(event: TaxEvent, org: Organisation, r: RegistrantResult): Record<string, string> {
  const values: Record<string, string> = { ...eventMessageValues(event, org), nimi: r.registrant.displayName };
  const missing = missingCents(r);
  if (missing !== null) values['summa'] = euros(missing);
  return values;
}

/** The amount is the case's own: the treasurer may have changed it. A link asks for one price, so it must be that. */
export function debtMessageValues(event: TaxEvent, org: Organisation, debt: Debt): Record<string, string> {
  const linkFits = event.pricesCents.length === 1 && event.pricesCents[0] === debt.amountCents;
  return {
    ...eventMessageValues(event, org),
    nimi: debt.name,
    summa: euros(debt.amountCents),
    linkki: linkFits ? (event.linkUrl ?? '') : '',
  };
}

export function renderMessage(template: string, values: Readonly<Record<string, string>>): string {
  return renderPlainWith(template, values, MESSAGE_KEYS);
}

export function bccLine(emails: readonly string[]): string {
  return [...new Set(emails.map((e) => e.trim().toLowerCase()).filter((e) => e !== ''))].sort().join('; ');
}

const clean = (s: string): string => s.replace(/[\t\r\n]+/g, ' ');

/** In the language of the app, as it is for the treasurer's own use. */
export function unregisteredTsv(payments: readonly TaxPayment[]): string {
  const { name, amount, date, channel, message } = texts.taxman.columns;
  const rows = payments.map((p) =>
    [
      p.payerName,
      centsForClipboard(p.amountCents),
      formatDate(p.date),
      p.channel === 'mobilepay' ? 'MobilePay' : texts.taxman.transfer,
      p.texts.join(' ').trim(),
    ].map(clean).join('\t'));
  return [[name, amount, date, channel, message].join('\t'), ...rows].join('\n');
}

export function withoutEmail(results: readonly RegistrantResult[]): string[] {
  return results
    .filter((r) => r.registrant.email === '' && (r.status === 'unpaid' || r.status === 'short'))
    .map((r) => r.registrant.displayName);
}
