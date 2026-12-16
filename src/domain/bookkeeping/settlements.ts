/**
 * Groups MobilePay report rows into settlements. The order comes from the saldo chain (each row's Saldo is the
 * previous Saldo plus its Summa), and a settlement is every row after the previous payout row, that payout included.
 * Booking dates never decide where a settlement ends.
 */
import type { ReportRow, ReportRowType } from './report';

/** Cents per type, payout row excluded. */
export type PeriodSums = Readonly<Record<Exclude<ReportRowType, 'payout'>, number>>;
export type PeriodIssue = 'incomplete-start' | 'sum-mismatch';

export interface Period {
  readonly salesPoint: string;
  readonly salesPointName: string;
  /** Includes the closing payout row. */
  readonly rows: readonly ReportRow[];
  readonly end: 'payout' | 'open';
  /** Raw Tilaustunnus/Viite of the payout row. */
  readonly payoutReference: string | null;
  /** −Summa of the payout row (positive). */
  readonly payoutCents: number | null;
  readonly openingBalanceCents: number;
  /** ISO dates spanning all rows, payout row included. */
  readonly firstDate: string;
  readonly lastDate: string;
  readonly sums: PeriodSums;
  readonly issues: readonly PeriodIssue[];
  readonly unknownTypes: readonly { readonly rawType: string; readonly count: number; readonly cents: number }[];
}

export type Ledger =
  | { readonly ok: true; readonly salesPoint: string; readonly salesPointName: string; readonly periods: readonly Period[] }
  | { readonly ok: false; readonly salesPoint: string; readonly salesPointName: string; readonly error: string };

const chains = (prev: ReportRow, row: ReportRow) => row.balanceCents === prev.balanceCents + row.amountCents;

/** Index of the first row that does not chain from the one before it, or `rows.length` if all do. */
function firstBreak(rows: readonly ReportRow[]): number {
  for (let i = 1; i < rows.length; i++) if (!chains(rows[i - 1]!, rows[i]!)) return i;
  return rows.length;
}

const inFileError = (row: ReportRow) =>
  `Saldo ei täsmää rivillä ${row.line} (tiedosto ${row.fileName}) – tiedosto on muokattu tai rivejä puuttuu.`;

/**
 * One file's rows of one sales point in chain order, or the error naming the first row that breaks it. When the
 * chain holds both ways (amounts alternate ±x), the booking dates of the first and last row decide the order.
 */
function orient(slice: readonly ReportRow[]): { rows: readonly ReportRow[] } | { error: string } {
  const forward = firstBreak(slice);
  const reversed = [...slice].reverse();
  const backward = firstBreak(reversed);
  if (forward === slice.length && backward === reversed.length && slice.length > 1) {
    const first = slice[0]!;
    const last = slice[slice.length - 1]!;
    if (first.bookingDate < last.bookingDate) return { rows: slice };
    if (first.bookingDate > last.bookingDate) return { rows: reversed };
    return { error: `Rivien järjestystä ei voi päätellä (tiedosto ${first.fileName}) – lataa raportti uudelleen.` };
  }
  if (forward === slice.length) return { rows: slice };
  if (backward === reversed.length) return { rows: reversed };
  // Name the row where the more plausible order (the one that holds longer) breaks.
  return { error: inFileError(backward > forward ? reversed[backward]! : slice[forward]!) };
}

function emptySums(): Record<Exclude<ReportRowType, 'payout'>, number> {
  return { sale: 0, refund: 0, fees: 0, topUp: 0, creditNote: 0, correction: 0, unknown: 0 };
}

