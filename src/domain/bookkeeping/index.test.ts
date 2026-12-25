import { describe, expect, it } from 'vitest';
import { texts } from '../../texts';
import type { SalesPoint } from '../settings';
import { readCsv } from './csv';
import { ledger, mobilePayRef, mpCsv, opCsv, type LedgerDay, type MpRow, type OpRow } from './fixtures';
import { detectKind, runBookkeeping, type BookkeepingResult, type BookkeepingRun, type InputFile } from './index';
import { parseReport } from './report';
import { buildLedgers } from './settlements';
import { DEFAULT_BOOKKEEPING, type BookkeepingSettings } from './settings';
import { parseCents } from './values';

const S = DEFAULT_BOOKKEEPING;

/* ---------------------------------------------------------------- Helpers */

const plusDays = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const fiDate = (iso: string) => iso.split('-').reverse().join('.');
const isoDate = (fi: string) => fi.split('.').reverse().join('-');
const opAmount = (c: number) =>
  `${c < 0 ? '-' : '+'}${Math.floor(Math.abs(c) / 100)},${String(Math.abs(c) % 100).padStart(2, '0')}`;

/** A MobilePay payout on the statement, booked by OP the day after the settlement. */
const opRow = (sp: string, settlementDate: string, cents: number): OpRow => ({
  date: fiDate(plusDays(settlementDate, 1)),
  amount: opAmount(cents),
  ref: mobilePayRef(sp, settlementDate).bank,
  payer: 'VIPPS MOBILEPAY AS',
  explanation: 'VIITESIIRTO',
});

/** One statement row per payout row of the reports, booked inside `month` (YYYY-MM). */
const payoutsIn = (month: string, ...reports: MpRow[][]): OpRow[] =>
  reports
    .flat()
    .filter((r) => r.type === 'Maksu suunniteltu')
    .map((r) => opRow(r.shortNumber!, r.bookingDate!, -parseCents(r.amount!)!))
    .filter((r) => isoDate(r.date).startsWith(month));

const byDate = (rows: OpRow[]): OpRow[] => [...rows].sort((a, b) => isoDate(a.date).localeCompare(isoDate(b.date)));

const day = (date: string, sales: number[], refunds?: number[]): LedgerDay => ({
  date,
  sales: sales.map((cents) => ({ cents })),
  ...(refunds ? { refunds } : {}),
});

const days = (n: number, from: string): LedgerDay[] =>
  Array.from({ length: n }, (_, i) => day(plusDays(from, i), [1000 + i * 10, 500], i % 5 === 4 ? [200] : undefined));

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

const file = (name: string, bytes: Uint8Array): InputFile => ({ name, bytes });

const resultOf = (run: BookkeepingRun): BookkeepingResult => {
  expect(run.result).not.toBeNull();
  return run.result!;
};

const reasonsOf = (r: BookkeepingResult): readonly string[] => {
  if (r.gate.open) throw new Error('The gate is open.');
  return r.gate.reasons;
};

/* --------------------------------------------------------------- Fixtures */

/** The outgoing payment of a top-up invoice (Task 5): the payee matches, the reference does not. */
const VIPPS_INVOICE: OpRow = {
  date: '20.12.2026',
  amount: '-83,51',
  ref: 'RF18 5390 0754 7034',
  payer: 'VIPPS MOBILEPAY AS',
  explanation: 'TILISIIRTO',
};

const OTHER_ROWS: OpRow[] = [
  { date: '03.12.2026', amount: '+25,00', payer: 'Testi Jäsen', explanation: 'TILISIIRTO', message: 'Jäsenmaksu' },
  { date: '15.12.2026', amount: '-12,00', payer: 'Kauppa Oy', explanation: 'KORTTIOSTO' },
  // Looks like a settlement but the payer is unknown: a suspect, which stays on the statement.
  { date: '16.12.2026', amount: '+10,00', ref: mobilePayRef('99999', '2026-12-15').bank, payer: 'Joku Muu', explanation: 'VIITESIIRTO' },
  VIPPS_INVOICE,
];

