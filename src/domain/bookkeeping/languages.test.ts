/** The language changes the texts of Kirjanpito but no sum, gate or file; and a report in English is read like a Finnish one. */
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage, type Language } from '../../texts';
import { readCsv } from './csv';
import { ENGLISH_BOOKKEEPING, ledger, mobilePayRef, mpCsv, opCsv, type LedgerDay, type MpRow, type OpRow } from './fixtures';
import { runBookkeeping, type BookkeepingResult, type InputFile } from './index';
import { parseReport } from './report';
import { DEFAULT_BOOKKEEPING, type BookkeepingSettings } from './settings';
import { parseCents } from './values';

/* ---------------------------------------------------------------- Helpers */

const file = (name: string, bytes: Uint8Array): InputFile => ({ name, bytes });

const plusDays = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** The statement: every payout of the reports booked the next day, `extraCents` more on the first one, and another row. */
function statementOf(month: string, reports: readonly MpRow[][], extraCents = 0): Uint8Array {
  const rows: OpRow[] = reports
    .flat()
    .filter((r) => r.type === 'Maksu suunniteltu' && plusDays(r.bookingDate!, 1).startsWith(month))
    .map((r, i) => {
      const cents = -parseCents(r.amount!)! + (i === 0 ? extraCents : 0);
      return {
        date: plusDays(r.bookingDate!, 1).split('-').reverse().join('.'),
        amount: `+${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`,
        ref: mobilePayRef(r.shortNumber!, r.bookingDate!).bank,
        payer: 'VIPPS MOBILEPAY AS',
        explanation: 'VIITESIIRTO',
      };
    });
  const [year, mm] = month.split('-');
  return opCsv([...rows, { date: `20.${mm}.${year}`, amount: '-12,00', payer: 'Kauppa Oy' }]);
}

const days = (n: number, from: string): LedgerDay[] =>
  Array.from({ length: n }, (_, i) => ({
    date: plusDays(from, i),
    sales: [{ cents: 1000 + i * 10, message: '1834' }, { cents: 500, message: 'Kahvi' }],
    ...(i % 5 === 4 ? { refunds: [200] } : {}),
    ...(i === 2 ? { extra: [{ type: 'Korjaus', cents: 50 }, { type: 'Jotain uutta', cents: 70 }] } : {}),
  }));

interface Month {
  readonly statement: Uint8Array;
  readonly reports: readonly MpRow[][];
}

const month = (yyyyMm: string, reports: readonly MpRow[][], extraCents = 0): Month => ({
  statement: statementOf(yyyyMm, reports, extraCents),
  reports,
});

const OPEN = month('2026-10', [
  ledger('12345', days(12, '2026-10-01')),
  ledger('23456', days(14, '2026-10-01'), { name: 'Kioski', payoutEvery: 7 }),
]);
const DIFFERENT = month('2026-10', OPEN.reports, 1);
/** The report of 23456 begins on the third day of its first settlement period. */
const LATE_START = month('2026-10', [OPEN.reports[0]!, OPEN.reports[1]!.filter((r) => r.bookingDate! >= '2026-10-03')]);
const JANUARY = month('2027-01', [ledger('12345', days(14, '2026-12-29'), { payoutEvery: 7 })]);

const MONTHS: readonly (readonly [string, Month, boolean])[] = [
  ['an open month', OPEN, true],
  ['a month with an error', DIFFERENT, false],
  ['a month whose report starts in the middle of a settlement period', LATE_START, false],
  ['a January with the previous year', JANUARY, true],
];

function run(m: Month, language: Language, settings: BookkeepingSettings = DEFAULT_BOOKKEEPING, english?: true): BookkeepingResult {
  setLanguage(language);
  const files = [file('tiliote.csv', m.statement), ...m.reports.map((r, i) => file(`raportti-${i}.csv`, mpCsv(r, english ? { english } : {})))];
  const { result } = runBookkeeping(files, settings, []);
  if (!result) throw new Error('There is no result.');
  return result;
}

