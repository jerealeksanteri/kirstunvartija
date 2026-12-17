/** Parses a MobilePay report. Customer name, phone, Palkkio and Nettosumma are never read into the model. */
import { matchColumns, type CsvTable } from './csv';
import type { BookkeepingSettings, MpTypes } from './settings';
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
  /** Raw fields of the record except customer name and phone, joined by '\u001f'; used only for de-duplication. */
  readonly key: string;
}

const MISSING_MESSAGE =
  'Raportista puuttuu Viesti-sarake, joten maksuja ei voi jakaa vakioviitteille. Lataa raportti uudelleen MobilePayn portaalista ja valitse latauksessa Henkilökohtaiset tiedot.';

/** Customer name and phone columns (lower-case), left out of `ReportRow.key`. */
const PERSONAL_COLUMNS: readonly string[] = ['asiakkaan nimi', 'asiakkaan puhelinnumero'];

export function parseReport(fileName: string, table: CsvTable, s: BookkeepingSettings, source = 0): ParseResult<readonly ReportRow[]> {
  const cols = s.mpColumns;
  const { message: messageColumn, ...others } = cols;
  const match = matchColumns(table.header, others);
  if (!match.ok) return { ok: false, error: `Raportista puuttuu sarake: ${match.missing.join(', ')}.` };
  const msg = matchColumns(table.header, { message: messageColumn });
  if (!msg.ok) return { ok: false, error: MISSING_MESSAGE };
  const ix = { ...match.index, message: msg.index.message };

  // Customer name and phone stay out of the de-duplication key; without those columns every field is used.
  const personal = new Set(
    table.header.flatMap((h, i) => (PERSONAL_COLUMNS.includes(h.replace(/^\uFEFF/, '').trim().toLowerCase()) ? [i] : [])),
  );

  const typeByName = new Map<string, Exclude<ReportRowType, 'unknown'>>();
  for (const k of Object.keys(s.types) as (keyof MpTypes)[]) typeByName.set(s.types[k].trim().toLowerCase(), k);

  const rows: ReportRow[] = [];
  for (const rec of table.records) {
    const cell = (i: number) => (rec.fields[i] ?? '').trim();
    const amount = parseCents(cell(ix.amount));
    if (amount === null) {
      return { ok: false, error: `Raportin sarakkeen "${cols.amount}" arvoa "${cell(ix.amount)}" ei voi lukea summaksi (rivi ${rec.line}).` };
    }
    const balance = parseCents(cell(ix.balance));
    if (balance === null) {
      return { ok: false, error: `Raportin sarakkeen "${cols.balance}" arvoa "${cell(ix.balance)}" ei voi lukea summaksi (rivi ${rec.line}).` };
    }
    const bookingDate = parseDate(cell(ix.bookingDate));
    if (bookingDate === null) {
      return {
        ok: false,
        error: `Raportin sarakkeen "${cols.bookingDate}" arvoa "${cell(ix.bookingDate)}" ei voi lukea päivämääräksi (rivi ${rec.line}).`,
      };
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
      key: rec.fields.filter((_, i) => !personal.has(i)).join('\u001f'),
    });
  }
  return { ok: true, value: rows };
}