const SALES_POINTS: SalesPoint[] = [{ id: 'a', label: 'Tuvan kahvila', number: '12345' }];

/** December 2026: 12345 daily, 23456 weekly (one combined file), 34567 every third day (own file). */
const MONTH = (() => {
  const a = ledger('12345', days(37, '2026-11-28'));
  const b = ledger('23456', days(42, '2026-11-23'), { name: 'Kioski', payoutEvery: 7 });
  const c = ledger('34567', days(39, '2026-11-26'), { name: 'Grilli', payoutEvery: 3 });
  const payouts = payoutsIn('2026-12', a, b, c);
  const rows = byDate([...payouts, ...OTHER_ROWS]);
  return {
    combined: mpCsv([...a, ...b]),
    separate: mpCsv(c, { newestFirst: true }),
    statement: opCsv(rows),
    rows,
    payouts,
    reportRows: { combined: a.length + b.length, separate: c.length },
  };
})();

const monthFiles = (): InputFile[] => [
  file('tiliote-2026-12.csv', MONTH.statement),
  file('raportti-12345-23456.csv', MONTH.combined),
  file('raportti-34567.csv', MONTH.separate),
];

const isMobilePay = (r: OpRow) => r.payer === 'VIPPS MOBILEPAY AS' && r.explanation === 'VIITESIIRTO';

const INCOMPLETE_12345 =
  'Myyntipaikan Tuvan kahvila (12345) raportti alkaa kesken tilitysjakson, joten tilitykseltä 7.12.2026 puuttuu rivejä. ' +
  'Puhdistettua tiliotetta ja tositerivejä ei voi ladata, ennen kuin lataat raportin, joka alkaa aikaisemmasta päivästä.';

/* ------------------------------------------------------------------ Tests */

describe('detectKind', () => {
  const header = (bytes: Uint8Array) => readCsv(bytes).header;

  it('recognises statements and reports by their columns', () => {
    expect(detectKind(header(MONTH.statement), S)).toBe('statement');
    expect(detectKind(header(MONTH.combined), S)).toBe('report');
    expect(detectKind(header(mpCsv([], { omit: ['Viesti'] })), S)).toBe('report');
    expect(detectKind(header(mpCsv([], { omit: ['Saldo'] })), S)).toBe('unknown');
    expect(detectKind(['Nimi', 'Osoite'], S)).toBe('unknown');
  });
});