/** Everything that decides or states a sum. `other` has the file's own row types, so it is left out for an English report. */
const figures = (r: BookkeepingResult, other = true) => ({
  open: r.gate.open,
  removedCents: r.removedCents,
  voucherNetCents: r.voucherNetCents,
  counts: r.counts,
  matches: r.matches.map(({ status, differenceCents }) => ({ status, differenceCents })),
  salesPoints: [r.current, r.previousYear].map((list) =>
    list.map((t) => ({
      salesPoint: t.salesPoint,
      totals: { ...t.totals, other: other ? t.totals.other : t.totals.other.map((o) => o.cents) },
      references: t.references,
      noReference: t.noReference,
      refunds: t.refunds,
      settlements: t.settlements,
      voucher: t.voucher.map(({ debit, credit, bank }) => ({ debit, credit, bank })),
    })),
  ),
});

const errorOf = (bytes: Uint8Array, settings: BookkeepingSettings, language: Language) => {
  setLanguage(language);
  const [status] = runBookkeeping([file('raportti.csv', bytes)], settings, []).files;
  expect(status!.ok).toBe(false);
  return status!.error;
};

afterEach(() => setLanguage('fi'));

/* ------------------------------------------------------------------ Tests */

describe('the language of the app', () => {
  it.each(MONTHS)('leaves the sums and the gate of %s as they are', (_, m, open) => {
    const finnish = run(m, 'fi');
    const english = run(m, 'en');
    expect(finnish.gate.open).toBe(open);
    expect(figures(english)).toEqual(figures(finnish));
    // The texts did change, so the two runs were not in the same language.
    expect(english.current[0]!.voucher[0]!.label).not.toBe(finnish.current[0]!.voucher[0]!.label);
  });

  it('has the previous year in the January', () => expect(run(JANUARY, 'en').previousYear).toHaveLength(1));

  it('has an incomplete settlement in the month whose report starts late', () => {
    expect(run(LATE_START, 'en').counts).toMatchObject({ incomplete: 1, missing: 0 });
  });

  it.each(MONTHS)('leaves the files of %s as they are', (_, m, open) => {
    const finnish = run(m, 'fi');
    const english = run(m, 'en');
    expect(finnish.cleaned !== null).toBe(open);
    expect(finnish.attachments?.length ?? 0).toBe(open ? m.reports.length : 0);
    expect(english.cleaned).toEqual(finnish.cleaned);
    expect(english.cleanedFileName).toBe(finnish.cleanedFileName);
    expect(english.attachments).toEqual(finnish.attachments);
    expect(finnish.attachments?.every((a) => a.ok) ?? true).toBe(true);
  });

  it('gives the reason for a closed gate in the chosen language', () => {
    const { gate } = run(DIFFERENT, 'en');
    expect(gate.open ? [] : gate.reasons).toEqual([
      'For sales point Testi myyntipaikka (12345), the amount of the settlement of 1.10.2026 in the report (14,40 €) does not match the bank statement (14,41 €). Find out why before you download.',
    ]);
  });

  it.each(['fi', 'en'] as const)('marks only the error that lists missing columns, in %s', (language) => {
    setLanguage(language);
    const statement = OPEN.statement;
    const unreadable = { name: 'rikki.csv', get bytes(): Uint8Array { throw new Error('broken'); } };
    const { files } = runBookkeeping(
      [
        file('muu.csv', new TextEncoder().encode('Nimi;Osoite\nTesti;Testikatu 1\n')),
        unreadable,
        file('tiliote.csv', statement),
        file('toinen.csv', statement),
        file('raportti.csv', mpCsv(OPEN.reports[0]!, { omit: ['Viesti'] })),
      ],
      DEFAULT_BOOKKEEPING,
      [],
    );
    expect(files.map((f) => [f.name, f.ok, f.missingColumns ?? false])).toEqual([
      ['muu.csv', false, true],
      ['rikki.csv', false, false],
      ['tiliote.csv', true, false],
      ['toinen.csv', false, false],
      ['raportti.csv', false, false],
    ]);
  });

  it.each(['fi', 'en'] as const)('gives a reason once even when two rows have it, in %s', (language) => {
    const row = { amount: '+5,00', payer: 'VIPPS MOBILEPAY AS', explanation: 'VIITESIIRTO' };
    const missing = (sp: string) => ({ ...row, date: '10.10.2026', ref: mobilePayRef(sp, '2026-10-09').bank });
    const rows = [missing('12345'), { ...missing('12345'), amount: '+6,00' }, missing('23456')];
    const { counts, gate } = run({ statement: opCsv(rows), reports: [] }, language);
    expect(counts.missing).toBe(3);
    expect(gate.open ? [] : gate.reasons).toHaveLength(2);
  });

  it('names the voucher lines in the chosen language, but the row types as in the file', () => {
    const lines = run(JANUARY, 'en');
    const labels = (list: BookkeepingResult['current']) => list[0]!.voucher.map((l) => l.label);
    expect(lines.current[0]!.voucher[0]).toMatchObject({ label: 'Bank', bank: true });
    expect(lines.previousYear[0]!.voucher[0]).toMatchObject({ label: 'Net (against accrued receivables)', bank: true });
    expect(labels(lines.current)).toEqual([
      'Bank',
      'MobilePay fees',
      'Sales, reference 1834',
      'Sales without a reference',
      'Hyvitys 2.1.2027',
      'Hyvitys 7.1.2027',
    ]);
    expect(labels(lines.previousYear)).toEqual([
      'Net (against accrued receivables)',
      'MobilePay fees',
      'Sales, reference 1834',
      'Sales without a reference',
      'Korjaus',
      'Jotain uutta',
    ]);
  });
});

