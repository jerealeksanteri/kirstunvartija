import { describe, expect, it } from 'vitest';
import type { SalesPoint } from '../settings';
import { readCsv } from './csv';
import { ledger, mobilePayRef, mpCsv, opCsv, type LedgerDay, type MpRow, type OpRow } from './fixtures';
import { reconcile, type Reconciliation, type SalesPointTotals, type VoucherLine } from './reconcile';
import { parseReport } from './report';
import { buildLedgers, type Ledger, type Period } from './settlements';
import { DEFAULT_BOOKKEEPING } from './settings';
import { parseStatement, type Statement } from './statement';

const S = DEFAULT_BOOKKEEPING;

/* ---------------------------------------------------------------- Helpers */

const ledgersOf = (...files: MpRow[][]): readonly Ledger[] =>
  buildLedgers(
    files.map((f, i) => {
      const r = parseReport(`raportti-${i + 1}.csv`, readCsv(mpCsv(f)), S);
      if (!r.ok) throw new Error(r.error);
      return r.value;
    }),
  ).ledgers;

const plusDays = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const fiDate = (iso: string) => iso.split('-').reverse().join('.');
const opAmount = (c: number) =>
  `${c < 0 ? '-' : '+'}${Math.floor(Math.abs(c) / 100)},${String(Math.abs(c) % 100).padStart(2, '0')}`;

/** A MobilePay payout on the statement, booked by OP the day after the settlement by default. */
const opRow = (sp: string, settlementDate: string, cents: number, booked = plusDays(settlementDate, 1)): OpRow => ({
  date: fiDate(booked),
  amount: opAmount(cents),
  ref: mobilePayRef(sp, settlementDate).bank,
  payer: 'VIPPS MOBILEPAY AS',
  explanation: 'VIITESIIRTO',
});

const allPeriods = (ledgers: readonly Ledger[]): Period[] => ledgers.flatMap((l) => (l.ok ? [...l.periods] : []));

/** One statement row per payout period, each booked the day after the settlement. */
const payoutsOf = (ledgers: readonly Ledger[]): OpRow[] =>
  allPeriods(ledgers)
    .filter((p) => p.end === 'payout')
    .map((p) => opRow(p.salesPoint, p.lastDate, p.payoutCents!));

