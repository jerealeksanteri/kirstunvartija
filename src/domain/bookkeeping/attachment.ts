/**
 * Builds the voucher attachment: the original report header and the byte-identical original rows of a sales
 * point's settlements. Rows are copied from the source bytes, never re-serialised from the model.
 */
import type { CsvTable } from './csv';
import type { ReportRow } from './report';
import type { Period } from './settlements';

export interface ReportSource {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly table: CsvTable;
}

export type Attachment =
  | { readonly ok: true; readonly salesPoint: string; readonly fileName: string; readonly bytes: Uint8Array }
  | { readonly ok: false; readonly salesPoint: string; readonly error: string };

export const ATTACHMENT_FORMAT_ERROR =
  'Raportit ovat eri muodossa. Lataa myyntipaikan raportti yhtenä tiedostona, niin liite voidaan muodostaa.';

export function attachmentFileName(salesPoint: string, from: string, to: string): string {
  return `MobilePay_${salesPoint}_${from}_${to}.csv`;
}

const LF = 0x0a;
const CR = 0x0d;

/** The header record without its line terminator. */
function headerBytes(s: ReportSource): Uint8Array {
  const { byteStart, byteEnd } = s.table.headerRecord;
  let end = byteEnd;
  if (end > byteStart && s.bytes[end - 1] === LF) end--;
  if (end > byteStart && s.bytes[end - 1] === CR) end--;
  return s.bytes.subarray(byteStart, end);
}

const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

/** The line terminator of the file: that of its header record. */
function lineEnding(s: ReportSource): Uint8Array {
  const { byteStart, byteEnd } = s.table.headerRecord;
  return byteEnd - byteStart >= 2 && s.bytes[byteEnd - 2] === CR && s.bytes[byteEnd - 1] === LF ? Uint8Array.of(CR, LF) : Uint8Array.of(LF);
}

/**
 * periods: the sales point's settlements on this statement; from/to: the statement's ISO booking-date range.
 * Precondition: `periods` has rows and every row's `source` indexes `sources`; otherwise this throws (caller error).
 * A row that lacks a line terminator is followed by the line ending of its own file.
 */
export function buildAttachment(
  salesPoint: string,
  periods: readonly Period[],
  sources: readonly ReportSource[],
  from: string,
  to: string,
): Attachment {
  // Rows per source, in the order the sources first occur; a row counts once.
  const bySource = new Map<number, Map<number, ReportRow>>();
  for (const row of periods.flatMap((p) => p.rows)) {
    let rows = bySource.get(row.source);
    if (!rows) {
      rows = new Map();
      bySource.set(row.source, rows);
    }
    rows.set(row.byteStart, row);
  }

  if (bySource.size === 0) throw new Error('buildAttachment: no rows in periods');
  const used = [...bySource.keys()].map((i) => {
    const s = sources[i];
    if (!s) throw new Error(`buildAttachment: no report source for index ${i}`);
    return s;
  });
  const first = used[0]!;
  const head = headerBytes(first);
  if (used.some((s) => !same(headerBytes(s), head))) {
    return { ok: false, salesPoint, error: ATTACHMENT_FORMAT_ERROR };
  }

  const record = first.table.headerRecord;

  const parts: Uint8Array[] = [];
  if (first.table.bom) parts.push(Uint8Array.of(0xef, 0xbb, 0xbf));
  parts.push(first.bytes.subarray(record.byteStart, record.byteEnd));
  let endsWithLf = first.bytes[record.byteEnd - 1] === LF;
  // Line ending of the file the previous chunk came from.
  let eol = lineEnding(first);
  for (const [index, rows] of bySource) {
    const src = sources[index]!;
    for (const row of [...rows.values()].sort((a, b) => a.byteStart - b.byteStart)) {
      if (!endsWithLf) parts.push(eol);
      const chunk = src.bytes.subarray(row.byteStart, row.byteEnd);
      parts.push(chunk);
      endsWithLf = chunk[chunk.length - 1] === LF;
      eol = lineEnding(src);
    }
  }

  const bytes = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    bytes.set(p, offset);
    offset += p.length;
  }
  return { ok: true, salesPoint, fileName: attachmentFileName(salesPoint, from, to), bytes };
}
