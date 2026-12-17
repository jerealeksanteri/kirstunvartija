/**
 * Bookkeeper's Helper: reads the dropped files, reconciles the statement with the reports and decides whether the
 * cleaned statement and the voucher lines may be downloaded. File contents stay in memory.
 */
import type { SalesPoint } from '../settings';
import { buildAttachment, type Attachment, type ReportSource } from './attachment';
import { cleanedFileName, cleanStatement } from './clean';
import { matchColumns, readCsv, type CsvTable } from './csv';
import { reconcile, type Reconciliation } from './reconcile';
import type { Period } from './settlements';
import { parseReport, type ReportRow } from './report';
import type { BookkeepingSettings } from './settings';
import { buildLedgers } from './settlements';
import { parseStatement, type Statement } from './statement';
import { formatCents } from './values';

export interface InputFile {
  readonly name: string;
  readonly bytes: Uint8Array;
}

export type FileKind = 'statement' | 'report' | 'unknown';

export interface FileStatus {
  readonly name: string;
  readonly kind: FileKind;
  readonly ok: boolean;
  readonly rows: number;
  /** ISO booking-date range. */
  readonly from: string | null;
  readonly to: string | null;
  /** Reports only, display names. */
  readonly salesPoints: readonly string[];
  /** Finnish. */
  readonly error: string | null;
}

export interface BookkeepingResult extends Reconciliation {
  readonly statement: {
    readonly fileName: string;
    readonly from: string;
    readonly to: string;
    readonly multiMonth: boolean;
    readonly totalRows: number;
    readonly removedRows: number;
    readonly keptRows: number;
  };
  readonly duplicates: number;
  /** Null when the gate is closed. */
  readonly cleaned: Uint8Array | null;
  readonly cleanedFileName: string;
  /** Null when the gate is closed; one per sales point with a counted settlement, sorted like `current`. */
  readonly attachments: readonly Attachment[] | null;
  readonly gate: { readonly open: true } | { readonly open: false; readonly reasons: readonly string[] };
  /** Sum of the removed statement rows. */
  readonly removedCents: number;
  /** Σ over current + previousYear of (debit − credit) on the 'Pankki' / 'Netto (siirtosaamisia vastaan)' lines. */
  readonly voucherNetCents: number;
}

export interface BookkeepingRun {
  readonly files: readonly FileStatus[];
  readonly result: BookkeepingResult | null;
  readonly notice: string | null;
}

const UNREADABLE = 'Tiedostoa ei voitu lukea CSV-tiedostona.';
const SECOND_STATEMENT = 'Vain yksi tiliote kerrallaan – poista toinen.';
const BANK_LABELS = new Set(['Pankki', 'Netto (siirtosaamisia vastaan)']);

/** A report is recognised without `Viesti`, so `parseReport` can tell how to download it again. */
const reportColumns = (s: BookkeepingSettings) => {
  const { message: _message, ...others } = s.mpColumns;
  return others;
};

export function detectKind(header: readonly string[], s: BookkeepingSettings): FileKind {
  if (matchColumns(header, s.opColumns).ok) return 'statement';
  if (matchColumns(header, reportColumns(s)).ok) return 'report';
  return 'unknown';
}

/** The missing columns of whichever kind matched more of its columns (the statement on a tie). */
function unknownError(header: readonly string[], s: BookkeepingSettings): string {
  const missing = (wanted: Readonly<Record<string, string>>) => {
    const m = matchColumns(header, wanted);
    return { matched: Object.keys(wanted).length - (m.ok ? 0 : m.missing.length), missing: m.ok ? [] : m.missing };
  };
  const op = missing(s.opColumns);
  const mp = missing(s.mpColumns);
  const list = (mp.matched > op.matched ? mp : op).missing;
  return `Tuntematon tiedosto. Odotettiin OP:n tiliotetta tai MobilePayn raporttia. Puuttuvat sarakkeet: ${list.join(', ')}.`;
}

const status = (name: string, kind: FileKind, fields: Partial<FileStatus> = {}): FileStatus => ({
  name, kind, ok: false, rows: 0, from: null, to: null, salesPoints: [], error: null, ...fields,
});

/** Display names of the report's sales points: the Link Generator label when the number matches, else Myyntipaikka. */
function salesPointNames(rows: readonly ReportRow[], salesPoints: readonly SalesPoint[]): string[] {
  const names = rows.map(
    (r) => salesPoints.find((sp) => sp.number.replace(/^0+/, '') === r.salesPoint)?.label || r.salesPointName,
  );
  return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'fi'));
}

const dateRange = (dates: readonly string[]) => {
  const sorted = [...dates].sort();
  return { from: sorted[0] ?? null, to: sorted[sorted.length - 1] ?? null };
};

