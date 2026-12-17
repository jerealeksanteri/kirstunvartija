import { describe, expect, it } from 'vitest';
import { readCsv } from './csv';
import { mpCsv, ledger, type MpRow } from './fixtures';
import { parseReport, type ReportRow } from './report';
import { DEFAULT_BOOKKEEPING } from './settings';

const S = DEFAULT_BOOKKEEPING;
const parse = (rows: MpRow[], opts?: Parameters<typeof mpCsv>[1]) =>
  parseReport('raportti.csv', readCsv(mpCsv(rows, opts)), S);
const rowsOf = (r: ReturnType<typeof parse>): readonly ReportRow[] => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const base = (): MpRow[] =>
  ledger('12345', [{ date: '2026-01-08', sales: [{ cents: 1700, message: 'Kahvi' }], refunds: [200] }]);

describe('parseReport', () => {
  it("records each row's source and byte range", () => {
    const bytes = mpCsv(base(), { bom: true, quoteAll: true });
    const r = parseReport('r.csv', readCsv(bytes), S, 3);
    if (!r.ok) throw new Error(r.error);
    const lines = new TextDecoder().decode(bytes).split('\n').slice(1, -1).map((l) => l + '\n');
    expect(r.value).toHaveLength(lines.length);
    r.value.forEach((row, i) => {
      expect(row.source).toBe(3);
      expect(new TextDecoder().decode(bytes.slice(row.byteStart, row.byteEnd))).toBe(lines[i]);
    });
  });

  it('requires Viesti and explains how to download it', () => {
    const r = parse(base(), { omit: ['Viesti'] });
    expect(r).toEqual({
      ok: false,
      error:
        'Raportista puuttuu Viesti-sarake, joten maksuja ei voi jakaa vakioviitteille. Lataa raportti uudelleen MobilePayn portaalista ja valitse latauksessa Henkilökohtaiset tiedot.',
    });
  });

  it('reports other missing columns first', () => {
    const r = parse(base(), { omit: ['Viesti', 'Saldo'] });
    expect(r).toEqual({ ok: false, error: 'Raportista puuttuu sarake: Saldo.' });
  });

  it('maps types from settings', () => {
    const days = [
      {
        date: '2026-01-08',
        sales: [{ cents: 1700 }],
        refunds: [100],
        extra: [
          { type: 'Laskutettu saldon korotus', cents: 500 },
          { type: 'Hyvityslasku', cents: -100 },
          { type: 'Korjaus', cents: 50 },
          { type: 'Jotain uutta', cents: 0 },
        ],
      },
    ];
    const rows = rowsOf(parse(ledger('12345', days)));
    expect(rows.map((r) => r.type)).toEqual([
      'sale', 'refund', 'topUp', 'creditNote', 'correction', 'unknown', 'fees', 'payout',
    ]);
    expect(rows.find((r) => r.type === 'unknown')!.rawType).toBe('Jotain uutta');
    expect(rows[0]!.rawType).toBe('Toteutunut');
  });

  it('matches types case-insensitively and trimmed', () => {
    const rows = rowsOf(parse([{ ...base()[0]!, type: '  toteutunut ' }]));
    expect(rows[0]!.type).toBe('sale');
  });

  it('reads amounts with a decimal point and quoted fields', () => {
    const src = ledger('12345', [{ date: '2026-01-08', sales: [{ cents: 1750, message: 'Kahvi, pulla' }] }]);
    const rows = rowsOf(parse(src, { quoteAll: true }));
    expect(rows[0]!.amountCents).toBe(1750);
    expect(rows[0]!.balanceCents).toBe(1750);
    expect(rows[0]!.message).toBe('Kahvi, pulla');
    expect(rows[0]!.bookingDate).toBe('2026-01-08');
    expect(rows[0]!.line).toBe(2);
    expect(rows[0]!.fileName).toBe('raportti.csv');
  });

  it('reads payout reference and planned date', () => {
    const rows = rowsOf(parse(base()));
    const payout = rows.find((r) => r.type === 'payout')!;
    expect(payout.payoutReference).toMatch(/^02\d{8}001080126\d$/);
    expect(payout.plannedPayoutDate).toBe('2026-01-09');
    expect(rows[0]!.payoutReference).toBe('');
  });

  it('reads several sales points from one file', () => {
    const a = ledger('12345', [{ date: '2026-01-08', sales: [{ cents: 100 }] }], { name: 'A' });
    const b = ledger('00023456', [{ date: '2026-01-08', sales: [{ cents: 200 }] }], { name: 'B' });
    const rows = rowsOf(parse([...a, ...b]));
    expect(new Set(rows.map((r) => r.salesPoint))).toEqual(new Set(['12345', '23456']));
    expect(rows.find((r) => r.salesPoint === '23456')!.salesPointName).toBe('B');
  });

  it('fails with the line number on an empty Saldo', () => {
    const rows = ledger('12345', [{ date: '2026-01-08', sales: [{ cents: 100 }, { cents: 200 }, { cents: 300 }] }]);
    rows[2] = { ...rows[2]!, balance: '' };
    const r = parse(rows);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain('rivi 4');
      expect(r.error).toContain('Saldo');
    }
  });

  it('fails on an unreadable Summa', () => {
    const rows = base();
    rows[0] = { ...rows[0]!, amount: 'abc' };
    const r = parse(rows);
    expect(r).toEqual({ ok: false, error: 'Raportin sarakkeen "Summa" arvoa "abc" ei voi lukea summaksi (rivi 2).' });
  });

  it('fails with the line number on an unreadable Kirjauspäivä', () => {
    const rows = base();
    rows[1] = { ...rows[1]!, bookingDate: '31.02.2026' };
    const r = parse(rows);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain('rivi 3');
      expect(r.error).toContain('Kirjauspäivä');
      expect(r.error).toContain('päivämääräksi');
    }
  });

  it('does not expose customer name or phone', () => {
    const rows = rowsOf(parse(base()));
    for (const row of rows) {
      const keys = Object.keys(row);
      expect(keys).not.toContain('name');
      expect(keys.some((k) => /phone/i.test(k))).toBe(false);
      expect(Object.values(row)).not.toContain('Testi Asiakas');
      expect(JSON.stringify(row)).not.toContain('Testi Asiakas');
      expect(JSON.stringify(row)).not.toContain('+358');
      expect(row.key).not.toContain('Testi Asiakas');
    }
    // The key still holds the other fields, so de-duplication tells rows apart.
    expect(rows[0]!.key).toContain('Kahvi');
  });

  it('builds the key from all fields when name and phone columns are absent', () => {
    const rows = rowsOf(parse(base(), { omit: ['Asiakkaan nimi', 'Asiakkaan puhelinnumero'] }));
    expect(rows[0]!.key).toContain('Kahvi');
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length);
  });
});