const statementOf = (rows: OpRow[]): Statement => {
  const r = parseStatement('tiliote.csv', readCsv(opCsv(rows)), S);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

const run = (ledgers: readonly Ledger[], rows: OpRow[], salesPoints: readonly SalesPoint[] = []): Reconciliation =>
  reconcile(statementOf(rows), ledgers, salesPoints, S);

const day = (date: string, sales: number[], refunds?: number[], extra?: LedgerDay['extra']): LedgerDay => ({
  date,
  sales: sales.map((cents) => ({ cents })),
  ...(refunds ? { refunds } : {}),
  ...(extra ? { extra } : {}),
});

const days = (n: number, from = '2026-03-01'): LedgerDay[] =>
  Array.from({ length: n }, (_, i) => day(plusDays(from, i), [1000 + i * 10, 500]));

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const BANK_LABELS = ['Pankki', 'Netto (siirtosaamisia vastaan)'];
const bankNet = (v: readonly VoucherLine[]) =>
  sum(v.filter((l) => BANK_LABELS.includes(l.label)).map((l) => l.debit - l.credit));
const line = (v: readonly VoucherLine[], label: string) => v.find((l) => l.label === label);
const only = (list: readonly SalesPointTotals[]): SalesPointTotals => {
  expect(list).toHaveLength(1);
  return list[0]!;
};

const UNKNOWN_ACTION = 'Tuntematon rivityyppi – selvitä, mitä se on, ennen kuin kirjaat.';

/** Two sales points over the year boundary, with refunds and every kind of other row. */
const twoYearLedgers = (): readonly Ledger[] =>
  ledgersOf(
    ledger(
      '12345',
      [
        day('2026-12-29', [5000, 1834], [700]),
        day('2026-12-30', [2000], [], [{ type: 'Laskutettu saldon korotus', cents: 450 }]),
        day('2026-12-31', [3000], [], [{ type: 'Hyvityslasku', cents: -200 }, { type: 'Korjaus', cents: 150 }]),
        day('2027-01-01', [1200]),
        day('2027-01-02', [800], [300], [{ type: 'Korjaus', cents: -70 }, { type: 'Uusi tyyppi', cents: -50 }]),
        day('2027-01-03', [900]),
        day('2027-01-04', [600]),
      ],
      { payoutEvery: 7 },
    ),
    ledger('23456', [day('2027-01-02', [4000], [500], [{ type: 'Korjaus', cents: 25 }]), day('2027-01-03', [1500])], {
      name: 'Toinen',
    }),
  );

/* ------------------------------------------------------------------ Tests */

describe('reconcile', () => {
  it('matches settlements by reference and marks them ok', () => {
    const ledgers = ledgersOf(ledger('12345', days(3)));
    const r = run(ledgers, payoutsOf(ledgers));
    expect(r.matches).toHaveLength(3);
    r.matches.forEach((m, i) => {
      expect(m.status).toBe('ok');
      expect(m.period).toBe(allPeriods(ledgers)[i]);
      expect(m.differenceCents).toBe(0);
      expect(m.notes).toEqual([]);
      expect(m.reason).toBeNull();
    });
    expect(r.counts).toEqual({ ok: 3, difference: 0, check: 0, missing: 0, incomplete: 0 });
    const t = only(r.current);
    expect(t.salesPoint).toBe('12345');
    expect(t.name).toBe('Testi myyntipaikka');
    expect(t.settlements).toBe(3);
    expect(t.totals).toEqual({ sale: 1000 + 1010 + 1020 + 1500, refund: 0, fees: -180, other: [], net: 4350 });
    expect(r.previousYear).toEqual([]);
    expect(r.notOnStatement).toEqual([]);
    expect(r.unpaid).toEqual([]);
    expect(r.ledgerErrors).toEqual([]);
    expect(r.incompleteNotices).toEqual([]);
    expect(r.needsAction).toEqual([]);
  });

  it('takes exactly the settlements on the statement', () => {
    // Report: 25.9.–5.11. with daily payouts. Statement: October (OP books each payout the next day).
    const ledgers = ledgersOf(ledger('12345', days(42, '2026-09-25')));
    expect(allPeriods(ledgers).at(-1)!.lastDate).toBe('2026-11-05');
    const october = payoutsOf(ledgers).filter((row) => /^\d{2}\.10\.2026$/.test(row.date));
    const r = run(ledgers, [...october, { date: '15.10.2026', amount: '-12,00', payer: 'Kauppa Oy' }]);

    expect(r.matches).toHaveLength(31);
    expect(r.matches[0]!.row.bookingDate).toBe('2026-10-01');
    expect(r.matches[0]!.period!.lastDate).toBe('2026-09-30');
    expect(r.matches.at(-1)!.period!.lastDate).toBe('2026-10-30');
    expect(r.counts.ok).toBe(31);
    expect(only(r.current).settlements).toBe(31);
    expect(only(r.current).totals.net).toBe(sum(r.matches.map((m) => m.row.amountCents)));
    expect(r.notOnStatement.map((p) => p.lastDate)).toEqual([
      '2026-09-25', '2026-09-26', '2026-09-27', '2026-09-28', '2026-09-29',
      '2026-10-31', '2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05',
    ]);
  });

  it('reports a statement row without a report settlement as missing', () => {
    const failed: Ledger = { ok: false, salesPoint: '23456', salesPointName: 'Toinen', error: 'Saldo ei täsmää rivillä 3.' };
    const r = run([failed], [opRow('12345', '2026-09-30', 5000), opRow('23456', '2026-09-30', 7000)]);
    expect(r.matches.map((m) => [m.status, m.period, m.differenceCents])).toEqual([
      ['missing', null, 0],
      ['missing', null, 0],
    ]);
    expect(r.matches[0]!.notes).toEqual([
      'Tiliotteella on myyntipaikan 12345 tilitys 30.9.2026, jota ei löydy raporteista. Lataa myyntipaikan 12345 raportti, joka kattaa tämän päivän.',
    ]);
    // The failed ledger still tells the name of 23456, so it is shown with the number.
    expect(r.matches[1]!.notes).toEqual([
      'Tiliotteella on myyntipaikan Toinen (23456) tilitys 30.9.2026, jota ei löydy raporteista. Lataa myyntipaikan Toinen (23456) raportti, joka kattaa tämän päivän.',
    ]);
    expect(r.matches.map((m) => m.reason)).toEqual([r.matches[0]!.notes[0], r.matches[1]!.notes[0]]);
    expect(r.counts.missing).toBe(2);
    expect(r.ledgerErrors).toEqual(['Saldo ei täsmää rivillä 3.']);
    expect(r.current).toEqual([]);
  });

  it('reports amount differences', () => {
    const ledgers = ledgersOf(ledger('12345', [day('2026-10-01', [10000, 3420])]));
    expect(allPeriods(ledgers)[0]!.payoutCents).toBe(13360);
    const r = run(ledgers, [opRow('12345', '2026-10-01', 13361)]);
    const m = r.matches[0]!;
    expect(m.status).toBe('difference');
    expect(m.differenceCents).toBe(1);
    expect(m.notes).toEqual([
      'Myyntipaikan Testi myyntipaikka (12345) tilityksen 1.10.2026 summa raportissa (133,60 €) ei vastaa tiliotetta (133,61 €). Selvitä ero ennen latausta.',
    ]);
    expect(m.reason).toBe(m.notes[0]);
    expect(r.counts).toEqual({ ok: 0, difference: 1, check: 0, missing: 0, incomplete: 0 });
  });

  it('marks sum-mismatch as check', () => {
    const src = ledger('12345', days(2));
    // Payout of day 2 is 10 cents larger than its rows; the saldo chain still holds.
    src[src.length - 1] = { ...src[src.length - 1]!, amount: '-14.60', balance: '-0.10' };
    const ledgers = ledgersOf(src);
    const r = run(ledgers, payoutsOf(ledgers));
    expect(r.matches.map((m) => m.status)).toEqual(['ok', 'check']);
    expect(r.matches[1]!.differenceCents).toBe(0);
    expect(r.matches[1]!.notes).toEqual([
      'Myyntipaikan Testi myyntipaikka (12345) tilityksen 2.3.2026 summa raportissa (14,50 €) ei vastaa tiliotetta (14,60 €). Selvitä ero ennen latausta.',
    ]);
    expect(r.matches.map((m) => m.reason)).toEqual([null, r.matches[1]!.notes[0]]);
    expect(r.counts.check).toBe(1);
  });

  it('reports a mid-period report start as incomplete, not as an error', () => {
    const full = ledgersOf(ledger('12345', days(14), { payoutEvery: 7 }));
    const statement = payoutsOf(full);
    const ledgers = ledgersOf(ledger('12345', days(14), { payoutEvery: 7 }).slice(2));
    const r = run(ledgers, statement);
    expect(r.matches.map((m) => m.status)).toEqual(['incomplete', 'ok']);
    expect(r.counts).toEqual({ ok: 1, difference: 0, check: 0, missing: 0, incomplete: 1 });
    expect(r.incompleteNotices).toEqual([
      'Myyntipaikan Testi myyntipaikka (12345) raportti alkaa kesken tilitysjakson, joten tilitykseltä 7.3.2026 puuttuu rivejä. Puhdistettua tiliotetta ja tositerivejä ei voi ladata, ennen kuin lataat raportin, joka alkaa aikaisemmasta päivästä.',
    ]);
    expect(r.matches.map((m) => m.reason)).toEqual([r.incompleteNotices[0], null]);
    const second = allPeriods(ledgers)[1]!;
    const t = only(r.current);
    expect(t.settlements).toBe(1);
    expect(t.totals.sale).toBe(second.sums.sale);
    expect(t.totals.net).toBe(second.payoutCents);
    expect(r.notOnStatement).toEqual([]);
  });

  it('ignores an incomplete period that is not on the statement', () => {
    const ledgers = ledgersOf(ledger('12345', days(14), { payoutEvery: 7 }).slice(2));
    const second = allPeriods(ledgers)[1]!;
    const r = run(ledgers, [opRow('12345', second.lastDate, second.payoutCents!)]);
    expect(r.matches.map((m) => m.status)).toEqual(['ok']);
    expect(r.incompleteNotices).toEqual([]);
    expect(r.counts.incomplete).toBe(0);
    expect(r.notOnStatement).toEqual([]);
  });

  it('always balances the voucher', () => {
    const ledgers = twoYearLedgers();
    const statement = payoutsOf(ledgers);
    const r = run(ledgers, statement);
    expect(r.counts.ok).toBe(3);
    expect(r.previousYear).toHaveLength(1);
    expect(r.current).toHaveLength(2);

    for (const t of [...r.current, ...r.previousYear]) {
      expect(t.voucher.length).toBeGreaterThan(0);
      for (const l of t.voucher) {
        expect(l.debit).toBeGreaterThanOrEqual(0);
        expect(l.credit).toBeGreaterThanOrEqual(0);
        expect(l.debit === 0 || l.credit === 0).toBe(true);
        expect(l.debit + l.credit).toBeGreaterThan(0);
      }
      expect(sum(t.voucher.map((l) => l.debit))).toBe(sum(t.voucher.map((l) => l.credit)));
      const { sale, refund, fees, other, net } = t.totals;
      expect(net).toBe(sale + refund + fees + sum(other.map((o) => o.cents)));
      expect(bankNet(t.voucher)).toBe(net);
    }
    const prev = only(r.previousYear);
    expect(prev.totals.other).toEqual([
      { type: 'Laskutettu saldon korotus', cents: 450 },
      { type: 'Hyvityslasku', cents: -200 },
      { type: 'Korjaus', cents: 150 },
    ]);
    expect(line(prev.voucher, 'Hyvityslasku')).toEqual({ label: 'Hyvityslasku', debit: 200, credit: 0, chooseAccount: true, needsAction: null });
    expect(line(prev.voucher, 'Korjaus')).toEqual({ label: 'Korjaus', debit: 0, credit: 150, chooseAccount: true, needsAction: null });
    expect(line(prev.voucher, 'Netto (siirtosaamisia vastaan)')!.debit).toBe(prev.totals.net);
    expect(line(prev.voucher, 'Pankki')).toBeUndefined();
    const bank = sum([...r.current, ...r.previousYear].map((t) => bankNet(t.voucher)));
    expect(bank).toBe(sum(r.matches.map((m) => m.row.amountCents)));
  });

  it('marks exactly the bank line of each voucher', () => {
    const marked = (list: readonly SalesPointTotals[]) =>
      list.map((t) => t.voucher.filter((l) => l.bank).map((l) => [l.label, l.debit - l.credit]));
    const expected = (list: readonly SalesPointTotals[], label: string) =>
      list.map((t) => (t.totals.net === 0 ? [] : [[label, t.totals.net]]));
    const check = (r: Reconciliation) => {
      expect(marked(r.current)).toEqual(expected(r.current, 'Pankki'));
      expect(marked(r.previousYear)).toEqual(expected(r.previousYear, 'Netto (siirtosaamisia vastaan)'));
    };

    const twoYears = twoYearLedgers();
    check(run(twoYears, payoutsOf(twoYears)));

    // The previous year's sale and fee are cancelled by a correction, so its net is 0.
    const zero = ledgersOf(
      ledger('12345', [day('2026-12-31', [1000], [], [{ type: 'Korjaus', cents: -970 }]), day('2027-01-01', [2000])], {
        payoutEvery: 2,
      }),
    );
    const r = run(zero, payoutsOf(zero));
    expect(only(r.previousYear).totals.net).toBe(0);
    check(r);
  });

  it('does not mark a row type that happens to be named like the bank line', () => {
    const ledgers = ledgersOf(ledger('12345', [day('2026-03-01', [1000], [], [{ type: 'Pankki', cents: -50 }])]));
    const t = only(run(ledgers, payoutsOf(ledgers)).current);
    expect(t.voucher.filter((l) => l.label === 'Pankki').map((l) => [l.debit, l.credit, l.bank])).toEqual([
      [t.totals.net, 0, true],
      [50, 0, undefined],
    ]);
  });

  it('marks unknown types as needing action without failing the match', () => {
    const ledgers = ledgersOf(ledger('12345', [day('2026-03-01', [1000], [], [{ type: 'Uusi tyyppi', cents: -50 }])]));
    const r = run(ledgers, payoutsOf(ledgers));
    expect(r.matches[0]!.status).toBe('ok');
    const t = only(r.current);
    expect(t.totals.other).toEqual([{ type: 'Uusi tyyppi', cents: -50 }]);
    expect(line(t.voucher, 'Uusi tyyppi')).toEqual({
      label: 'Uusi tyyppi', debit: 50, credit: 0, chooseAccount: true, needsAction: UNKNOWN_ACTION,
    });
    expect(t.voucher.filter((l) => l.label !== 'Uusi tyyppi').every((l) => l.needsAction === null)).toBe(true);
    expect(r.needsAction).toEqual([{ salesPoint: '12345', rawType: 'Uusi tyyppi', count: 1, cents: -50 }]);
  });

  it('splits sales by vakioviite and lists the rest as no reference', () => {
    const sales = [
      { cents: 1700, message: '1834' },
      { cents: 2500, message: '1821' },
      { cents: 500, message: '' },
      { cents: 1700, message: '1834' },
      { cents: 300, message: 'kalja' },
    ];
    const ledgers = ledgersOf(ledger('12345', [{ date: '2026-03-01', sales }]));
    const t = only(run(ledgers, payoutsOf(ledgers)).current);
    expect(t.references).toEqual([
      { reference: '1821', saleCents: 2500, count: 1 },
      { reference: '1834', saleCents: 3400, count: 2 },
    ]);
    expect(t.noReference).toEqual({
      saleCents: 800,
      count: 2,
      items: [
        { date: '2026-03-01', cents: 500, message: '' },
        { date: '2026-03-01', cents: 300, message: 'kalja' },
      ],
    });
    expect(t.voucher.map((l) => [l.label, l.debit, l.credit])).toEqual([
      ['Pankki', 6550, 0],
      ['MobilePay-palkkiot', 150, 0],
      ['Myynti, viite 1821', 0, 2500],
      ['Myynti, viite 1834', 0, 3400],
      ['Myynti ilman viitettä', 0, 800],
    ]);
  });

  it('does not split sales points without any vakioviite', () => {
    const sales = [{ cents: 1000, message: 'kalja' }, { cents: 500 }];
    const ledgers = ledgersOf(ledger('12345', [{ date: '2026-03-01', sales }]));
    const t = only(run(ledgers, payoutsOf(ledgers)).current);
    expect(t.references).toBeNull();
    expect(t.noReference.saleCents).toBe(1500);
    expect(t.voucher.map((l) => [l.label, l.debit, l.credit])).toEqual([
      ['Pankki', 1440, 0],
      ['MobilePay-palkkiot', 60, 0],
      ['Myynti', 0, 1500],
    ]);
  });

  it('lists every refund with its message and gives each its own voucher line', () => {
    const messages = ['Lippu, Sitsit', '', 'Peruttu ekskursio'];
    let n = 0;
    const rows = ledger('12345', [day('2026-03-01', [1000], [200]), day('2026-03-02', [3000], [300, 100])]).map((row) =>
      row.type === 'Hyvitys' ? { ...row, message: messages[n++] } : row,
    );
    const ledgers = ledgersOf(rows);
    const t = only(run(ledgers, payoutsOf(ledgers)).current);
    expect(t.refunds).toEqual([
      { date: '2026-03-01', cents: -200, message: 'Lippu, Sitsit' },
      { date: '2026-03-02', cents: -300, message: '' },
      { date: '2026-03-02', cents: -100, message: 'Peruttu ekskursio' },
    ]);
    expect(t.totals.refund).toBe(-600);
    expect(t.totals.other).toEqual([]);
    expect(t.voucher.filter((l) => l.chooseAccount)).toEqual([
      { label: 'Hyvitys 1.3.2026', detail: 'Lippu, Sitsit', debit: 200, credit: 0, chooseAccount: true, needsAction: null },
      { label: 'Hyvitys 2.3.2026', debit: 300, credit: 0, chooseAccount: true, needsAction: null },
      { label: 'Hyvitys 2.3.2026', detail: 'Peruttu ekskursio', debit: 100, credit: 0, chooseAccount: true, needsAction: null },
    ]);
    expect(sum(t.voucher.map((l) => l.debit))).toBe(sum(t.voucher.map((l) => l.credit)));
  });

  it('uses Link Generator names when the number matches', () => {
    const ledgers = ledgersOf(
      ledger('12345', [day('2026-03-01', [1000])]),
      ledger('23456', [day('2026-03-01', [2000])], { name: 'Kioski' }),
    );
    const salesPoints: SalesPoint[] = [
      { id: 'a', label: 'Tuvan kahvila', number: '12345' },
      { id: 'b', label: 'Muu', number: '99999' },
    ];
    const r = run(ledgers, [...payoutsOf(ledgers)].reverse(), salesPoints);
    expect(r.current.map((t) => [t.salesPoint, t.name])).toEqual([
      ['23456', 'Kioski'],
      ['12345', 'Tuvan kahvila'],
    ]);
    expect(r.matches.map((m) => m.row.salesPoint)).toEqual(['12345', '23456']);
  });

  it('splits a weekly settlement across the year boundary row by row', () => {
    const ledgers = ledgersOf(
      ledger(
        '12345',
        [
          day('2026-12-29', [1000, 500]),
          day('2026-12-30', [2000], [400]),
          day('2026-12-31', [3000]),
          day('2027-01-01', [1500]),
          day('2027-01-02', [700], [100]),
          day('2027-01-03', [800]),
          day('2027-01-04', [900]),
        ],
        { payoutEvery: 7 },
      ),
    );
    const period = allPeriods(ledgers)[0]!;
    expect(period.lastDate).toBe('2027-01-04');
    const r = run(ledgers, [opRow('12345', '2027-01-04', period.payoutCents!, '2027-01-05')]);
    const prev = only(r.previousYear);
    const cur = only(r.current);
    expect(prev.totals).toEqual({ sale: 6500, refund: -400, fees: -120, other: [], net: 5980 });
    expect(cur.totals).toEqual({ sale: 3900, refund: -100, fees: -120, other: [], net: 3680 });
    expect(prev.refunds).toEqual([{ date: '2026-12-30', cents: -400, message: '' }]);
    expect(cur.refunds).toEqual([{ date: '2027-01-02', cents: -100, message: '' }]);
    expect(prev.settlements).toBe(1);
    expect(cur.settlements).toBe(1);
    expect(prev.totals.net + cur.totals.net).toBe(r.matches[0]!.row.amountCents);
    expect(line(prev.voucher, 'Netto (siirtosaamisia vastaan)')!.debit).toBe(5980);
    expect(line(cur.voucher, 'Pankki')!.debit).toBe(3680);
  });

  it('puts the open period inside the statement range into unpaid', () => {
    const ledgers = ledgersOf(
      ledger('12345', days(3), { payoutEvery: 2 }),
      ledger('23456', days(3, '2026-02-01'), { payoutEvery: 2 }),
    );
    const first = allPeriods(ledgers).find((p) => p.salesPoint === '12345' && p.end === 'payout')!;
    const r = run(ledgers, [opRow('12345', first.lastDate, first.payoutCents!)]);
    expect(r.unpaid).toHaveLength(1);
    expect(r.unpaid[0]!.salesPoint).toBe('12345');
    expect(r.unpaid[0]!.end).toBe('open');
    expect(r.unpaid[0]!.firstDate).toBe('2026-03-03');
  });

  it('adds a note for a top-up', () => {
    const ledgers = ledgersOf(
      ledger('12345', [
        day('2026-03-01', [1000], [9321]),
        day('2026-03-02', [2000], [], [{ type: 'Laskutettu saldon korotus', cents: 8351 }]),
      ]),
    );
    const r = run(ledgers, payoutsOf(ledgers));
    expect(r.matches).toHaveLength(1);
    expect(r.matches[0]!.status).toBe('ok');
    expect(r.matches[0]!.notes).toContain(
      'Saldo oli negatiivinen, ja MobilePay laskuttaa 83,51 € erikseen. Kirjaa lasku sen maksun yhteydessä.',
    );
  });

  it('adds a note for unknown types without changing the status', () => {
    const extra = [{ type: 'Uusi tyyppi', cents: -50 }, { type: 'Uusi tyyppi', cents: -50 }];
    const ledgers = ledgersOf(ledger('12345', [day('2026-03-01', [1000], [], extra)]));
    const r = run(ledgers, payoutsOf(ledgers));
    expect(r.matches[0]!.status).toBe('ok');
    expect(r.matches[0]!.notes).toEqual(['Tilityksessä on tuntematon rivityyppi Uusi tyyppi (2 kpl, −1,00 €).']);
    expect(r.counts.ok).toBe(1);
  });

  it('takes fees from Palkkiot vähennetty rows only', () => {
    const src = ledger('12345', days(7), { payoutEvery: 3 }).map((row) =>
      row.type === 'Toteutunut' ? { ...row, fee: '-9.99' } : row,
    );
    const ledgers = ledgersOf(src);
    const r = run(ledgers, payoutsOf(ledgers));
    expect(r.matches.map((m) => m.status)).toEqual(['ok', 'ok']);
    const t = only(r.current);
    const feeRows = r.matches.flatMap((m) => m.period!.rows.filter((row) => row.rawType === 'Palkkiot vähennetty'));
    expect(t.totals.fees).toBe(sum(feeRows.map((row) => row.amountCents)));
    expect(t.totals.fees).toBe(-360);
    expect(t.totals.net).toBe(sum(r.matches.map((m) => m.row.amountCents)));
  });

  it('passes suspects through', () => {
    const ledgers = ledgersOf(ledger('12345', days(2)));
    const [a, b] = payoutsOf(ledgers);
    const suspect: OpRow = { ...b!, payer: 'Joku Muu' };
    const r = run(ledgers, [a!, suspect]);
    expect(r.suspects).toHaveLength(1);
    expect(r.suspects[0]!.kind).toBe('suspect');
    expect(r.suspects[0]!.payer).toBe('Joku Muu');
    expect(r.matches).toHaveLength(1);
  });
});
