/** The language changes the texts of Maksuvalvonta and Perintä but no status, sum, match, decision or message to a payer. */
import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage, texts, type Language } from '../../texts';
import { ENGLISH_BOOKKEEPING, ledger, mpCsv } from '../bookkeeping/fixtures';
import { emptyData, type AppData } from '../data';
import { closeDebt, type Debt } from '../debts';
import { debtHints, debtNote, leftOutNote, linkDebts, noAmountNote, transferQuestion } from './debts';
import type { TaxEvent } from './events';
import { base, both, formsXlsx, matti, mpRows, op, paid, reg, registrant, taxEvent, taxOpCsv, X, Y } from './fixtures';
import { runTaxman, type TaxmanInput, type TaxmanRun } from './index';
import { suggestMapping, type FormMapping } from './mapping';
import type { MatchResult, RegistrantResult } from './match';
import { debtMessageValues, eventMessageValues, personMessageValues, renderMessage, unregisteredTsv } from './messages';
import { previewRegistrants, readRegistrationTable } from './registrations';
import { DEFAULT_COLLECTION, DEFAULT_REMINDER } from './settings';
import { emptyState } from './store';

afterEach(() => setLanguage('fi'));

function inBoth<T>(run: () => T): { fi: T; en: T } {
  const inLanguage = (language: Language) => {
    setLanguage(language);
    return run();
  };
  return { fi: inLanguage('fi'), en: inLanguage('en') };
}

/** The keys of the results that hold a text in the app's language. Whether there is one is a part of the result. */
const TEXT_KEYS = new Set(['reason', 'message', 'notReadyReason', 'error', 'coverageNote']);

/** A result as plain data, each text in the app's language replaced by a mark that it is there. */
function withoutTexts(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value, (key, v: unknown) => {
    if (v instanceof Map) return [...v];
    if (v instanceof Set) return [...v];
    return TEXT_KEYS.has(key) && typeof v === 'string' ? '(text)' : v;
  }));
}

const result = ({ notices, ...run }: TaxmanRun) => ({ ...(withoutTexts(run) as object), notices: notices.length });

/** Every text of the results, to see that the runs have some. */
function textsOf(value: unknown): string[] {
  const found: string[] = [];
  JSON.stringify(value, (key, v: unknown) => {
    if (TEXT_KEYS.has(key) && typeof v === 'string') found.push(v);
    return v;
  });
  return found;
}

/* ---------------------------------------------------------------- A whole run */

/** Registrants with a price category, so that amounts can differ. */
const priced = (rows: string[][]) => ({
  fileName: 'ilmo.xlsx',
  table: readRegistrationTable('ilmo.xlsx', formsXlsx(['Nimi', 'Sähköposti'], rows)),
  mapping: { roles: { Nimi: 'name1' as const, Sähköposti: 'email' as const }, prices: {}, pricesConfirmed: true, suggested: {} },
});