function makePeriod(salesPoint: string, salesPointName: string, rows: readonly ReportRow[], first: boolean): Period {
  const head = rows[0]!;
  const last = rows[rows.length - 1]!;
  const payout = last.type === 'payout' ? last : null;
  const sums = emptySums();
  const unknown = new Map<string, { rawType: string; count: number; cents: number }>();
  let firstDate = head.bookingDate;
  let lastDate = head.bookingDate;
  let net = 0;
  for (const r of rows) {
    if (r.bookingDate < firstDate) firstDate = r.bookingDate;
    if (r.bookingDate > lastDate) lastDate = r.bookingDate;
    if (r.type === 'payout') continue;
    sums[r.type] += r.amountCents;
    net += r.amountCents;
    if (r.type === 'unknown') {
      const u = unknown.get(r.rawType) ?? { rawType: r.rawType, count: 0, cents: 0 };
      u.count++;
      u.cents += r.amountCents;
      unknown.set(r.rawType, u);
    }
  }
  const openingBalanceCents = head.balanceCents - head.amountCents;
  const payoutCents = payout ? -payout.amountCents : null;
  const issues: PeriodIssue[] = [];
  if (first && openingBalanceCents !== 0) issues.push('incomplete-start');
  else if (payoutCents !== null && net !== payoutCents) issues.push('sum-mismatch');
  return {
    salesPoint,
    salesPointName,
    rows,
    end: payout ? 'payout' : 'open',
    payoutReference: payout ? payout.payoutReference : null,
    payoutCents,
    openingBalanceCents,
    firstDate,
    lastDate,
    sums,
    issues,
    unknownTypes: [...unknown.values()],
  };
}

function buildLedger(
  salesPoint: string,
  salesPointName: string,
  slices: readonly (readonly ReportRow[])[],
  seen: Set<string>,
): { ledger: Ledger; duplicates: number } {
  const fail = (error: string) => ({ ledger: { ok: false, salesPoint, salesPointName, error } as const, duplicates: 0 });

  const oriented: (readonly ReportRow[])[] = [];
  for (const slice of slices) {
    const o = orient(slice);
    if ('error' in o) return fail(o.error);
    oriented.push(o.rows);
  }
  oriented.sort((a, b) => (a[0]!.bookingDate < b[0]!.bookingDate ? -1 : a[0]!.bookingDate > b[0]!.bookingDate ? 1 : 0));

  const rows: ReportRow[] = [];
  let duplicates = 0;
  for (const row of oriented.flat()) {
    if (seen.has(row.key)) {
      duplicates++;
      continue;
    }
    seen.add(row.key);
    const prev = rows[rows.length - 1];
    if (prev && !chains(prev, row)) {
      return fail(
        prev.fileName === row.fileName
          ? inFileError(row)
          : `Saldo ei täsmää tiedostojen ${prev.fileName} ja ${row.fileName} välillä – raporttien väliin jää aukko.`,
      );
    }
    rows.push(row);
  }

  const periods: Period[] = [];
  let start = 0;
  rows.forEach((row, i) => {
    if (row.type !== 'payout') return;
    periods.push(makePeriod(salesPoint, salesPointName, rows.slice(start, i + 1), periods.length === 0));
    start = i + 1;
  });
  if (start < rows.length) periods.push(makePeriod(salesPoint, salesPointName, rows.slice(start), periods.length === 0));
  return { ledger: { ok: true, salesPoint, salesPointName, periods }, duplicates };
}

/**
 * Builds one ledger per sales point from parsed reports (one array per file, in file order). Files may be
 * newest-first, overlap (identical rows are dropped and counted) or combine several sales points.
 */
export function buildLedgers(reports: readonly (readonly ReportRow[])[]): {
  readonly ledgers: readonly Ledger[];
  readonly duplicates: number;
} {
  const bySalesPoint = new Map<string, { name: string; slices: ReportRow[][] }>();
  for (const report of reports) {
    const fileSlices = new Map<string, ReportRow[]>();
    for (const row of report) {
      let slice = fileSlices.get(row.salesPoint);
      if (!slice) {
        slice = [];
        fileSlices.set(row.salesPoint, slice);
        const sp = bySalesPoint.get(row.salesPoint) ?? { name: row.salesPointName, slices: [] };
        sp.slices.push(slice);
        bySalesPoint.set(row.salesPoint, sp);
      }
      slice.push(row);
    }
  }

  const seen = new Set<string>();
  let duplicates = 0;
  const ledgers = [...bySalesPoint.keys()]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((salesPoint) => {
      const sp = bySalesPoint.get(salesPoint)!;
      const built = buildLedger(salesPoint, sp.name, sp.slices, seen);
      duplicates += built.duplicates;
      return built.ledger;
    });
  return { ledgers, duplicates };
}
