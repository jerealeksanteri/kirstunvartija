import { describe, expect, it } from 'vitest';
import { cleanStatement, cleanedFileName } from './clean';
import { readCsv } from './csv';
import { opCsv } from './fixtures';

const rows = [0, 1, 2, 3, 4].map((i) => ({ date: `2026-01-0${i + 1}`, amount: `${i + 1},00`, payer: `Ääkkönen ${i}` }));
const slice = (b: Uint8Array, ...ranges: { byteStart: number; byteEnd: number }[]) =>
  Uint8Array.from(ranges.flatMap((r) => [...b.subarray(r.byteStart, r.byteEnd)]));

describe('cleanStatement', () => {
  it('removes only the given records and keeps every other byte', () => {
    const bytes = opCsv(rows, { encoding: 'windows-1252', eol: '\r\n' });
    const t = readCsv(bytes);
    const r = t.records;
    expect(cleanStatement(bytes, t, [1, 3])).toEqual(slice(bytes, t.headerRecord, r[0]!, r[2]!, r[4]!));
  });

  it('keeps a missing final newline', () => {
    const bytes = opCsv(rows, { eol: '\r\n', trailingEol: false });
    const out = cleanStatement(bytes, readCsv(bytes), [4]);
    expect(out).toEqual(opCsv(rows.slice(0, 4), { eol: '\r\n', trailingEol: false }));
  });

  it('returns identical bytes when nothing is removed', () => {
    const bytes = opCsv(rows);
    expect(cleanStatement(bytes, readCsv(bytes), [])).toEqual(bytes);
  });

  it('keeps a BOM and blank lines, cutting out only the removed record', () => {
    const lines = new TextDecoder().decode(opCsv(rows)).split('\n');
    const text = [...lines.slice(0, 3), '', ...lines.slice(3)].join('\n');
    const bytes = Uint8Array.from([0xef, 0xbb, 0xbf, ...new TextEncoder().encode(text)]);
    const t = readCsv(bytes);
    const rec = t.records[2]!;
    const out = cleanStatement(bytes, t, [2]);
    expect(out).toEqual(Uint8Array.from([...bytes.subarray(0, rec.byteStart), ...bytes.subarray(rec.byteEnd)]));
    expect([...out.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(out)).toContain('\n\n');
  });
});

describe('cleanedFileName', () => {
  it('inserts the suffix before the extension', () => {
    expect(cleanedFileName('tiliote.csv')).toBe('tiliote-ilman-mobilepay.csv');
    expect(cleanedFileName('x')).toBe('x-ilman-mobilepay.csv');
  });
});
