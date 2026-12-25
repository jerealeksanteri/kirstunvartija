import { describe, expect, it } from 'vitest';
import { matchColumns, readCsv } from './csv';

const enc = (s: string) => new TextEncoder().encode(s);

describe('readCsv', () => {
  it('reads a UTF-8 file with BOM and comma delimiter', () => {
    const t = readCsv(enc('﻿Myyntipaikka,Summa\n12345,1.00\n'));
    expect(t.bom).toBe(true);
    expect(t.delimiter).toBe(',');
    expect(t.encoding).toBe('utf-8');
    expect(t.header[0]).toBe('Myyntipaikka');
    expect(t.records).toHaveLength(1);
  });

  it('decodes Windows-1252', () => {
    const bytes = new Uint8Array([
      0x4b, 0x69, 0x72, 0x6a, 0x61, 0x75, 0x73, 0x70, 0xe4, 0x69, 0x76, 0xe4, 0x3b, 0x58, 0x0a, 0x31, 0x3b, 0x32,
    ]);
    const t = readCsv(bytes);
    expect(t.header[0]).toBe('Kirjauspäivä');
    expect(t.encoding).toBe('windows-1252');
    expect(t.delimiter).toBe(';');
    expect(t.bom).toBe(false);
  });

  it('handles quoted commas, doubled quotes and newlines inside quotes', () => {
    const t = readCsv(enc('h1,h2,h3,h4\na,"b,c","say ""hi""","x\ny"\nz,1,2,3\n'));
    expect(t.records[0]!.fields).toEqual(['a', 'b,c', 'say "hi"', 'x\ny']);
    expect(t.records[0]!.line).toBe(2);
    expect(t.records[1]!.line).toBe(4);
  });

  it('records byte ranges that slice back to the original record', () => {
    const bytes = enc('﻿ä;b\r\nä;ö\r\n\r\nc;d\r\n');
    const t = readCsv(bytes);
    const slice = (r: { byteStart: number; byteEnd: number }) =>
      new TextDecoder().decode(bytes.slice(r.byteStart, r.byteEnd));
    expect(t.headerRecord.byteStart).toBe(3);
    expect(slice(t.headerRecord)).toBe('ä;b\r\n');
    expect(t.records).toHaveLength(2);
    expect(slice(t.records[0]!)).toBe('ä;ö\r\n');
    expect(slice(t.records[1]!)).toBe('c;d\r\n');
    expect(t.records[1]!.line).toBe(4);
  });

  it('handles a last record without a line terminator', () => {
    const bytes = enc('a;b\n1;2');
    const r = readCsv(bytes).records[0]!;
    expect(r.fields).toEqual(['1', '2']);
    expect(r.byteEnd).toBe(bytes.length);
    expect(new TextDecoder().decode(bytes.slice(r.byteStart, r.byteEnd))).toBe('1;2');
  });
});

describe('matchColumns', () => {
  it('matches columns ignoring case, spaces and BOM', () => {
    const m = matchColumns(['﻿ Kirjauspäivä ', 'SUMMA'], { date: 'kirjauspäivä', amount: 'Summa' });
    expect(m).toEqual({ ok: true, index: { date: 0, amount: 1 } });
  });

  it('lists missing columns', () => {
    const m = matchColumns(['Summa'], { amount: 'Summa', balance: 'Saldo' });
    expect(m).toEqual({ ok: false, missing: ['Saldo'] });
  });

  it('takes the first of several accepted names that the header has', () => {
    const wanted = { number: ['Uusi', 'Vanha'] };
    expect(matchColumns(['vanha', 'Summa'], wanted)).toEqual({ ok: true, index: { number: 0 } });
    expect(matchColumns(['Vanha', 'Uusi'], wanted)).toEqual({ ok: true, index: { number: 1 } });
    expect(matchColumns(['Summa'], wanted)).toEqual({ ok: false, missing: ['Uusi'] });
  });
});
