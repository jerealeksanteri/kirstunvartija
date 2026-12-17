import { describe, expect, it } from 'vitest';
import { readCsv } from './csv';
import { ledger, mobilePayRef, mpCsv, opCsv } from './fixtures';

describe('fixtures', () => {
  it('builds a consistent MobilePay ledger', () => {
    const t = readCsv(mpCsv(ledger('12345', [{ date: '2026-01-08', sales: [{ cents: 1700 }, { cents: 1700 }] }])));
    expect(t.records).toHaveLength(4);
    const last = t.records[3]!.fields;
    expect(last[t.header.indexOf('Saldo')]).toBe('0.00');
    expect(last[t.header.indexOf('Tyyppi')]).toBe('Maksu suunniteltu');
  });

  it('computes the default MobilePay reference', () => {
    expect(mobilePayRef('12345', '2026-01-08')).toEqual({
      bank: '2000 12345 00108 01269',
      report: '02000123450010801269',
    });
  });

  it('carries a non-positive saldo into the next day before paying out', () => {
    const rows = ledger('12345', [
      { date: '2026-01-08', sales: [{ cents: 20 }] },
      { date: '2026-01-09', sales: [{ cents: 1700 }] },
    ]);
    const payouts = rows.filter((r) => r.type === 'Maksu suunniteltu');
    expect(payouts).toHaveLength(1);
    expect(payouts[0]!.bookingDate).toBe('2026-01-09');
  });

  it('writes OP statements in Windows-1252 with CRLF', () => {
    const bytes = opCsv([{ date: '01.10.2026', amount: '+0,9', payer: 'Äiti' }], {
      encoding: 'windows-1252',
      eol: '\r\n',
    });
    const t = readCsv(bytes);
    expect(t.encoding).toBe('windows-1252');
    expect(t.header).toHaveLength(10);
    expect(t.records[0]!.fields[5]).toBe('Äiti');
  });

  it('drops omitted columns and reverses on newestFirst', () => {
    const rows = ledger('12345', [
      { date: '2026-01-08', sales: [{ cents: 1700 }] },
      { date: '2026-01-09', sales: [{ cents: 1700 }] },
    ]);
    const t = readCsv(mpCsv(rows, { omit: ['Viesti'], newestFirst: true, quoteAll: true }));
    expect(t.header).toHaveLength(20);
    expect(t.header).not.toContain('Viesti');
    expect(t.records[0]!.fields[t.header.indexOf('Kirjauspäivä')]).toBe('2026-01-09');
  });
});
