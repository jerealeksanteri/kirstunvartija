/** Turns the OP statement and the MobilePay report into one list of payments for Maksuvalvonta. */
import { texts } from '../../texts';
import { readCsv, matchColumns } from '../bookkeeping/csv';
import { detectKind, unknownError, type InputFile } from '../bookkeeping/index';
import { parseReport } from '../bookkeeping/report';
import type { BookkeepingSettings } from '../bookkeeping/settings';
import { parseStatement } from '../bookkeeping/statement';
import { formatDate } from '../format';
import { fnv1a } from './hash';
import type { TaxmanSettings } from './settings';

export { fnv1a } from './hash';

export interface TaxPayment {
  /** 'op:<archive>' | 'mp:sale:<psp>' | 'mp:refund:<psp>' | 'op#<hash>' | 'mp#<hash>' */
  readonly id: string;
  readonly channel: 'mobilepay' | 'transfer';
  readonly kind: 'payment' | 'refund';
  /** ISO. */
  readonly date: string;
  /** Refunds negative. */
  readonly amountCents: number;
  readonly payerName: string;
  /** MobilePay: [Viesti]; OP: [Viite, Viesti]. */
  readonly texts: readonly string[];
  readonly salesPoint: string | null;
}

export interface PaymentFileStatus {
  readonly name: string;
  readonly kind: 'statement' | 'report' | 'unknown';
  readonly ok: boolean;
  readonly rows: number;
  readonly from: string | null;
  readonly to: string | null;
  readonly error: string | null;
  readonly coverageNote: string | null;
}

export interface PaymentRead {
  readonly files: readonly PaymentFileStatus[];
  readonly payments: readonly TaxPayment[];
  readonly duplicates: number;
  readonly unknownTypeRows: number;
  readonly hasStatement: boolean;
  readonly hasReport: boolean;
}

const status = (name: string, kind: PaymentFileStatus['kind'], fields: Partial<PaymentFileStatus> = {}): PaymentFileStatus => ({
  name, kind, ok: false, rows: 0, from: null, to: null, error: null, coverageNote: null, ...fields,
});

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

function coverageNote(from: string | null, to: string | null, range: { from: string; to: string }): string | null {
  if (!from || !to) return null;
  if (dayNumber(from) - dayNumber(range.from) <= 7 && dayNumber(range.to) - dayNumber(to) <= 7) return null;
  return `Tiedoston rivit kattavat vain ajan ${formatDate(from)}–${formatDate(to)} – tarkista, että latasit koko aikavälin.`;
}

const minMax = (dates: readonly string[]) => {
  const sorted = [...dates].sort();
  return { from: sorted[0] ?? null, to: sorted[sorted.length - 1] ?? null };
};

export function readPaymentFiles(
  files: readonly InputFile[],
  bk: BookkeepingSettings,
  tx: TaxmanSettings,
  range: { from: string; to: string },
): PaymentRead {
  const statuses: PaymentFileStatus[] = [];
  const all: TaxPayment[] = [];
  let unknownTypeRows = 0;
  let hasStatement = false;
  let hasReport = false;

  for (const f of files) {
    try {
      const table = readCsv(f.bytes);
      const kind = detectKind(table.header, bk);
      const rows = table.records.length;
      if (kind === 'unknown') {
        statuses.push(status(f.name, kind, { error: unknownError(table.header, bk) }));
      } else if (kind === 'statement') {
        const parsed = parseStatement(f.name, table, bk);
        if (!parsed.ok) {
          statuses.push(status(f.name, kind, { rows, error: parsed.error }));
          continue;
        }
        const extra = matchColumns(table.header, {
          payer: bk.opColumns.payer, message: bk.opColumns.message, archiveId: bk.opColumns.archiveId,
        });
        if (!extra.ok) {
          statuses.push(status(f.name, kind, { rows, error: `Tiliotteesta puuttuu sarake: ${extra.missing.join(', ')}.` }));
          continue;
        }
        hasStatement = true;
        for (const [i, r] of parsed.value.rows.entries()) {
          if (!(r.amountCents > 0 && r.kind === 'other')) continue;
          const rec = table.records[i]!;
          const message = rec.fields[extra.index.message] ?? '';
          const archive = (rec.fields[extra.index.archiveId] ?? '').trim();
          const id = archive
            ? `op:${archive}`
            : `op#${fnv1a([r.bookingDate, r.amountCents, r.reference, message, r.payer].join('|'))}`;
          all.push({
            id, channel: 'transfer', kind: 'payment', date: r.bookingDate, amountCents: r.amountCents,
            payerName: r.payer.trim(), texts: [r.reference, message], salesPoint: null,
          });
        }
        const { from, to } = parsed.value;
        statuses.push(
          status(f.name, kind, {
            ok: true, rows, from: from || null, to: to || null, coverageNote: coverageNote(from || null, to || null, range),
          }),
        );
      } else {
        const parsed = parseReport(f.name, table, bk, 0);
        if (!parsed.ok) {
          statuses.push(status(f.name, kind, { rows, error: parsed.error }));
          continue;
        }
        const extra = matchColumns(table.header, { name: tx.customerNameColumn, psp: tx.paymentIdColumn });
        if (!extra.ok) {
          statuses.push(
            status(f.name, kind, {
              rows,
              error: `Raportista puuttuu sarake ${extra.missing[0]}, jota Maksuvalvonta tarvitsee. Lataa raportti uudelleen ja valitse latauksessa Henkilökohtaiset tiedot.`,
            }),
          );
          continue;
        }
        hasReport = true;
        for (const [i, r] of parsed.value.entries()) {
          if (r.type === 'unknown') unknownTypeRows++;
          if (r.type !== 'sale' && r.type !== 'refund') continue;
          const rec = table.records[i]!;
          const psp = (rec.fields[extra.index.psp] ?? '').trim();
          const sale = r.type === 'sale';
          const id = psp ? `mp:${r.type}:${psp}` : `mp#${fnv1a(r.key)}`;
          all.push({
            id, channel: 'mobilepay', kind: sale ? 'payment' : 'refund', date: r.bookingDate,
            amountCents: sale ? r.amountCents : -Math.abs(r.amountCents),
            payerName: (rec.fields[extra.index.name] ?? '').trim(), texts: [r.message], salesPoint: r.salesPoint,
          });
        }
        const { from, to } = minMax(parsed.value.map((r) => r.bookingDate));
        statuses.push(status(f.name, kind, { ok: true, rows, from, to, coverageNote: coverageNote(from, to, range) }));
      }
    } catch {
      statuses.push(status(f.name, 'unknown', { error: texts.bookkeeping.errors.unreadable }));
    }
  }

  const seen = new Set<string>();
  const payments: TaxPayment[] = [];
  let duplicates = 0;
  for (const p of all) {
    if (seen.has(p.id)) duplicates++;
    else {
      seen.add(p.id);
      payments.push(p);
    }
  }
  payments.sort(
    (a, b) =>
      (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) ||
      a.amountCents - b.amountCents ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return { files: statuses, payments, duplicates, unknownTypeRows, hasStatement, hasReport };
}