/** Every status, a suggestion of each kind, a resolved payment, a rejected one, and payments of events that were not chosen. */
const mixed = (): TaxmanInput => {
  const sale = (date: string, name: string, cents: number, message?: string) => ({ date, name, cents, message });
  const sales = [
    sale('2026-11-20', 'Matti Meikäläinen', 1500, '1834'),
    sale('2026-11-21', 'Liisa Virtanen', 2000),
    sale('2026-11-22', 'Ville Vajaa', 1000, '1834'),
    sale('2026-11-23', 'Lauri Liikaa', 1700, '1834'),
    sale('2026-11-24', 'Usko Useampi', 4500, '1834'),
    sale('2026-11-25', 'Tuntematon Maksaja', 1500, '1834'),
    sale('2026-11-26', 'Kaksi Viitettä', 1500, '1834 1847'),
    sale('2026-11-27', 'Muu Tapahtuma', 1500, '987'),
  ];
  const rows = ledger('12345', sales.map((s) => ({ date: s.date, sales: [{ cents: s.cents, ...(s.message ? { message: s.message } : {}) }] })))
    .map((r) => (r.type === 'Toteutunut' ? { ...r, name: sales.find((s) => s.date === r.bookingDate)!.name } : r));
  const statement = taxOpCsv([
    { date: '2026-11-22', amount: '15,00', payer: 'Tuomas Tupla', ref: '1834', archive: 'A1' },
    { date: '2026-11-23', amount: '15,00', payer: 'Tuomas Tupla', ref: '1834', archive: 'A2' },
    { date: '2026-11-24', amount: '15,00', payer: 'Sanna Selvitetty', ref: '1834', archive: 'A3' },
    { date: '2026-11-25', amount: '15,00', payer: 'Kalle Käytetty', ref: '1834', archive: 'A4' },
  ]);
  const Z = taxEvent({ reference: '987', name: 'Syysretki', status: 'checked' });
  return base({
    paymentFiles: [{ name: 'mp.csv', bytes: mpCsv(rows) }, { name: 'op.csv', bytes: statement }],
    registrations: {
      '1834': priced([
        ['Matti Meikäläinen', 'matti@example.com'],
        ['Ville Vajaa', 'ville@example.com'],
        ['Lauri Liikaa', 'lauri@example.com'],
        ['Usko Useampi', 'usko@example.com'],
        ['Tuomas Tupla', ''],
        ['Maija Maksamaton', 'maija@example.com'],
        ['Kaisa Käteinen', 'kaisa@example.com'],
        ['', 'nimeton@example.com'],
      ]),
      '1847': reg([['Liisa Virtanen']]),
    },
    allEvents: [X, Y, Z],
    knownRefs: new Set(['1834', '1847', '987']),
    used: [{ paymentId: 'op:A4', eventId: '987' }],
    state: {
      ...emptyState(),
      decisions: {
        '1834': [
          { type: 'resolveRegistrant', registrantId: 'kaisa@example.com', note: 'Maksettu (Perintä)' },
          { type: 'resolvePayment', paymentId: 'op:A3', note: 'Palautettu' },
        ],
      },
    },
  });
};

const RUNS: readonly (readonly [string, () => TaxmanInput])[] = [
  ['two events', () => base()],
  ['every status', mixed],
  ['no bank statement', () => base({ paymentFiles: [{ name: 'mp.csv', bytes: mpCsv(mpRows) }] })],
  ['no report', () => base({ paymentFiles: [{ name: 'op.csv', bytes: op }] })],
  ['no payment file', () => base({ paymentFiles: [] })],
  ['a file of an unknown kind', () => base({ paymentFiles: [{ name: 'x.csv', bytes: new TextEncoder().encode('a;b\n1;2\n') }] })],
  ['no registrations', () => base({ registrations: {} })],
  ['columns without roles', () => base({ registrations: { '1834': reg([['Matti Meikäläinen']], false) } })],
  ['one event chosen', () => base({ selected: [Y] })],
];

describe('a run in both languages', () => {
  it.each(RUNS)('gives the same results: %s', (_, input) => {
    const { fi, en } = inBoth(() => runTaxman(input()));
    expect(result(en)).toEqual(result(fi));
  });

  it('tells the same things in another language', () => {
    const { fi, en } = inBoth(() => runTaxman(mixed()));
    const statuses = new Set(fi.match!.events.flatMap((e) => e.registrants.map((r) => r.status)));
    expect([...statuses].sort()).toEqual(['double', 'multiple', 'over', 'paid', 'resolved', 'short', 'unpaid']);
    expect(fi.notices.length).toBeGreaterThan(1);
    expect(en.notices.filter((n) => fi.notices.includes(n))).toEqual([]);
    expect(textsOf(fi).length).toBeGreaterThan(3);
    expect(textsOf(en).filter((t) => textsOf(fi).includes(t))).toEqual([]);
  });

  it('keeps a stored note as it was written', () => {
    const { fi, en } = inBoth(() => runTaxman(mixed()).match!.events[0]!);
    for (const event of [fi, en]) {
      expect(event.registrants.find((r) => r.status === 'resolved')!.note).toBe('Maksettu (Perintä)');
      expect(event.resolvedPayments.map((p) => p.note)).toEqual(['Palautettu']);
    }
  });

  it('gives the same results from a report in English', () => {
    const finnish = runTaxman(base());
    const report = [{ name: 'mp.csv', bytes: mpCsv(mpRows, { english: true }) }, { name: 'op.csv', bytes: op }];
    const taxman = { ...base().taxman, customerNameColumn: 'Customer name', paymentIdColumn: 'PSP reference' };
    const { fi, en } = inBoth(() => runTaxman(base({ paymentFiles: report, bookkeeping: ENGLISH_BOOKKEEPING, taxman })));
    expect(result(fi)).toEqual(result(finnish));
    expect(result(en)).toEqual(result(finnish));
    expect(finnish.match!.events[0]!.totals.receivedCents).toBe(3000);
  });
});

