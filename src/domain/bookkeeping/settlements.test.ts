import { describe, expect, it } from 'vitest';
import { readCsv } from './csv';
import { ledger, mobilePayRef, mpCsv, type LedgerDay, type MpRow } from './fixtures';
import { parseReport, type ReportRow } from './report';
import { buildLedgers, type Ledger, type Period } from './settlements';
import { DEFAULT_BOOKKEEPING } from './settings';

const S = DEFAULT_BOOKKEEPING;

const rowsOf = (bytes: Uint8Array, fileName = 'raportti.csv'): readonly ReportRow[] => {
  const r = parseReport(fileName, readCsv(bytes), S);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

const periodsOf = (l: Ledger | undefined): readonly Period[] => {
  if (!l?.ok) throw new Error(l ? l.error : 'no ledger');
  return l.periods;
};

const single = (...reports: (readonly ReportRow[])[]): readonly Period[] => {
  const { ledgers } = buildLedgers(reports);
  expect(ledgers).toHaveLength(1);
  return periodsOf(ledgers[0]);
};

/** Drops the given row fields so results from differently laid-out files can be compared. */
const without = (ledgers: readonly Ledger[], fields: readonly (keyof ReportRow)[]) =>
  ledgers.map((l) =>
    l.ok
      ? {
          ...l,
          periods: l.periods.map((p) => ({
            ...p,
            rows: p.rows.map((r) =>
              Object.fromEntries(Object.entries(r).filter(([k]) => !fields.includes(k as keyof ReportRow))),
            ),
          })),
        }
      : l,
  );

const day = (date: string, sales: number[], refunds?: number[], extra?: LedgerDay['extra']): LedgerDay => ({
  date,
  sales: sales.map((cents) => ({ cents })),
  ...(refunds ? { refunds } : {}),
  ...(extra ? { extra } : {}),
});

const days = (n: number, from = '2026-03-01'): LedgerDay[] =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(`${from}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    return day(d.toISOString().slice(0, 10), [1000 + i * 10, 500]);
  });

describe('buildLedgers', () => {
  it('makes one settlement per payout with daily payouts', () => {
    const periods = single(rowsOf(mpCsv(ledger('12345', days(3)))));
    expect(periods).toHaveLength(3);
    periods.forEach((p, i) => {
      const sale = 1000 + i * 10 + 500;
      const date = `2026-03-0${i + 1}`;
      expect(p.end).toBe('payout');
      expect(p.sums.sale).toBe(sale);
      expect(p.sums.fees).toBe(-60);
      expect(p.payoutCents).toBe(sale - 60);
      expect(p.payoutReference).toBe(mobilePayRef('12345', date).report);
      expect(p.firstDate).toBe(date);
      expect(p.lastDate).toBe(date);
      expect(p.openingBalanceCents).toBe(0);
      expect(p.issues).toEqual([]);
      expect(p.rows.at(-1)!.type).toBe('payout');
    });
  });

  it('makes one settlement per week with weekly payouts', () => {
    const periods = single(rowsOf(mpCsv(ledger('12345', days(7), { payoutEvery: 7 }))));
    expect(periods).toHaveLength(1);
    const p = periods[0]!;
    expect(p.end).toBe('payout');
    expect(p.firstDate).toBe('2026-03-01');
    expect(p.lastDate).toBe('2026-03-07');
    expect(p.rows.filter((r) => r.type === 'fees')).toHaveLength(7);
    expect(p.sums.fees).toBe(-7 * 60);
    expect(p.payoutCents).toBe(p.sums.sale + p.sums.fees);
    expect(p.issues).toEqual([]);
  });

  it('handles monthly payouts the same way', () => {
    const periods = single(rowsOf(mpCsv(ledger('12345', days(30), { payoutEvery: 30 }))));
    expect(periods).toHaveLength(1);
    expect(periods[0]!.firstDate).toBe('2026-03-01');
    expect(periods[0]!.lastDate).toBe('2026-03-30');
    expect(periods[0]!.end).toBe('payout');
    expect(periods[0]!.issues).toEqual([]);
  });

  it('reads newest-first files', () => {
    const src = ledger('12345', days(5), { payoutEvery: 2 });
    const oldest = buildLedgers([rowsOf(mpCsv(src))]);
    const newest = buildLedgers([rowsOf(mpCsv(src, { newestFirst: true }))]);
    expect(periodsOf(newest.ledgers[0])).toHaveLength(3);
    expect(without(newest.ledgers, ['line', 'byteStart', 'byteEnd'])).toEqual(without(oldest.ledgers, ['line', 'byteStart', 'byteEnd']));
  });

  /** Fee-free single sales each followed by a payout: the saldo chain holds read either way. */
  const alternating = (dates: readonly [string, string]): MpRow[] => {
    const row = (date: string, type: string, amount: string, balance: string, payoutRef = ''): MpRow => ({
      salesPointName: 'Testi myyntipaikka',
      shortNumber: '12345',
      bookingDate: date,
      type,
      amount,
      balance,
      payoutRef,
    });
    return [
      row(dates[0], 'Toteutunut', '10.00', '10.00'),
      row(dates[0], 'Maksu suunniteltu', '-10.00', '0.00', mobilePayRef('12345', dates[0]).report),
      row(dates[1], 'Toteutunut', '10.00', '10.00'),
      row(dates[1], 'Maksu suunniteltu', '-10.00', '0.00', mobilePayRef('12345', dates[1]).report),
    ];
  };

  it('orders a slice that chains both ways by booking date', () => {
    const src = alternating(['2026-12-31', '2027-01-01']);
    const oldest = buildLedgers([rowsOf(mpCsv(src))]);
    const newest = buildLedgers([rowsOf(mpCsv(src, { newestFirst: true }))]);
    const periods = periodsOf(newest.ledgers[0]);
    expect(periods).toHaveLength(2);
    expect(periods[0]!.payoutReference).toBe(mobilePayRef('12345', '2026-12-31').report);
    expect(periods[0]!.rows.map((r) => [r.type, r.bookingDate])).toEqual([
      ['sale', '2026-12-31'],
      ['payout', '2026-12-31'],
    ]);
    expect(without(newest.ledgers, ['line', 'byteStart', 'byteEnd'])).toEqual(without(oldest.ledgers, ['line', 'byteStart', 'byteEnd']));
  });

  it('errors when a slice chains both ways and its dates cannot tell the order', () => {
    const src = alternating(['2027-01-01', '2027-01-01']);
    const { ledgers } = buildLedgers([rowsOf(mpCsv(src), 'sama.csv')]);
    expect(ledgers[0]!.ok === false && ledgers[0]!.error).toBe(
      'Rivien järjestystä ei voi päätellä (tiedosto sama.csv) – lataa raportti uudelleen.',
    );
  });

  it('errors on a broken saldo chain', () => {
    const src = ledger('12345', days(3));
    src[4] = { ...src[4]!, balance: '99.99' };
    const { ledgers } = buildLedgers([rowsOf(mpCsv(src), 'muokattu.csv')]);
    expect(ledgers).toEqual([
      {
        ok: false,
        salesPoint: '12345',
        salesPointName: 'Testi myyntipaikka',
        error: 'Saldo ei täsmää rivillä 6 (tiedosto muokattu.csv) – tiedosto on muokattu tai rivejä puuttuu.',
      },
    ]);
    expect(ledgers[0]!.ok === false && ledgers[0]!.error).toContain('rivillä');
  });

  it('names the row of a broken chain in a newest-first file', () => {
    const src = ledger('12345', days(3));
    src[4] = { ...src[4]!, balance: '99.99' };
    const { ledgers } = buildLedgers([rowsOf(mpCsv(src, { newestFirst: true }), 'uusin.csv')]);
    // Row 4 of 12 (0-based) is written on line 1 + (12 - 4) = 9.
    expect(ledgers[0]!.ok === false && ledgers[0]!.error).toBe(
      'Saldo ei täsmää rivillä 9 (tiedosto uusin.csv) – tiedosto on muokattu tai rivejä puuttuu.',
    );
  });

  it('errors on a gap between files, for that sales point only', () => {
    const src = ledger('12345', days(4));
    const other = ledger('23456', days(2));
    const first = src.filter((r) => r.bookingDate! <= '2026-03-01');
    const last = src.filter((r) => r.bookingDate! >= '2026-03-03');
    const { ledgers } = buildLedgers([
      rowsOf(mpCsv([...first, ...other]), 'maalis-1.csv'),
      rowsOf(mpCsv(last.slice(1)), 'maalis-3.csv'),
    ]);
    expect(ledgers.map((l) => [l.salesPoint, l.ok])).toEqual([
      ['12345', false],
      ['23456', true],
    ]);
    expect(ledgers[0]!.ok === false && ledgers[0]!.error).toBe(
      'Saldo ei täsmää tiedostojen maalis-1.csv ja maalis-3.csv välillä – raporttien väliin jää aukko.',
    );
  });

  it('marks a report that starts mid-period', () => {
    const src = ledger('12345', days(14), { payoutEvery: 7 });
    const periods = single(rowsOf(mpCsv(src.slice(2))));
    expect(periods).toHaveLength(2);
    expect(periods[0]!.openingBalanceCents).toBe(1500);
    expect(periods[0]!.issues).toEqual(['incomplete-start']);
    expect(periods[1]!.issues).toEqual([]);
  });

  it('rolls negative-saldo days into the next settlement', () => {
    const src = ledger('12345', [
      day('2026-03-01', [1000]),
      day('2026-03-02', [500], [2000]),
      day('2026-03-03', [3000]),
    ]);
    const periods = single(rowsOf(mpCsv(src)));
    expect(periods).toHaveLength(2);
    const p = periods[1]!;
    expect(p.firstDate).toBe('2026-03-02');
    expect(p.lastDate).toBe('2026-03-03');
    expect(p.sums.sale).toBe(3500);
    expect(p.sums.refund).toBe(-2000);
    expect(p.sums.fees).toBe(-60);
    expect(p.payoutCents).toBe(1440);
    expect(p.payoutReference).toBe(mobilePayRef('12345', '2026-03-03').report);
    expect(p.issues).toEqual([]);
  });

  it('keeps top-up, credit note and correction rows inside the settlement', () => {
    const src = ledger('12345', [
      day('2026-03-01', [1000], [], [
        { type: S.types.topUp, cents: 500 },
        { type: S.types.creditNote, cents: -100 },
        { type: S.types.correction, cents: 50 },
      ]),
    ]);
    const periods = single(rowsOf(mpCsv(src)));
    expect(periods).toHaveLength(1);
    const p = periods[0]!;
    expect(p.end).toBe('payout');
    expect(p.sums.topUp).toBe(500);
    expect(p.sums.creditNote).toBe(-100);
    expect(p.sums.correction).toBe(50);
    expect(p.payoutCents).toBe(1000 + 500 - 100 + 50 - 30);
    expect(p.issues).toEqual([]);
  });

  it('includes unknown types in the reconciliation sum', () => {
    const src = ledger('12345', [day('2026-03-01', [1000], [], [{ type: 'Uusi tyyppi', cents: -50 }])]);
    const p = single(rowsOf(mpCsv(src)))[0]!;
    expect(p.issues).toEqual([]);
    expect(p.sums.unknown).toBe(-50);
    expect(p.payoutCents).toBe(920);
    expect(p.unknownTypes).toEqual([{ rawType: 'Uusi tyyppi', count: 1, cents: -50 }]);
  });

  it('flags a settlement whose rows do not add up to the payout', () => {
    const src: MpRow[] = ledger('12345', days(2));
    // Payout of day 2 is 10 cents larger than its rows; the saldo chain still holds.
    const payout = src.length - 1;
    expect(src[payout]!.type).toBe('Maksu suunniteltu');
    src[payout] = { ...src[payout]!, amount: '-14.60', balance: '-0.10' };
    const periods = single(rowsOf(mpCsv(src)));
    expect(periods[0]!.issues).toEqual([]);
    expect(periods[1]!.issues).toEqual(['sum-mismatch']);
  });

  it('keeps the last unpaid rows as an open period', () => {
    const periods = single(rowsOf(mpCsv(ledger('12345', days(3), { payoutEvery: 2 }))));
    expect(periods).toHaveLength(2);
    const open = periods[1]!;
    expect(open.end).toBe('open');
    expect(open.payoutReference).toBeNull();
    expect(open.payoutCents).toBeNull();
    expect(open.firstDate).toBe('2026-03-03');
    expect(open.lastDate).toBe('2026-03-03');
    expect(open.sums.sale).toBe(1520);
    expect(open.sums.fees).toBe(-60);
    expect(open.issues).toEqual([]);
  });

  it('merges overlapping files and counts duplicates', () => {
    const year: LedgerDay[] = [];
    for (let m = 1; m <= 12; m++) {
      for (const d of [1, 15]) year.push(day(`2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, [1000 + m, 200]));
    }
    const src = ledger('12345', year);
    const janJun = src.filter((r) => r.bookingDate! < '2026-07-01');
    const mayDec = src.filter((r) => r.bookingDate! >= '2026-05-01');
    const overlap = src.filter((r) => r.bookingDate! >= '2026-05-01' && r.bookingDate! < '2026-07-01').length;
    expect(overlap).toBeGreaterThan(0);

    const full = buildLedgers([rowsOf(mpCsv(src), 'vuosi.csv')]);
    // Given in reverse order: the files are joined by date, not by input order.
    const merged = buildLedgers([rowsOf(mpCsv(mayDec), 'touko-joulu.csv'), rowsOf(mpCsv(janJun), 'tammi-kesa.csv')]);
    expect(merged.duplicates).toBe(overlap);
    expect(full.duplicates).toBe(0);
    expect(periodsOf(merged.ledgers[0])).toHaveLength(24);
    expect(without(merged.ledgers, ['fileName', 'line', 'byteStart', 'byteEnd', 'source'])).toEqual(without(full.ledgers, ['fileName', 'line', 'byteStart', 'byteEnd', 'source']));
  });

  it('merges a combined file with a separate file of another sales point', () => {
    const a = ledger('12345', days(3), { name: 'Kahvio' });
    const b = ledger('23456', days(4), { name: 'Kioski', payoutEvery: 2 });
    const c = ledger('34567', days(2), { name: 'Myymälä' });
    // A combined report interleaves the sales points by time.
    const combined = [...a, ...b].sort((x, y) => x.time!.localeCompare(y.time!));

    const merged = buildLedgers([rowsOf(mpCsv(c), 'c.csv'), rowsOf(mpCsv(combined), 'ab.csv')]);
    const separate = buildLedgers([rowsOf(mpCsv(a), 'a.csv'), rowsOf(mpCsv(b), 'b.csv'), rowsOf(mpCsv(c), 'c.csv')]);
    expect(merged.ledgers.map((l) => [l.salesPoint, l.salesPointName, l.ok])).toEqual([
      ['12345', 'Kahvio', true],
      ['23456', 'Kioski', true],
      ['34567', 'Myymälä', true],
    ]);
    expect(merged.duplicates).toBe(0);
    expect(without(merged.ledgers, ['fileName', 'line', 'byteStart', 'byteEnd', 'source'])).toEqual(without(separate.ledgers, ['fileName', 'line', 'byteStart', 'byteEnd', 'source']));
  });

  it('counts fees once', () => {
    const src = ledger('12345', days(7), { payoutEvery: 3 });
    const withFee = (fee: string) => src.map((r) => (r.type === 'Toteutunut' ? { ...r, fee } : r));
    const low = buildLedgers([rowsOf(mpCsv(withFee('-0.30')))]);
    const high = buildLedgers([rowsOf(mpCsv(withFee('-9.99')))]);
    expect(without(high.ledgers, ['key'])).toEqual(without(low.ledgers, ['key']));
    for (const p of periodsOf(high.ledgers[0])) {
      const feeRows = p.rows.filter((r) => r.rawType === 'Palkkiot vähennetty');
      expect(feeRows.length).toBeGreaterThan(0);
      expect(p.sums.fees).toBe(feeRows.reduce((s, r) => s + r.amountCents, 0));
    }
  });
});
