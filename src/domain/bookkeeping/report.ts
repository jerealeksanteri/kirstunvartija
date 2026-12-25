/** Parses a MobilePay report. Customer name, phone, Palkkio and Nettosumma are never read into the model. */
import { texts } from '../../texts';
import { matchColumns, type CsvTable } from './csv';
import { reportColumnNames, type BookkeepingSettings, type MpTypes } from './settings';
import type { ParseResult } from './statement';
import { parseCents, parseDate } from './values';

export type ReportRowType = 'sale' | 'refund' | 'fees' | 'payout' | 'topUp' | 'creditNote' | 'correction' | 'unknown';

export interface ReportRow {
  readonly fileName: string;
  readonly line: number;
  /** Index of the report file in the run. */
  readonly source: number;
  /** Byte range of the record in the original file; the end is exclusive and includes the line terminator. */
  readonly byteStart: number;
  readonly byteEnd: number;
  /** Short number without leading zeros. */
  readonly salesPoint: string;
  readonly salesPointName: string;
  /** ISO date. */
  readonly bookingDate: string;
  readonly type: ReportRowType;
  readonly rawType: string;
  readonly amountCents: number;
  readonly balanceCents: number;
  readonly message: string;
  readonly payoutReference: string;
  readonly plannedPayoutDate: string;
  /** Raw fields of the record except those of `NOT_IN_KEY`, joined by '\u001f'; used only for de-duplication. */
  readonly key: string;
}

/**
 * Columns (lower-case) in Finnish and in English that are left out of `ReportRow.key`: customer name and phone, because
 * they are personal, and the payment solution, because MobilePay renames its values on 12 January 2027 and the same row
 * would then differ between two downloads.
 */
const NOT_IN_KEY: readonly string[] = [
  'asiakkaan nimi', 'asiakkaan puhelinnumero', 'customer name', 'customer phone number',
  'maksuratkaisu', 'payment solution',
];

export function parseReport(fileName: string, table: CsvTable, s: BookkeepingSettings, source = 0): ParseResult<readonly ReportRow[]> {
  const cols = s.mpColumns;
  const { message: _message, ...others } = reportColumnNames(s);
  const match = matchColumns(table.header, others);
  if (!match.ok) return { ok: false, error: texts.bookkeeping.errors.reportColumns(match.missing.join(', ')) };
  const msg = matchColumns(table.header, { message: cols.message });
  if (!msg.ok) return { ok: false, error: texts.bookkeeping.errors.reportMessage(cols.message) };
  const ix = { ...match.index, message: msg.index.message };

  const notInKey = new Set(
    table.header.flatMap((h, i) => (NOT_IN_KEY.includes(h.replace(/^\uFEFF/, '').trim().toLowerCase()) ? [i] : [])),
  );

  const typeByName = new Map<string, Exclude<ReportRowType, 'unknown'>>();
  for (const k of Object.keys(s.types) as (keyof MpTypes)[]) typeByName.set(s.types[k].trim().toLowerCase(), k);

  const rows: ReportRow[] = [];
  for (const rec of table.records) {
    const cell = (i: number) => (rec.fields[i] ?? '').trim();
    const amount = parseCents(cell(ix.amount));
    if (amount === null) {
      return { ok: false, error: texts.bookkeeping.errors.reportAmount(cols.amount, cell(ix.amount), rec.line) };
    }
    const balance = parseCents(cell(ix.balance));
    if (balance === null) {
      return { ok: false, error: texts.bookkeeping.errors.reportAmount(cols.balance, cell(ix.balance), rec.line) };
    }
    const bookingDate = parseDate(cell(ix.bookingDate));
    if (bookingDate === null) {
      return { ok: false, error: texts.bookkeeping.errors.reportDate(cols.bookingDate, cell(ix.bookingDate), rec.line) };
    }
    const rawType = cell(ix.type);
    rows.push({
      fileName,
      line: rec.line,
      source,
      byteStart: rec.byteStart,
      byteEnd: rec.byteEnd,
      salesPoint: cell(ix.shortNumber).replace(/^0+/, ''),
      salesPointName: cell(ix.salesPoint),
      bookingDate,
      type: typeByName.get(rawType.toLowerCase()) ?? 'unknown',
      rawType,
      amountCents: amount,
      balanceCents: balance,
      message: cell(ix.message),
      payoutReference: cell(ix.payoutReference),
      plannedPayoutDate: cell(ix.plannedPayoutDate),
      key: rec.fields.filter((_, i) => !notInKey.has(i)).join('\u001f'),
    });
  }
  return { ok: true, value: rows };
}