/* ---------------------------------------------------------------- Reasons, notes about the form */

type ReasonKey = keyof typeof texts.taxman.reasons;

const liisa = registrant({ id: 'liisa', row: 3, displayName: 'Liisa Virtanen' });
const trip = { ...Y, id: 'trip' };
const later = paid('2027-11-05');
const byLiisa = paid('2027-11-05', { payerName: 'Liisa Virtanen' });
const early = paid('2027-10-31');

/** One payment that is only suggested, for each reason of the matching. */
const REASONS: readonly (readonly [ReasonKey, () => MatchResult])[] = [
  ['openEvent', () => both(later, { e26Status: 'unchecked', selected: ['e27'] })],
  ['during', () => both(byLiisa, { registrants: { e26: [liisa] } })],
  ['otherReference', () => both(byLiisa, { selected: ['e27', 'trip'], others: [trip], registrants: { trip: [liisa] } })],
  ['directLinks', () => both(later, { directRefs: ['1834'] })],
  ['otherSalesPoint', () => both(paid('2027-11-05', { salesPoint: '34567' }), {
    selected: ['e27'], referencePoints: { '1834': ['12345', '34567'] },
  })],
  ['linked', () => both(early, {
    e26Status: 'unchecked', selected: ['e26'], decisions: { e27: [{ type: 'assign', paymentId: early.id, registrantId: 'matti' }] },
  })],
  ['tie', () => both(later, { selected: ['e27'], registrants: { e27: [matti, { ...matti, id: 'matti-2', row: 3 }] } })],
];

/** The start of a reason: the text up to the name of the event in it. */
function startOf(key: ReasonKey): string {
  const text = texts.taxman.reasons[key];
  return typeof text === 'string' ? text : text('#').split('#')[0]!;
}

describe('the reasons', () => {
  it.each(REASONS)('decide the same in both languages: %s', (key, match) => {
    const { fi, en } = inBoth(match);
    const start = inBoth(() => startOf(key));
    expect(withoutTexts(en)).toEqual(withoutTexts(fi));
    expect(textsOf(fi)).toEqual([expect.stringContaining(start.fi)]);
    expect(textsOf(en)).toEqual([expect.stringContaining(start.en)]);
  });
});

describe('the registrants', () => {
  it('are the same with as many warnings', () => {
    const sheet = { header: ['Nimi', 'Sähköposti', 'Lippu'], rows: [
      ['Matti Meikäläinen', 'matti@example.com', 'Jäsen'],
      ['Matti Meikäläinen', 'matti@example.com', 'Muu'],
      ['', 'nimeton@example.com', ''],
    ] };
    const mapping: FormMapping = {
      roles: { Nimi: 'name1', Sähköposti: 'email', Lippu: 'price' }, prices: { Lippu: { Jäsen: 1700 } }, pricesConfirmed: true, suggested: {},
    };
    const { fi, en } = inBoth(() => {
      const built = previewRegistrants(sheet, mapping, taxEvent({ pricesCents: [1500, 2000] }));
      if (!built.ready) throw new Error(built.reason);
      return built;
    });
    expect(en.registrants).toEqual(fi.registrants);
    expect(fi.warnings).toHaveLength(5);
    expect(en.warnings).toHaveLength(5);
    expect(en.warnings.filter((w) => fi.warnings.includes(w))).toEqual([]);
  });
});