describe('runBookkeeping', () => {
  it('runs the whole flow on a month', () => {
    const run = runBookkeeping(monthFiles(), S, SALES_POINTS);
    expect(run.notice).toBeNull();
    const r = resultOf(run);

    const mobilePay = MONTH.rows.filter(isMobilePay);
    expect(mobilePay).toHaveLength(MONTH.payouts.length);
    expect(r.matches).toHaveLength(mobilePay.length);
    expect(r.counts).toEqual({ ok: mobilePay.length, difference: 0, check: 0, missing: 0, incomplete: 0 });
    expect(r.statement).toEqual({
      fileName: 'tiliote-2026-12.csv',
      from: '2026-12-01',
      to: '2026-12-31',
      multiMonth: false,
      totalRows: MONTH.rows.length,
      removedRows: mobilePay.length,
      keptRows: MONTH.rows.length - mobilePay.length,
    });
    expect(r.cleanedFileName).toBe('tiliote-2026-12-ilman-mobilepay.csv');
    expect(r.duplicates).toBe(0);
    expect(r.suspects.map((x) => x.payer)).toEqual(['Joku Muu']);
    expect(r.current.map((t) => [t.salesPoint, t.name])).toEqual([
      ['34567', 'Grilli'],
      ['23456', 'Kioski'],
      ['12345', 'Tuvan kahvila'],
    ]);

    const original = readCsv(MONTH.statement);
    const cleaned = readCsv(r.cleaned!);
    expect(cleaned.header).toEqual(original.header);
    expect(cleaned.records.map((x) => x.fields)).toEqual(
      original.records.filter((_, i) => !isMobilePay(MONTH.rows[i]!)).map((x) => x.fields),
    );

    expect(run.files).toEqual([
      {
        name: 'tiliote-2026-12.csv', kind: 'statement', ok: true, rows: MONTH.rows.length,
        from: '2026-12-01', to: '2026-12-31', salesPoints: [], error: null,
      },
      {
        name: 'raportti-12345-23456.csv', kind: 'report', ok: true, rows: MONTH.reportRows.combined,
        from: '2026-11-23', to: '2027-01-03', salesPoints: ['Kioski', 'Tuvan kahvila'], error: null,
      },
      {
        name: 'raportti-34567.csv', kind: 'report', ok: true, rows: MONTH.reportRows.separate,
        from: '2026-11-26', to: '2027-01-03', salesPoints: ['Grilli'], error: null,
      },
    ]);
  });

  it('counts duplicates when the same report is dropped twice', () => {
    const once = resultOf(runBookkeeping(monthFiles(), S, SALES_POINTS));
    const twice = resultOf(
      runBookkeeping([...monthFiles(), file('raportti-12345-23456 (1).csv', MONTH.combined)], S, SALES_POINTS),
    );
    expect(twice.duplicates).toBe(MONTH.reportRows.combined);
    expect(twice.counts).toEqual(once.counts);
    expect(twice.current).toEqual(once.current);
    expect(twice.voucherNetCents).toBe(once.voucherNetCents);
    expect(twice.gate).toEqual({ open: true });
  });

  it('joins overlapping reports downloaded before and after 12 January 2027', () => {
    // A weekly settlement 29.12.–4.1.: the first report ends inside it, the second one starts before it.
    const all = ledger('12345', days(21, '2026-12-22'), { payoutEvery: 7 });
    const statement = file('tiliote-2027-01.csv', opCsv(payoutsIn('2027-01', all)));
    const upTo = all.filter((r) => r.bookingDate! <= '2027-01-02');
    const from = all.filter((r) => r.bookingDate! >= '2026-12-29');
    const run = (...reports: Uint8Array[]) =>
      runBookkeeping([statement, ...reports.map((b, i) => file(`r${i}.csv`, b))], S, SALES_POINTS);
    const whole = resultOf(run(mpCsv(all)));
    const mixed = run(mpCsv(upTo), mpCsv(from, { vipps: true }));
    expect(mixed.files.map((f) => f.error)).toEqual([null, null, null]);
    const r = resultOf(mixed);
    expect(r.duplicates).toBe(upTo.filter((x) => x.bookingDate! >= '2026-12-29').length);
    expect(r.duplicates).toBeGreaterThan(0);
    expect(r.gate).toEqual({ open: true });
    expect(r.counts).toEqual(whole.counts);
    expect(r.current).toEqual(whole.current);
    expect(r.voucherNetCents).toBe(whole.voucherNetCents);
    // The settlement has rows from both files, whose headers differ, so only the voucher attachment is not made.
    expect(whole.attachments!.map((a) => a.ok)).toEqual([true]);
    expect(r.attachments).toEqual([{ ok: false, salesPoint: '12345', error: texts.bookkeeping.errors.attachmentFormat }]);
  });

  it('marks a second statement as not used', () => {
    const second = opCsv([{ date: '01.11.2026', amount: '+5,00', payer: 'Testi' }]);
    const run = runBookkeeping([...monthFiles(), file('tiliote-2026-11.csv', second)], S, SALES_POINTS);
    expect(run.files[3]).toMatchObject({
      name: 'tiliote-2026-11.csv',
      kind: 'statement',
      ok: false,
      error: 'Vain yksi tiliote kerrallaan – poista toinen.',
    });
    expect(resultOf(run).statement.fileName).toBe('tiliote-2026-12.csv');
  });

  it('reports unknown files without failing the run', () => {
    const xlsx = Uint8Array.from({ length: 512 }, (_, i) => (i < 4 ? [0x50, 0x4b, 0x03, 0x04][i]! : (i * 7919) % 256));
    const other = new TextEncoder().encode('Nimi;Osoite;Puhelin\nTesti;Testikatu 1;000\n');
    const noMessage = mpCsv(ledger('12345', days(3, '2026-12-01')), { omit: ['Viesti'] });
    const run = runBookkeeping(
      [
        ...monthFiles(),
        file('raportti.xlsx', xlsx),
        file('tyhja.csv', new Uint8Array(0)),
        file('jasenet.csv', other),
        file('raportti-ilman-viestia.csv', noMessage),
      ],
      S,
      SALES_POINTS,
    );
    const [xlsxStatus, empty, members, report] = run.files.slice(3);
    for (const f of [xlsxStatus!, empty!, members!]) {
      expect(f.kind).toBe('unknown');
      expect(f.ok).toBe(false);
      expect(f.error).toMatch(/^Tuntematon tiedosto\. Odotettiin OP:n tiliotetta tai MobilePayn raporttia\. Puuttuvat sarakkeet: /);
    }
    expect(members!.error).toBe(
      'Tuntematon tiedosto. Odotettiin OP:n tiliotetta tai MobilePayn raporttia. Puuttuvat sarakkeet: ' +
        'Kirjauspäivä, Arvopäivä, Määrä EUROA, Laji, Selitys, Saaja/Maksaja, Saajan tilinumero ja pankin BIC, ' +
        'Viite, Viesti, Arkistointitunnus.',
    );
    expect(report).toMatchObject({
      kind: 'report',
      ok: false,
      error:
        'Raportista puuttuu Viesti-sarake, joten maksuja ei voi jakaa vakioviitteille. Lataa raportti uudelleen ' +
        'MobilePayn portaalista ja valitse latauksessa Henkilökohtaiset tiedot.',
    });
    const r = resultOf(run);
    expect(r.counts.ok).toBe(r.matches.length);
    expect(r.gate).toEqual({ open: true });
  });

  it('lists the missing columns of the kind that matched more of them', () => {
    for (const vipps of [{}, { vipps: true as const }]) {
      const almostReport = mpCsv([], { omit: ['Saldo', 'Tyyppi'], ...vipps });
      const run = runBookkeeping([file('raportti.csv', almostReport)], S, []);
      expect(run.files[0]!.error).toBe(
        'Tuntematon tiedosto. Odotettiin OP:n tiliotetta tai MobilePayn raporttia. Puuttuvat sarakkeet: Tyyppi, Saldo.',
      );
    }
  });

  it('keeps the outgoing Vipps MobilePay payment in the cleaned statement', () => {
    const r = resultOf(runBookkeeping(monthFiles(), S, SALES_POINTS));
    const kept = readCsv(r.cleaned!).records.filter((x) => x.fields[7] === VIPPS_INVOICE.ref);
    expect(kept).toHaveLength(1);
    expect(kept[0]!.fields.slice(0, 6)).toEqual(['20.12.2026', '20.12.2026', '-83,51', 'Tilisiirto', 'TILISIIRTO', 'VIPPS MOBILEPAY AS']);
  });

  it('opens the gate only when removed rows equal the voucher net', () => {
    const month = resultOf(runBookkeeping(monthFiles(), S, SALES_POINTS));
    const removed = sum(MONTH.rows.filter(isMobilePay).map((x) => parseCents(x.amount)!));
    expect(month.removedCents).toBe(removed);
    expect(month.voucherNetCents).toBe(removed);
    expect(month.gate).toEqual({ open: true });
    expect(month.previousYear).toEqual([]);

    // January 2027: a weekly settlement 29.12.–4.1. for 12345 and daily ones for 23456.
    const a = ledger('12345', days(35, '2026-12-22'), { payoutEvery: 7 });
    const b = ledger('23456', days(12, '2027-01-01'), { name: 'Kioski' });
    const rows = byDate([...payoutsIn('2027-01', a, b), { date: '10.01.2027', amount: '-40,00', payer: 'Kauppa Oy' }]);
    const january = resultOf(
      runBookkeeping(
        [file('tiliote-2027-01.csv', opCsv(rows)), file('raportti.csv', mpCsv([...a, ...b]))],
        S,
        SALES_POINTS,
      ),
    );
    expect(january.counts.ok).toBe(january.matches.length);
    expect(january.previousYear.map((t) => t.salesPoint)).toEqual(['12345']);
    const prevNet = january.previousYear[0]!.voucher.find((l) => l.label === 'Netto (siirtosaamisia vastaan)')!.debit;
    expect(prevNet).toBe(january.previousYear[0]!.totals.net);
    expect(prevNet).toBeGreaterThan(0);
    const januaryRemoved = sum(rows.filter(isMobilePay).map((x) => parseCents(x.amount)!));
    expect(january.removedCents).toBe(januaryRemoved);
    expect(january.voucherNetCents).toBe(januaryRemoved);
    expect(sum(january.current.map((t) => t.totals.net))).toBe(januaryRemoved - prevNet);
    expect(january.gate).toEqual({ open: true });
    expect(january.cleaned).not.toBeNull();
  });

  it('is not fooled by a report row whose type has the name of the bank line', () => {
    const a = ledger('12345', [{ ...day('2026-10-01', [10000, 3420]), extra: [{ type: 'Pankki', cents: 500 }] }]);
    const r = resultOf(
      runBookkeeping([file('tiliote.csv', opCsv(payoutsIn('2026-10', a))), file('raportti.csv', mpCsv(a))], S, []),
    );
    expect(r.current[0]!.voucher.map((l) => [l.label, l.bank ?? false])).toEqual([
      ['Pankki', true],
      ['MobilePay-palkkiot', false],
      ['Myynti', false],
      ['Pankki', false],
    ]);
    expect(r.voucherNetCents).toBe(r.removedCents);
    expect(r.gate).toEqual({ open: true });
  });

  it('closes the gate for a mid-period report start', () => {
    const a = ledger('12345', days(21, '2026-12-01'), { payoutEvery: 7 });
    const rows = payoutsIn('2026-12', a);
    const r = resultOf(
      runBookkeeping([file('tiliote.csv', opCsv(rows)), file('raportti.csv', mpCsv(a.slice(2)))], S, SALES_POINTS),
    );
    expect(r.counts).toEqual({ ok: 2, difference: 0, check: 0, missing: 0, incomplete: 1 });
    expect(r.cleaned).toBeNull();
    expect(r.gate.open).toBe(false);
    expect(reasonsOf(r)[0]).toBe(INCOMPLETE_12345);
    expect(reasonsOf(r)).toEqual([INCOMPLETE_12345]);
  });

  it('closes the gate for a missing report', () => {
    const b = ledger('23456', days(5, '2026-09-28'), { name: 'Kioski' });
    const missing: OpRow = {
      date: '01.10.2026', amount: '+57,40', ref: '2000 12345 00130 09262', payer: 'VIPPS MOBILEPAY AS,', explanation: 'VIITESIIRTO',
    };
    const rows = byDate([...payoutsIn('2026-10', b), missing]);
    const r = resultOf(runBookkeeping([file('tiliote.csv', opCsv(rows)), file('raportti.csv', mpCsv(b))], S, []));
    expect(r.counts.missing).toBe(1);
    expect(r.statement.removedRows).toBe(rows.length);
    expect(r.removedCents - r.voucherNetCents).toBe(5740);
    expect(r.cleaned).toBeNull();
    expect(reasonsOf(r)).toEqual([
      'Tiliotteella on myyntipaikan 12345 tilitys 30.9.2026, jota ei löydy raporteista. Lataa myyntipaikan 12345 raportti, joka kattaa tämän päivän.',
    ]);
  });

  it('closes the gate for a difference', () => {
    const a = ledger('12345', [day('2026-10-01', [10000, 3420])]);
    const r = resultOf(
      runBookkeeping([file('tiliote.csv', opCsv([opRow('12345', '2026-10-01', 13361)])), file('raportti.csv', mpCsv(a))], S, []),
    );
    expect(r.counts.difference).toBe(1);
    expect(r.cleaned).toBeNull();
    expect(reasonsOf(r)).toEqual([
      'Myyntipaikan Testi myyntipaikka (12345) tilityksen 1.10.2026 summa raportissa (133,60 €) ei vastaa tiliotetta (133,61 €). Selvitä ero ennen latausta.',
    ]);
  });

  it('closes the gate with the general message when the sums differ for another reason', () => {
    // The same payout twice on the statement: both rows match the one settlement, which is counted once.
    const a = ledger('12345', [day('2026-10-01', [10000, 3420])]);
    const row = opRow('12345', '2026-10-01', 13360);
    const r = resultOf(runBookkeeping([file('tiliote.csv', opCsv([row, row])), file('raportti.csv', mpCsv(a))], S, []));
    expect(r.counts).toEqual({ ok: 2, difference: 0, check: 0, missing: 0, incomplete: 0 });
    expect(r.removedCents).toBe(26720);
    expect(r.voucherNetCents).toBe(13360);
    expect(r.cleaned).toBeNull();
    expect(reasonsOf(r)).toEqual([
      'Tiliotteelta poistettavien MobilePay-rivien summa (267,20 €) ei vastaa tositerivien nettosummaa (133,60 €). ' +
        'Puhdistettua tiliotetta ja tositerivejä ei voi ladata.',
    ]);
  });

  it('falls back to the OP booking date when the pattern has no paiva group', () => {
    const settings: BookkeepingSettings = { ...S, referencePattern: '^0?2(?<myyntipaikka>\\d{8})001\\d{6}\\d$' };
    const b = ledger('23456', days(5, '2026-09-28'), { name: 'Kioski' });
    const missing: OpRow = {
      date: '01.10.2026', amount: '+57,40', ref: '2000 12345 00130 09262', payer: 'VIPPS MOBILEPAY AS', explanation: 'VIITESIIRTO',
    };
    const rows = byDate([...payoutsIn('2026-10', b), missing]);
    const r = resultOf(runBookkeeping([file('tiliote.csv', opCsv(rows)), file('raportti.csv', mpCsv(b))], settings, []));
    expect(reasonsOf(r)).toEqual([
      'Tiliotteella on myyntipaikan 12345 tilitys 1.10.2026, jota ei löydy raporteista. Lataa myyntipaikan 12345 raportti, joka kattaa tämän päivän.',
    ]);
  });

  it('keeps the gate open when the incomplete period is not on the statement', () => {
    const a = ledger('12345', days(21, '2026-11-24'), { payoutEvery: 7 });
    // Periods end 30.11. (incomplete in the report, booked 1.12.), 7.12. and 14.12.; the statement leaves out 1.12.
    const rows = payoutsIn('2026-12', a).filter((x) => x.date !== '01.12.2026');
    expect(rows).toHaveLength(2);
    const r = resultOf(
      runBookkeeping([file('tiliote.csv', opCsv(rows)), file('raportti.csv', mpCsv(a.slice(2)))], S, SALES_POINTS),
    );
    expect(r.counts).toEqual({ ok: 2, difference: 0, check: 0, missing: 0, incomplete: 0 });
    expect(r.incompleteNotices).toEqual([]);
    expect(r.gate).toEqual({ open: true });
    expect(r.cleaned).not.toBeNull();
  });

  it('handles a statement without MobilePay rows', () => {
    const bytes = opCsv(OTHER_ROWS);
    const r = resultOf(runBookkeeping([file('tiliote.csv', bytes), file('raportti.csv', MONTH.separate)], S, []));
    expect(r.statement.removedRows).toBe(0);
    expect(r.statement.keptRows).toBe(OTHER_ROWS.length);
    expect(r.counts).toEqual({ ok: 0, difference: 0, check: 0, missing: 0, incomplete: 0 });
    expect(r.removedCents).toBe(0);
    expect(r.voucherNetCents).toBe(0);
    expect(r.gate).toEqual({ open: true });
    expect(r.cleaned).toEqual(bytes);
  });

  it('says what is missing', () => {
    expect(runBookkeeping([], S, [])).toEqual({ files: [], result: null, notice: 'Lisää OP:n tiliote.' });

    const reportsOnly = runBookkeeping([file('raportti.csv', MONTH.combined)], S, []);
    expect(reportsOnly.result).toBeNull();
    expect(reportsOnly.notice).toBe('Lisää OP:n tiliote.');

    const broken = opCsv([{ date: 'eilen', amount: '+5,00' }]);
    const brokenRun = runBookkeeping([file('tiliote.csv', broken), file('raportti.csv', MONTH.combined)], S, []);
    expect(brokenRun.files[0]).toMatchObject({ kind: 'statement', ok: false });
    expect(brokenRun.files[0]!.error).toContain('rivi 2');
    expect(brokenRun.result).toBeNull();
    expect(brokenRun.notice).toBe('Lisää OP:n tiliote.');

    const statementOnly = runBookkeeping([file('tiliote.csv', MONTH.statement)], S, []);
    expect(statementOnly.notice).toBe('Lisää MobilePayn raportit.');
    expect(statementOnly.result).not.toBeNull();
    expect(statementOnly.result!.cleaned).toBeNull();

    expect(runBookkeeping(monthFiles(), S, []).notice).toBeNull();
  });

  it('flags a multi-month statement', () => {
    const rows = [{ date: '28.11.2026', amount: '+5,00', payer: 'Testi' }, ...OTHER_ROWS];
    const r = resultOf(runBookkeeping([file('tiliote.csv', opCsv(rows)), file('raportti.csv', MONTH.separate)], S, []));
    expect(r.statement).toMatchObject({ from: '2026-11-28', to: '2026-12-20', multiMonth: true });
  });
});

