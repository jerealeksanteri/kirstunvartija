/** Byte-accurate CSV reader (RFC 4180 quoting) for the OP statement and the MobilePay report. */

export interface CsvRecord {
  /** 1-based physical line where the record starts. */
  readonly line: number;
  readonly fields: readonly string[];
  /** Offsets into the original bytes; `byteEnd` is exclusive and includes the line terminator. */
  readonly byteStart: number;
  readonly byteEnd: number;
}

export interface CsvTable {
  readonly encoding: 'utf-8' | 'windows-1252';
  readonly bom: boolean;
  readonly delimiter: ';' | ',';
  /** Trimmed, BOM removed. */
  readonly header: readonly string[];
  readonly headerRecord: CsvRecord;
  /** Data rows; blank lines skipped. */
  readonly records: readonly CsvRecord[];
}

function decode(bytes: Uint8Array): { text: string; encoding: CsvTable['encoding'] } {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes), encoding: 'utf-8' };
  } catch {
    return { text: new TextDecoder('windows-1252').decode(bytes), encoding: 'windows-1252' };
  }
}

/** The one of ';' and ',' that occurs more often outside quotes in the first record. */
function detectDelimiter(text: string): ';' | ',' {
  let quoted = false;
  let semicolons = 0;
  let commas = 0;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && ch === '\n') break;
    else if (!quoted && ch === ';') semicolons++;
    else if (!quoted && ch === ',') commas++;
  }
  return semicolons > commas ? ';' : ',';
}

export function readCsv(bytes: Uint8Array): CsvTable {
  const bom = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  const { text, encoding } = decode(bom ? bytes.subarray(3) : bytes);
  const delimiter = detectDelimiter(text);
  const encoder = new TextEncoder();
  const byteLength = (s: string) => (encoding === 'utf-8' ? encoder.encode(s).length : s.length);

  const rows: CsvRecord[] = [];
  let pos = 0;
  let bytePos = bom ? 3 : 0;
  let line = 1;
  while (pos < text.length) {
    const start = pos;
    const startLine = line;
    const fields: string[] = [];
    let field = '';
    let quoted = false;
    let wasQuoted = false;
    for (; pos < text.length; pos++) {
      const ch = text[pos]!;
      if (quoted) {
        if (ch === '"') {
          if (text[pos + 1] === '"') {
            field += '"';
            pos++;
          } else quoted = false;
        } else {
          if (ch === '\n') line++;
          field += ch;
        }
      } else if (ch === '"' && field === '') {
        quoted = true;
        wasQuoted = true;
      } else if (ch === delimiter) {
        fields.push(field);
        field = '';
      } else if (ch === '\n' || (ch === '\r' && text[pos + 1] === '\n')) {
        break;
      } else field += ch;
    }
    const blank = fields.length === 0 && field === '' && !wasQuoted;
    fields.push(field);
    if (pos < text.length) {
      pos += text[pos] === '\r' ? 2 : 1;
      line++;
    }
    const byteEnd = bytePos + byteLength(text.slice(start, pos));
    if (!blank) rows.push({ line: startLine, fields, byteStart: bytePos, byteEnd });
    bytePos = byteEnd;
  }

  const headerRecord = rows[0] ?? { line: 1, fields: [], byteStart: bytePos, byteEnd: bytePos };
  return {
    encoding,
    bom,
    delimiter,
    header: headerRecord.fields.map((f) => f.trim()),
    headerRecord,
    records: rows.slice(1),
  };
}

export type ColumnMatch<K extends string> =
  | { readonly ok: true; readonly index: Readonly<Record<K, number>> }
  | { readonly ok: false; readonly missing: readonly string[] };

const normalise = (s: string) => s.replace(/^﻿/, '').trim().toLowerCase();

/**
 * Finds each wanted column by header name (trimmed, case-insensitive, BOM ignored). Of several accepted names the
 * first that the header has is used; a missing column is listed by its first name.
 */
export function matchColumns<K extends string>(
  header: readonly string[],
  wanted: Readonly<Record<K, string | readonly string[]>>,
): ColumnMatch<K> {
  const names = header.map(normalise);
  const index = {} as Record<K, number>;
  const missing: string[] = [];
  for (const key of Object.keys(wanted) as K[]) {
    const accepted: readonly string[] = [wanted[key]].flat();
    const found = accepted.map((name) => names.indexOf(normalise(name))).find((i) => i >= 0);
    if (found === undefined) missing.push(accepted[0]!);
    else index[key] = found;
  }
  return missing.length > 0 ? { ok: false, missing } : { ok: true, index };
}