describe('the suggested mapping', () => {
  const sheet = {
    header: ['Nimi', 'Sähköposti', 'Sähköposti2'],
    rows: [['Matti Meikäläinen', 'anonymous', 'matti@example.com']],
  };
  const templates = [{ name: 'Lomakepohja', roles: { Nimi: 'name1' as const, Sähköposti2: 'email' as const } }];

  it.each([['no template', []], ['a template', templates]] as const)('is the same in both languages: %s', (_, list) => {
    const { fi, en } = inBoth(() => suggestMapping(sheet, X, list));
    expect({ ...en, notes: en.notes.length, formNotes: en.formNotes.length })
      .toEqual({ ...fi, notes: fi.notes.length, formNotes: fi.formNotes.length });
  });

  it('tells the note about the template apart from those about the form', () => {
    const { fi, en } = inBoth(() => suggestMapping(sheet, X, templates));
    for (const s of [fi, en]) {
      expect(s.templateName).toBe('Lomakepohja');
      expect(s.notes).toEqual([expect.stringContaining('Lomakepohja'), ...s.formNotes]);
      expect(s.formNotes.join()).not.toContain('Lomakepohja');
    }
  });
});

/* ---------------------------------------------------------------- Messages to the payers */

const org = { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: 'OKOYFIHH' };
const event: TaxEvent = taxEvent({ linkUrl: 'https://example.com/maksu' });
const debt: Debt = {
  id: 'd1', eventId: '1834', registrantId: 'maija@example.com', name: 'Maija Maksamaton', email: 'maija@example.com',
  amountCents: 1500, note: 'Lupasi maksaa', created: '2026-12-10', contacts: [{ date: '2026-12-11', type: 'reminder' }],
};

describe('what goes to the payers', () => {
  it('is the same in both languages', () => {
    const { fi, en } = inBoth(() => {
      const unpaid = runTaxman(mixed()).match!.events[0]!.registrants.filter((r) => r.status === 'unpaid' || r.status === 'short');
      return [DEFAULT_REMINDER, DEFAULT_COLLECTION].flatMap((template) => [
        ...unpaid.map((r) => renderMessage(template, personMessageValues(event, org, r))),
        renderMessage(template, debtMessageValues(event, org, debt)),
        // The message for everybody: no name, and every price of the event.
        renderMessage(template, eventMessageValues({ ...event, pricesCents: [1500, 2000] }, org)),
      ]);
    });
    expect(fi.length).toBeGreaterThan(4);
    expect(fi[0]).toContain('Esimerkkiyhdistys ry');
    expect(fi.filter((m) => m.includes('15,00 € / 20,00 €'))).toHaveLength(2);
    expect(en).toEqual(fi);
  });
});

describe('the list for the clipboard', () => {
  it('has its header in the language of the app and the same rows', () => {
    const payments = [paid('2026-11-20'), paid('2026-11-21', { payerName: 'Liisa Virtanen', texts: ['1834', 'juhlat'] })];
    const { fi, en } = inBoth(() => unregisteredTsv(payments).split('\n'));
    expect(fi[0]).toBe('Nimi\tSumma\tPäivä\tKanava\tViesti');
    expect(en[0]).toBe('Name\tAmount\tDate\tChannel\tMessage');
    expect(fi).toHaveLength(3);
    expect(en.slice(1)).toEqual(fi.slice(1));
  });

  it('names a bank transfer in the language of the app', () => {
    const { fi, en } = inBoth(() => unregisteredTsv([paid('2026-11-20', { channel: 'transfer' })]).split('\n')[1]!.split('\t')[3]);
    expect([fi, en]).toEqual(['Tilisiirto', 'Bank transfer']);
  });
});

/* ---------------------------------------------------------------- Perintä */

