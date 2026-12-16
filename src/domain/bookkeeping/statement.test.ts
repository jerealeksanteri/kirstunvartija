import { describe, expect, it } from 'vitest';
import { readCsv } from './csv';
import { opCsv, type OpRow } from './fixtures';
import { DEFAULT_BOOKKEEPING } from './settings';
import { parseStatement } from './statement';

const MP: OpRow = {
  date: '01.10.2026',
  amount: '+133,60',
  ref: '2000 12345 00130 09262',
  payer: 'VIPPS MOBILEPAY AS,',
  explanation: 'VIITESIIRTO',
};

function parse(rows: OpRow[]) {
  const result = parseStatement('tiliote.csv', readCsv(opCsv(rows)), DEFAULT_BOOKKEEPING);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

describe('parseStatement', () => {
  it('recognises a MobilePay settlement', () => {
    const [row] = parse([MP]).rows;
    expect(row).toMatchObject({
      kind: 'mobilepay',
      salesPoint: '12345',
      settlementDate: '2026-09-30',
      amountCents: 13360,
      bookingDate: '2026-10-01',
      record: 0,
      line: 2,
    });
  });

  it('accepts the shorter payer name VIPPS AS', () => {
    expect(parse([{ ...MP, payer: 'VIPPS AS' }]).rows[0]!.kind).toBe('mobilepay');
  });

  it('flags a matching reference with an unknown payer as suspect', () => {
    const [row] = parse([{ ...MP, payer: 'NEW NAME OY' }]).rows;
    expect(row!.kind).toBe('suspect');
    expect(row!.salesPoint).toBe('12345');
  });

  it('flags a matching reference with a different explanation as suspect', () => {
    expect(parse([{ ...MP, explanation: 'TILISIIRTO' }]).rows[0]!.kind).toBe('suspect');
  });

  it('leaves ordinary rows alone', () => {
    const [row] = parse([{ date: '02.10.2026', amount: '-10,00', ref: '1834', payer: 'KAUPPA OY' }]).rows;
    expect(row).toMatchObject({ kind: 'other', salesPoint: null, settlementDate: '2026-10-02' });
  });

  it('keeps an outgoing payment to Vipps MobilePay', () => {
    const [row] = parse([
      { date: '20.12.2026', amount: '-83,51', ref: 'RF18 5390 0754 7034', payer: 'VIPPS MOBILEPAY AS', explanation: 'TILISIIRTO' },
    ]).rows;
    expect(row!.kind).toBe('other');
    expect(row!.salesPoint).toBeNull();
  });

  it('reports the date range', () => {
    const s = parse([MP, { ...MP, date: '15.09.2026' }, { ...MP, date: '20.10.2026' }]);
    expect([s.from, s.to]).toEqual(['2026-09-15', '2026-10-20']);
  });

  it('accepts a statement without data rows', () => {
    expect(parse([])).toMatchObject({ rows: [], from: '', to: '' });
  });

  it('fails with the line number on a bad amount', () => {
    const r = parseStatement('t.csv', readCsv(opCsv([MP, { ...MP, amount: 'abc' }])), DEFAULT_BOOKKEEPING);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain('rivi 3');
      expect(r.error).toContain('Määrä EUROA');
    }
  });

  it('fails on a bad booking date', () => {
    const r = parseStatement('t.csv', readCsv(opCsv([{ ...MP, date: 'x' }])), DEFAULT_BOOKKEEPING);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('rivi 2');
  });

  it('fails listing missing columns', () => {
    const table = readCsv(new TextEncoder().encode('Foo;Bar\n1;2\n'));
    const r = parseStatement('t.csv', table, DEFAULT_BOOKKEEPING);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('Määrä EUROA');
  });
});
