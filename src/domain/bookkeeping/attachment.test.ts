import { describe, expect, it } from 'vitest';
import { attachmentFileName, buildAttachment, type ReportSource } from './attachment';
import { readCsv } from './csv';
import { ledger, mpCsv, type LedgerDay } from './fixtures';
import { parseReport, type ReportRow } from './report';
import { buildLedgers, type Period } from './settlements';
import { DEFAULT_BOOKKEEPING } from './settings';

const day = (date: string, sales: { cents: number; message?: string }[], refunds?: number[], extra?: LedgerDay['extra']): LedgerDay => ({
  date,
  sales,
  ...(refunds ? { refunds } : {}),
  ...(extra ? { extra } : {}),
});

const days = (n: number, from = 1): LedgerDay[] =>
  Array.from({ length: n }, (_, i) => day(`2026-03-0${from + i}`, [{ cents: 1000 + (from + i) * 10 }, { cents: 500 }]));

function load(files: Uint8Array[]) {
  const sources: ReportSource[] = files.map((bytes, i) => ({ name: `r${i}.csv`, bytes, table: readCsv(bytes) }));
  const reports: (readonly ReportRow[])[] = sources.map((s, i) => {
    const r = parseReport(s.name, s.table, DEFAULT_BOOKKEEPING, i);
    if (!r.ok) throw new Error(r.error);
    return r.value;
  });
  const { ledgers } = buildLedgers(reports);
  const periodsOf = (sp: string): readonly Period[] => {
    const l = ledgers.find((x) => x.salesPoint === sp);
    if (!l?.ok) throw new Error('no ledger');
    return l.periods;
  };
  return { sources, periodsOf };
}

const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

const text = (b: Uint8Array) => new TextDecoder().decode(b);

function built(a: ReturnType<typeof buildAttachment>): Uint8Array {
  if (!a.ok) throw new Error(a.error);
  return a.bytes;
}