describe('closing a case', () => {
  const data: AppData = {
    ...emptyData(),
    events: [{ id: '1834', reference: '1834', name: 'Pikkujoulut', start: '2026-11-01', due: '2026-12-01', status: 'unchecked' }],
    debts: [debt, { ...debt, id: 'd2', registrantId: 'toinen@example.com' }],
    taxman: { ...emptyState(), decisions: { '1834': [{ type: 'resolveRegistrant', registrantId: 'kaisa@example.com', note: 'Luovuttu saatavasta' }] } },
  };
  const notes = (d: AppData) => d.taxman.decisions['1834']!.map((x) => (x.type === 'resolveRegistrant' ? x.note : null));
  const withoutNew = (d: AppData) => ({
    ...d,
    taxman: { ...d.taxman, decisions: { '1834': d.taxman.decisions['1834']!.map((x, i) => (i === 0 ? x : { ...x, note: '' })) } },
  });

  it.each([
    ['paid', 'Maksettu (Perintä)', 'Paid (Collection)'],
    ['waived', 'Luovuttu saatavasta', 'Waived'],
  ] as const)('changes only the new note: %s', (reason, finnish, english) => {
    const { fi, en } = inBoth(() => closeDebt(data, 'd1', reason, 'maija@example.com'));
    // The earlier note stays as it was saved.
    expect(notes(fi)).toEqual(['Luovuttu saatavasta', finnish]);
    expect(notes(en)).toEqual(['Luovuttu saatavasta', english]);
    expect(withoutNew(en)).toEqual(withoutNew(fi));
    expect(en.debts.map((d) => d.id)).toEqual(['d2']);
  });

  it('does not mark the person again when the first note is in the other language', () => {
    setLanguage('fi');
    const first = closeDebt(data, 'd1', 'paid', 'maija@example.com');
    setLanguage('en');
    const again = closeDebt({ ...first, debts: [debt] }, 'd1', 'paid', 'maija@example.com');
    expect(notes(again)).toEqual(['Luovuttu saatavasta', 'Maksettu (Perintä)']);
  });
});

describe('the counts in English', () => {
  const person = (id: string, status: RegistrantResult['status'], expectedCents: number | null = 1500): RegistrantResult => ({
    registrant: registrant({ id, displayName: `Testi ${id}`, email: `${id}@example.com`, expectedCents }),
    payments: [], paidCents: status === 'paid' ? 1500 : 0, status, message: null, note: null,
  });
  const caseOf = (id: string): Debt => ({ ...debt, id: `d-${id}`, registrantId: `${id}`, name: `Testi ${id}`, email: `${id}@example.com` });
  const hints = (paidIds: readonly string[], missing: readonly string[]) => {
    const people = paidIds.map((id) => person(id, 'paid'));
    const links = linkDebts([...paidIds, ...missing].map(caseOf), '1834', people.map((r) => r.registrant));
    const match = runTaxman(base()).match!.events[0]!;
    return debtHints({ ...match, registrants: people }, links);
  };

  it('are one or many', () => {
    setLanguage('en');
    expect(hints(['a'], ['x'])).toEqual([
      '1 person who has paid still has an open collection case.',
      '1 collection case is not found in the registrations. Check it in Collection.',
    ]);
    expect(hints(['a', 'b'], ['x', 'y'])).toEqual([
      '2 people who have paid still have an open collection case.',
      '2 collection cases are not found in the registrations. Check them in Collection.',
    ]);
    expect(hints([], [])).toEqual([]);
    expect([0, 1, 2].map(leftOutNote)).toEqual([
      '',
      ' 1 unpaid or underpaid registrant is not in Collection. The details of this person are not kept.',
      ' 2 unpaid or underpaid registrants are not in Collection. Their details are not kept.',
    ]);
    expect([0, 1, 2].map(noAmountNote)).toEqual([
      '',
      ' 1 registrant has no amount and was not moved.',
      ' 2 registrants have no amount and were not moved.',
    ]);
    const question = (suggestions: number) => transferQuestion({ hasStatement: true, hasReport: true, suggestions });
    expect(question(0)).toBeNull();
    expect(question(1)).toBe('The event has 1 suggestion to confirm, so someone on the list may have paid already. Move to Collection anyway?');
    expect(question(2)).toBe('The event has 2 suggestions to confirm, so someone on the list may have paid already. Move to Collection anyway?');
  });

  it('tell about the case in the note of a row', () => {
    setLanguage('en');
    expect(debtNote(person('a', 'unpaid'), debt)).toBe('In Collection · 15,00 € · last contact 11.12.2026');
    expect(debtNote(person('a', 'unpaid'), { ...debt, contacts: [] })).toBe('In Collection · 15,00 € · no contact');
    expect(debtNote(person('a', 'paid'), debt)).toBe('The collection case is still open.');
  });
});