describe('attachments', () => {
  const attachmentRows = (bytes: Uint8Array) => {
    const parsed = parseReport('liite.csv', readCsv(bytes), S);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.value;
  };
  const okAttachment = (r: BookkeepingResult, sp: string) => {
    const a = r.attachments!.find((x) => x.salesPoint === sp)!;
    if (!a.ok) throw new Error(a.error);
    return a;
  };
  const amountOf = (rows: ReturnType<typeof attachmentRows>, ...types: string[]) =>
    sum(rows.filter((x) => types.includes(x.type)).map((x) => x.amountCents));

  it('builds one attachment per sales point whose sums match the voucher', () => {
    const r = resultOf(runBookkeeping(monthFiles(), S, SALES_POINTS));
    expect(r.gate).toEqual({ open: true });
    expect(r.attachments!.map((a) => a.salesPoint)).toEqual(['34567', '23456', '12345']);
    const all = [...r.current, ...r.previousYear];
    for (const sp of new Set(all.map((x) => x.salesPoint))) {
      const mine = all.filter((x) => x.salesPoint === sp);
      const totals = {
        sale: sum(mine.map((x) => x.totals.sale)),
        refund: sum(mine.map((x) => x.totals.refund)),
        fees: sum(mine.map((x) => x.totals.fees)),
        other: sum(mine.flatMap((x) => x.totals.other.map((o) => o.cents))),
      };
      const a = okAttachment(r, sp);
      expect(a.fileName).toBe(`MobilePay_${sp}_2026-12-01_2026-12-31.csv`);
      const rows = attachmentRows(a.bytes);
      expect(buildLedgers([rows]).ledgers.every((l) => l.ok)).toBe(true);
      const voucher = sum(
        mine
          .flatMap((x) => x.voucher)
          .filter((l) => l.label === 'Pankki' || l.label === 'Netto (siirtosaamisia vastaan)')
          .map((l) => l.debit - l.credit),
      );
      const nonPayout = rows.filter((x) => x.type !== 'payout');
      expect(sum(nonPayout.map((x) => x.amountCents))).toBe(voucher);
      const removed = sum(
        r.matches.filter((m) => m.row.kind === 'mobilepay' && m.period?.salesPoint === sp).map((m) => m.row.amountCents),
      );
      expect(amountOf(rows, 'payout')).toBe(-removed);
      expect(amountOf(rows, 'sale')).toBe(totals.sale);
      expect(amountOf(rows, 'refund')).toBe(totals.refund);
      expect(amountOf(rows, 'fees')).toBe(totals.fees);
      expect(sum(nonPayout.map((x) => x.amountCents)) - totals.sale - totals.refund - totals.fees).toBe(
        totals.other,
      );
    }
  });

  it('includes the previous-year rows of a cross-year settlement', () => {
    const a = ledger('12345', days(35, '2026-12-22'), { payoutEvery: 7 });
    const rows = payoutsIn('2027-01', a);
    const r = resultOf(
      runBookkeeping([file('tiliote-2027-01.csv', opCsv(rows)), file('raportti.csv', mpCsv(a))], S, SALES_POINTS),
    );
    expect(r.previousYear.map((t) => t.salesPoint)).toEqual(['12345']);
    expect(r.attachments).toHaveLength(1);
    const parsed = attachmentRows(okAttachment(r, '12345').bytes);
    expect(sum(parsed.filter((x) => x.type !== 'payout').map((x) => x.amountCents))).toBe(
      r.current[0]!.totals.net + r.previousYear[0]!.totals.net,
    );
  });

  it('keeps attachments aligned when failed and unknown files come first', () => {
    const other = new TextEncoder().encode('Nimi;Osoite;Puhelin\nTesti;Testikatu 1;000\n');
    const broken = mpCsv(ledger('12345', days(3, '2026-12-01')), { omit: ['Viesti'] });
    const r = resultOf(
      runBookkeeping(
        [file('tiliote-2026-12.csv', MONTH.statement), file('muu.csv', other), file('rikki.csv', broken), ...monthFiles().slice(1)],
        S,
        SALES_POINTS,
      ),
    );
    expect(r.gate).toEqual({ open: true });
    const all = [...r.current, ...r.previousYear];
    expect(r.attachments!.length).toBeGreaterThan(0);
    for (const att of r.attachments!) {
      const a = okAttachment(r, att.salesPoint);
      const rows = attachmentRows(a.bytes);
      expect(rows.every((x) => x.salesPoint === att.salesPoint)).toBe(true);
      const voucher = sum(
        all
          .filter((x) => x.salesPoint === att.salesPoint)
          .flatMap((x) => x.voucher)
          .filter((l) => l.label === 'Pankki' || l.label === 'Netto (siirtosaamisia vastaan)')
          .map((l) => l.debit - l.credit),
      );
      expect(sum(rows.filter((x) => x.type !== 'payout').map((x) => x.amountCents))).toBe(voucher);
    }
  });

  it('has no attachments while the gate is closed', () => {
    const a = ledger('12345', days(21, '2026-12-01'), { payoutEvery: 7 });
    const r = resultOf(
      runBookkeeping([file('tiliote.csv', opCsv(payoutsIn('2026-12', a))), file('raportti.csv', mpCsv(a.slice(2)))], S, SALES_POINTS),
    );
    expect(r.gate.open).toBe(false);
    expect(r.attachments).toBeNull();
  });

  it('reports the format error per sales point', () => {
    const a = ledger('12345', days(21, '2026-11-24'), { payoutEvery: 7 });
    const b = ledger('23456', days(21, '2026-11-24'), { name: 'Kioski', payoutEvery: 7 });
    // Split 12345 at a payout boundary: its settlements draw rows from both files, whose headers differ by quoting.
    const cut = a.findIndex((x) => x.type === 'Maksu suunniteltu' && x.bookingDate === '2026-12-07') + 1;
    const rows = byDate([...payoutsIn('2026-12', a, b)]);
    const r = resultOf(
      runBookkeeping(
        [
          file('tiliote.csv', opCsv(rows)),
          file('a1.csv', mpCsv(a.slice(0, cut))),
          file('a2.csv', mpCsv(a.slice(cut), { quoteAll: true })),
          file('b.csv', mpCsv(b)),
        ],
        S,
        SALES_POINTS,
      ),
    );
    expect(r.gate).toEqual({ open: true });
    const byPoint = new Map(r.attachments!.map((x) => [x.salesPoint, x]));
    expect(byPoint.get('12345')).toEqual({ ok: false, salesPoint: '12345', error: 'Raportit ovat eri muodossa. Lataa myyntipaikan raportti yhtenä tiedostona, niin liite voidaan muodostaa.' });
    expect(byPoint.get('23456')!.ok).toBe(true);
  });
});