export function runBookkeeping(
  files: readonly InputFile[],
  settings: BookkeepingSettings,
  salesPoints: readonly SalesPoint[],
): BookkeepingRun {
  const statuses: FileStatus[] = [];
  let statement: { file: InputFile; value: Statement } | null = null;
  let sawStatement = false;
  const reports: (readonly ReportRow[])[] = [];
  const sources: ReportSource[] = [];

  for (const f of files) {
    try {
      const table: CsvTable = readCsv(f.bytes);
      const kind = detectKind(table.header, settings);
      const rows = table.records.length;
      if (kind === 'unknown') {
        statuses.push(status(f.name, kind, { error: unknownError(table.header, settings) }));
      } else if (kind === 'statement') {
        if (sawStatement) {
          statuses.push(status(f.name, kind, { rows, error: SECOND_STATEMENT }));
          continue;
        }
        sawStatement = true;
        const parsed = parseStatement(f.name, table, settings);
        if (!parsed.ok) {
          statuses.push(status(f.name, kind, { rows, error: parsed.error }));
          continue;
        }
        statement = { file: f, value: parsed.value };
        const { from, to } = parsed.value;
        statuses.push(status(f.name, kind, { ok: true, rows, from: from || null, to: to || null }));
      } else {
        const parsed = parseReport(f.name, table, settings, sources.length);
        if (!parsed.ok) {
          statuses.push(status(f.name, kind, { rows, error: parsed.error }));
          continue;
        }
        reports.push(parsed.value);
        sources.push({ name: f.name, bytes: f.bytes, table });
        statuses.push(
          status(f.name, kind, {
            ok: true,
            rows,
            ...dateRange(parsed.value.map((r) => r.bookingDate)),
            salesPoints: salesPointNames(parsed.value, salesPoints),
          }),
        );
      }
    } catch {
      statuses.push(status(f.name, 'unknown', { error: UNREADABLE }));
    }
  }

  if (!statement) return { files: statuses, result: null, notice: 'Lisää OP:n tiliote.' };
  return {
    files: statuses,
    result: bookkeep(statement.file, statement.value, reports, sources, settings, salesPoints),
    notice: reports.length === 0 ? 'Lisää MobilePayn raportit.' : null,
  };
}

/** One attachment per sales point with a counted settlement: those of `current` first, then previous-year-only ones. */
function attachmentsFor(r: Reconciliation, sources: readonly ReportSource[], statement: Statement): Attachment[] {
  const bySalesPoint = new Map<string, Set<Period>>();
  for (const m of r.matches) {
    if (!m.period || m.status === 'missing' || m.status === 'incomplete') continue;
    const set = bySalesPoint.get(m.period.salesPoint) ?? new Set<Period>();
    set.add(m.period);
    bySalesPoint.set(m.period.salesPoint, set);
  }
  const order = [...new Set([...r.current, ...r.previousYear].map((t) => t.salesPoint))];
  return order.flatMap((sp) => {
    const periods = bySalesPoint.get(sp);
    return periods && periods.size > 0
      ? [buildAttachment(sp, [...periods], sources, statement.from, statement.to)]
      : [];
  });
}

function bookkeep(
  file: InputFile,
  statement: Statement,
  reports: readonly (readonly ReportRow[])[],
  sources: readonly ReportSource[],
  settings: BookkeepingSettings,
  salesPoints: readonly SalesPoint[],
): BookkeepingResult {
  const { ledgers, duplicates } = buildLedgers(reports);
  const reconciliation = reconcile(statement, ledgers, salesPoints, settings);

  const removed = statement.rows.filter((r) => r.kind === 'mobilepay');
  const removedCents = removed.reduce((sum, r) => sum + r.amountCents, 0);
  const voucherNetCents = [...reconciliation.current, ...reconciliation.previousYear]
    .flatMap((t) => t.voucher)
    .filter((l) => BANK_LABELS.has(l.label))
    .reduce((sum, l) => sum + l.debit - l.credit, 0);

  const reasons = [...new Set(reconciliation.matches.flatMap((m) => (m.reason === null ? [] : [m.reason])))];
  if (reasons.length === 0 && removedCents !== voucherNetCents) {
    reasons.push(
      `Tiliotteelta poistettavien MobilePay-rivien summa (${formatCents(removedCents)} €) ei vastaa tositerivien ` +
        `nettosummaa (${formatCents(voucherNetCents)} €). Puhdistettua tiliotetta ja tositerivejä ei voi ladata.`,
    );
  }
  const gate: BookkeepingResult['gate'] = reasons.length === 0 ? { open: true } : { open: false, reasons };

  const attachments = gate.open ? attachmentsFor(reconciliation, sources, statement) : null;

  const totalRows = statement.rows.length;
  return {
    ...reconciliation,
    statement: {
      fileName: statement.fileName,
      from: statement.from,
      to: statement.to,
      multiMonth: statement.from.slice(0, 7) !== statement.to.slice(0, 7),
      totalRows,
      removedRows: removed.length,
      keptRows: totalRows - removed.length,
    },
    duplicates,
    cleaned: gate.open ? cleanStatement(file.bytes, statement.table, removed.map((r) => r.record)) : null,
    cleanedFileName: cleanedFileName(statement.fileName),
    attachments,
    gate,
    removedCents,
    voucherNetCents,
  };
}