describe('buildAttachment', () => {
  it('copies the header and the settlement rows byte for byte', () => {
    const rows = ledger('12345', [
      day('2026-03-01', [{ cents: 1000, message: 'Kahvi ä €' }, { cents: 500, message: 'Tee, kahvi\n"lisää"' }], [200], [{ type: 'Korjaus', cents: 50 }]),
      day('2026-03-02', [{ cents: 700 }]),
      day('2026-03-03', [{ cents: 900 }]),
    ]);
    const file = mpCsv(rows, { bom: true, quoteAll: true });
    const { sources, periodsOf } = load([file]);
    const periods = periodsOf('12345').slice(0, 2);
    const t = sources[0]!.table;
    const a = buildAttachment('12345', periods, sources, '2026-03-01', '2026-03-02');
    const firstRow = periods[0]!.rows[0]!;
    const lastRow = periods[1]!.rows.at(-1)!;
    const expected = concat(file.subarray(0, t.headerRecord.byteEnd), file.subarray(firstRow.byteStart, lastRow.byteEnd));
    expect(Array.from(built(a))).toEqual(Array.from(expected));
    expect(text(built(a))).toContain('Kahvi ä €');
    expect(text(built(a))).toContain('Tee, kahvi\n""lisää""');
    expect(Array.from(built(a).subarray(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(readCsv(built(a)).records).toHaveLength(periods.flatMap((p) => p.rows).length);
  });

  it('keeps the file order of a newest-first report', () => {
    const file = mpCsv(ledger('12345', days(3)), { newestFirst: true });
    const { sources, periodsOf } = load([file]);
    const a = buildAttachment('12345', periodsOf('12345'), sources, '2026-03-01', '2026-03-03');
    expect(Array.from(built(a))).toEqual(Array.from(file));
  });

  it('takes only this sales point from a combined report', () => {
    const file = mpCsv([...ledger('12345', days(2)), ...ledger('23456', days(2))]);
    const { sources, periodsOf } = load([file]);
    const periods = periodsOf('12345');
    const out = built(buildAttachment('12345', periods, sources, '2026-03-01', '2026-03-02'));
    expect(text(out)).toContain('12345');
    expect(text(out)).not.toContain('23456');
    expect(readCsv(out).records).toHaveLength(periods.flatMap((p) => p.rows).length);
  });

  it('includes each row once from overlapping reports', () => {
    const rows = ledger('12345', days(4));
    const split = rows.findIndex((r) => r.bookingDate === '2026-03-03');
    const a = mpCsv(rows.slice(0, split + 1));
    const b = mpCsv(rows.slice(split - 2));
    const { sources, periodsOf } = load([a, b]);
    const periods = periodsOf('12345');
    const all = periods.flatMap((p) => p.rows);
    expect(all).toHaveLength(rows.length);
    const out = built(buildAttachment('12345', periods, sources, '2026-03-01', '2026-03-04'));
    const t = readCsv(out);
    expect(t.records).toHaveLength(all.length);
    // Every kept row is copied from the source the ledger kept it from.
    const expected = all
      .slice()
      .sort((x, y) => x.source - y.source || x.byteStart - y.byteStart)
      .map((r) => text(sources[r.source]!.bytes.subarray(r.byteStart, r.byteEnd)));
    expect(text(out)).toBe(text(sources[0]!.bytes.subarray(0, sources[0]!.table.headerRecord.byteEnd)) + expected.join(''));
  });

  it('separates rows when a file ends without a line break', () => {
    const rows = ledger('12345', days(6));
    const split = rows.findIndex((r) => r.bookingDate === '2026-03-04');
    const a = mpCsv(rows.slice(0, split));
    const noEol = a.subarray(0, a.length - 1);
    const b = mpCsv(rows.slice(split));
    const { sources, periodsOf } = load([noEol, b]);
    const out = built(buildAttachment('12345', periodsOf('12345'), sources, '2026-03-01', '2026-03-06'));
    const t = readCsv(out);
    expect(t.records).toHaveLength(rows.length);
    expect(t.records[split - 1]!.fields[5]).toBe('2026-03-03');
    expect(t.records[split]!.fields[5]).toBe('2026-03-04');
  });

  const crlf = (b: Uint8Array) => new TextEncoder().encode(text(b).replace(/\n/g, '\r\n'));
  const dropEol = (b: Uint8Array, n: number) => b.subarray(0, b.length - n);

  it('inserts exactly one line ending at an LF seam', () => {
    const rows = ledger('12345', days(6));
    const split = rows.findIndex((r) => r.bookingDate === '2026-03-04');
    const a = mpCsv(rows.slice(0, split));
    const b = mpCsv(rows.slice(split));
    const { sources, periodsOf } = load([dropEol(a, 1), b]);
    const out = built(buildAttachment('12345', periodsOf('12345'), sources, '2026-03-01', '2026-03-06'));
    const bodyB = b.subarray(sources[1]!.table.headerRecord.byteEnd);
    expect(text(out)).toBe(text(a) + text(bodyB));
  });

  it('inserts exactly one CRLF at a CRLF seam', () => {
    const rows = ledger('12345', days(6));
    const split = rows.findIndex((r) => r.bookingDate === '2026-03-04');
    const a = crlf(mpCsv(rows.slice(0, split)));
    const b = crlf(mpCsv(rows.slice(split)));
    const { sources, periodsOf } = load([dropEol(a, 2), b]);
    const out = built(buildAttachment('12345', periodsOf('12345'), sources, '2026-03-01', '2026-03-06'));
    const bodyB = b.subarray(sources[1]!.table.headerRecord.byteEnd);
    expect(text(out)).toBe(text(a) + text(bodyB));
    expect(text(out).includes('\r\n\r\n')).toBe(false);
    expect(text(out).replace(/\r\n/g, '')).not.toContain('\n');
  });

  it("uses the line ending of the file the unterminated row comes from", () => {
    const rows = ledger('12345', days(6));
    const split = rows.findIndex((r) => r.bookingDate === '2026-03-04');
    const a = mpCsv(rows.slice(0, split));
    const b = crlf(mpCsv(rows.slice(split)));
    const { sources, periodsOf } = load([dropEol(a, 1), b]);
    const out = built(buildAttachment('12345', periodsOf('12345'), sources, '2026-03-01', '2026-03-06'));
    expect(text(out)).toBe(text(a) + text(b.subarray(sources[1]!.table.headerRecord.byteEnd)));
  });

  it('throws on empty periods or an unknown source', () => {
    const { sources, periodsOf } = load([mpCsv(ledger('12345', days(1)))]);
    expect(() => buildAttachment('12345', [], sources, 'a', 'b')).toThrow(Error);
    expect(() => buildAttachment('12345', periodsOf('12345'), [], 'a', 'b')).toThrow(Error);
  });

  it('refuses to mix reports with different headers', () => {
    const rows = ledger('12345', days(6));
    const split = rows.findIndex((r) => r.bookingDate === '2026-03-04');
    const { sources, periodsOf } = load([mpCsv(rows.slice(0, split)), mpCsv(rows.slice(split), { quoteAll: true })]);
    const periods = periodsOf('12345');
    expect(new Set(periods.flatMap((p) => p.rows).map((r) => r.source))).toEqual(new Set([0, 1]));
    const a = buildAttachment('12345', periods, sources, '2026-03-01', '2026-03-06');
    expect(a).toEqual({ ok: false, salesPoint: '12345', error: 'Raportit ovat eri muodossa. Lataa myyntipaikan raportti yhtenä tiedostona, niin liite voidaan muodostaa.' });
  });

  it('names the file by sales point and statement dates', () => {
    expect(attachmentFileName('12345', '2026-01-05', '2026-01-30')).toBe('MobilePay_12345_2026-01-05_2026-01-30.csv');
    const { sources, periodsOf } = load([mpCsv(ledger('12345', days(1)))]);
    const a = buildAttachment('12345', periodsOf('12345'), sources, '2026-01-05', '2026-01-30');
    expect(a.ok && a.fileName).toBe('MobilePay_12345_2026-01-05_2026-01-30.csv');
  });

  it('keeps customer name and phone in the copied rows', () => {
    const { sources, periodsOf } = load([mpCsv(ledger('12345', days(1)))]);
    const out = text(built(buildAttachment('12345', periodsOf('12345'), sources, '2026-03-01', '2026-03-01')));
    expect(out).toContain('Testi Asiakas');
  });
});