describe('a report in English', () => {
  it.each(MONTHS)('is read like the Finnish one: %s', (_, m) => {
    const english = run(m, 'fi', ENGLISH_BOOKKEEPING, true);
    expect(figures(english, false)).toEqual(figures(run(m, 'fi'), false));
  });

  it('is unknown to the default settings, and the error has the names that they expect', () => {
    const bytes = mpCsv(OPEN.reports[0]!, { english: true });
    // None of its columns is known, so it is as far from a statement as from a report, and the statement's are listed.
    const error = errorOf(bytes, DEFAULT_BOOKKEEPING, 'en');
    expect(error).toMatch(/^Unknown file/);
    expect(error).toContain('Kirjauspäivä, Arvopäivä');
    expect(error).toMatch(/For a MobilePay report in English, change the names under MobilePay report in Settings → Bookkeeping\.$/);
    // One known column is enough for the report's.
    const { mpColumns } = DEFAULT_BOOKKEEPING;
    const oneSet = { ...DEFAULT_BOOKKEEPING, mpColumns: { ...mpColumns, shortNumber: ENGLISH_BOOKKEEPING.mpColumns.shortNumber } };
    expect(errorOf(bytes, oneSet, 'en')).toMatch(/^Unknown file.* Myyntipaikka, Kirjauspäivä, Tyyppi, /);
  });

  /** The guides tell this in "A settlement is not in the reports" and "Files in English". */
  it.each([
    ['every row type', DEFAULT_BOOKKEEPING.types],
    ['the row type of the settlement', { ...ENGLISH_BOOKKEEPING.types, payout: DEFAULT_BOOKKEEPING.types.payout }],
  ])('is read, but its settlements are not found, when %s is left in Finnish', (_, types) => {
    const settings = { ...ENGLISH_BOOKKEEPING, types };
    const { matches, counts, gate, unpaid } = run(OPEN, 'en', settings, true);
    expect(counts).toEqual({ ok: 0, difference: 0, check: 0, missing: matches.length, incomplete: 0 });
    expect(matches.length).toBeGreaterThan(0);
    expect(gate.open).toBe(false);
    // All the rows of a report are then shown as not settled yet.
    expect(unpaid.map((p) => p.rows.length)).toEqual(OPEN.reports.map((r) => r.length));
    const report = file('raportti.csv', mpCsv(OPEN.reports[0]!, { english: true }));
    expect(runBookkeeping([report], settings, []).files[0]).toMatchObject({ kind: 'report', ok: true, error: null });
  });

  describe('without a known settlement row', () => {
    const NO_PAYOUT_TYPE = { ...ENGLISH_BOOKKEEPING, types: { ...ENGLISH_BOOKKEEPING.types, payout: DEFAULT_BOOKKEEPING.types.payout } };
    const NO_TYPES = { ...ENGLISH_BOOKKEEPING, types: DEFAULT_BOOKKEEPING.types };
    const sale = { sales: [{ cents: 1000 }], refunds: [200] };
    const settled = ledger('12345', [{ date: '2026-10-01', ...sale }, { date: '2026-10-02', ...sale }]);
    const unsettled = ledger('12345', [{ date: '2026-10-01', ...sale }], { payoutEvery: 2 });
    const noteOf = (rows: MpRow[], settings: BookkeepingSettings, language: Language = 'en') => {
      setLanguage(language);
      const [status] = runBookkeeping([file('raportti.csv', mpCsv(rows, { english: true }))], settings, []).files;
      expect(status).toMatchObject({ kind: 'report', ok: true, error: null });
      return status!.typesNote ?? null;
    };

    it('names every row type once when none of them is in the settings', () => {
      expect(noteOf(settled, NO_TYPES)).toBe(
        'No settlements were found in the report. Row type missing from the settings: Capture, Refund, Fees retained, Payout scheduled. ' +
          'If the report is in English or MobilePay has renamed a row type, enter the names in Settings → Bookkeeping → Row types (MobilePay report).',
      );
    });

    it('names only the row type of the settlement when the others are in the settings', () => {
      expect(noteOf(settled, NO_PAYOUT_TYPE, 'fi')).toBe(
        'Raportista ei löytynyt tilityksiä. Asetuksista puuttuu rivityyppi: Payout scheduled. ' +
          'Jos raportti on englanniksi tai MobilePay on nimennyt rivityypin uudelleen, kirjoita nimet kohtaan Asetukset → Kirjanpito → Rivityypit.',
      );
    });

    it('is not remarked on when nothing has been settled yet and every row type is known', () => {
      expect(noteOf(unsettled, ENGLISH_BOOKKEEPING)).toBeNull();
    });

    it('is not remarked on when the report has no rows', () => {
      expect(noteOf([], NO_TYPES)).toBeNull();
    });

    it('is not remarked on for a blank row type, which has no name to give', () => {
      expect(noteOf(unsettled.map((r) => ({ ...r, type: '' })), ENGLISH_BOOKKEEPING)).toBeNull();
    });

    it('leaves an unknown row type to the reconciliation when the report has a known settlement', () => {
      const extra = [{ type: 'Jotain uutta', cents: 70 }];
      expect(noteOf(ledger('12345', [{ date: '2026-10-01', ...sale, extra }]), ENGLISH_BOOKKEEPING)).toBeNull();
    });

    it('gives the note only to the report it is about', () => {
      setLanguage('en');
      const files = [file('suomi.csv', mpCsv(settled)), file('tilitys.csv', mpCsv(settled.map((r) => (r.type === 'Maksu suunniteltu' ? { ...r, type: 'Payout scheduled' } : r))))];
      expect(runBookkeeping(files, DEFAULT_BOOKKEEPING, []).files.map((f) => f.typesNote !== undefined)).toEqual([false, true]);
    });
  });

  it('leaves the name and the phone of the customer out of the key', () => {
    const bytes = mpCsv(OPEN.reports[0]!, { english: true });
    expect(new TextDecoder().decode(bytes)).toMatch(/Testi Asiakas.*\+358/);
    const parsed = parseReport('raportti.csv', readCsv(bytes), ENGLISH_BOOKKEEPING);
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.value.length).toBeGreaterThan(0);
    expect(parsed.value.filter((r) => /Testi Asiakas|\+358/.test(r.key))).toEqual([]);
  });

  it('is told to be without the message column by the name in the settings', () => {
    expect(errorOf(mpCsv(OPEN.reports[0]!, { omit: ['Viesti'] }), DEFAULT_BOOKKEEPING, 'fi')).toBe(
      'Raportista puuttuu Viesti-sarake, joten maksuja ei voi jakaa vakioviitteille. Lataa raportti uudelleen ' +
        'MobilePayn portaalista ja valitse latauksessa Henkilökohtaiset tiedot.',
    );
    const english = errorOf(mpCsv(OPEN.reports[0]!, { english: true, omit: ['Message'] }), ENGLISH_BOOKKEEPING, 'en');
    expect(english).toContain('Message');
    expect(english).toContain('Personal information (Henkilökohtaiset tiedot)');
    expect(english).toMatch(/If the column has another name in your report, change the name in the settings\.$/);
  });
});
