/** Parses an OP statement and recognises the MobilePay settlements on it. */
import { matchColumns, type CsvTable } from './csv';
import { referenceKey, salesPointFromReference, settlementDateFromReference, type BookkeepingSettings } from './settings';
import { parseCents, parseDate } from './values';

export type StatementRowKind = 'mobilepay' | 'suspect' | 'other';

export interface StatementRow {
  /** Index into `table.records`. */
  readonly record: number;
  readonly line: number;
  /** ISO date. */
  readonly bookingDate: string;
  readonly amountCents: number;
  /** As in the file. */
  readonly reference: string;
  readonly referenceKey: string;
  readonly payer: string;
  readonly explanation: string;
  readonly kind: StatementRowKind;
  /** From the reference pattern, for 'mobilepay' and 'suspect'. */
  readonly salesPoint: string | null;
  /** From the reference, falling back to the booking date. */
  readonly settlementDate: string;
}

export interface Statement {
  readonly fileName: string;
  readonly table: CsvTable;
  readonly rows: readonly StatementRow[];
  /** Earliest and latest booking date; empty when there are no rows. */
  readonly from: string;
  readonly to: string;
}

export type ParseResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

const normalisePayer = (s: string) => s.toUpperCase().replace(/\s+/g, ' ').trim().replace(/[,.;]+$/, '').trim();

export function parseStatement(fileName: string, table: CsvTable, s: BookkeepingSettings): ParseResult<Statement> {
  const cols = s.opColumns;
  const match = matchColumns(table.header, {
    bookingDate: cols.bookingDate,
    amount: cols.amount,
    explanation: cols.explanation,
    payer: cols.payer,
    reference: cols.reference,
  });
  if (!match.ok) return { ok: false, error: `Tiliotteesta puuttuu sarake: ${match.missing.join(', ')}.` };
  const { index } = match;

  const names = s.payerNames.map(normalisePayer).filter(Boolean);
  const wantedExplanation = s.statementExplanation.trim().toLowerCase();
  const rows: StatementRow[] = [];

  for (const [record, rec] of table.records.entries()) {
    const field = (i: number) => rec.fields[i] ?? '';
    const rawDate = field(index.bookingDate);
    const bookingDate = parseDate(rawDate);
    if (!bookingDate) {
      return { ok: false, error: `Tiliotteen sarakkeen "${cols.bookingDate}" arvoa "${rawDate}" ei voi lukea päivämääräksi (rivi ${rec.line}).` };
    }
    const rawAmount = field(index.amount);
    const amountCents = parseCents(rawAmount);
    if (amountCents === null) {
      return { ok: false, error: `Tiliotteen sarakkeen "${cols.amount}" arvoa "${rawAmount}" ei voi lukea summaksi (rivi ${rec.line}).` };
    }

    const reference = field(index.reference);
    const payer = field(index.payer);
    const explanation = field(index.explanation);
    const salesPoint = salesPointFromReference(reference, s);

    let kind: StatementRowKind = 'other';
    if (salesPoint !== null) {
      const payerKey = normalisePayer(payer);
      const known = names.some((n) => payerKey.startsWith(n));
      kind = known && explanation.trim().toLowerCase() === wantedExplanation ? 'mobilepay' : 'suspect';
    }

    rows.push({
      record,
      line: rec.line,
      bookingDate,
      amountCents,
      reference,
      referenceKey: referenceKey(reference, s),
      payer,
      explanation,
      kind,
      salesPoint,
      settlementDate: (salesPoint !== null && settlementDateFromReference(reference, s)) || bookingDate,
    });
  }

  const dates = rows.map((r) => r.bookingDate).sort();
  return { ok: true, value: { fileName, table, rows, from: dates[0] ?? '', to: dates[dates.length - 1] ?? '' } };
}
