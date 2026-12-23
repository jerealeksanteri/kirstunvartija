import { describe, expect, it } from 'vitest';
import { formsCsv, formsXlsx, payment } from './fixtures';
import type { TaxEvent } from './events';
import type { FormMapping } from './mapping';
import { matchEvents } from './match';
import { buildRegistrants, previewRegistrants, readRegistrationTable } from './registrations';
import type { Sheet } from './xlsx';

const ev = (pricesCents: number[]): TaxEvent => ({
  id: '1234', reference: '1234', name: 'Sitsit', title: 'Sitsit', label: 'Sitsit (viite 1234)', pricesCents, start: '2026-01-01', due: '2026-02-01',
  salesPoints: ['12345'], linkUrl: null, status: 'unchecked',
  selectable: true, blockedReason: null,
});
const map = (roles: FormMapping['roles'], prices: FormMapping['prices'] = {}, pricesConfirmed = true): FormMapping => ({
  roles, prices, pricesConfirmed, suggested: {},
});
const ok = (r: ReturnType<typeof buildRegistrants>) => {
  if (!r.ready) throw new Error(r.reason);
  return r;
};

describe('buildRegistrants', () => {
  it('combines name columns into one source, order-free', () => {
    const a: Sheet = { header: ['Etunimi', 'Sukunimi'], rows: [['Matti', 'Meikäläinen']] };
    const r = ok(buildRegistrants(a, map({ Etunimi: 'name2', Sukunimi: 'name2' }), ev([1500])));
    const b: Sheet = { header: ['Sukunimi', 'Etunimi'], rows: [['Meikäläinen', 'Matti']] };
    const r2 = ok(buildRegistrants(b, map({ Etunimi: 'name2', Sukunimi: 'name2' }), ev([1500])));
    expect(r.registrants[0]!.nameSources).toEqual([['matti', 'meikalainen']]);
    expect(r2.registrants[0]!.nameSources).toEqual(r.registrants[0]!.nameSources);
    expect(r.registrants[0]!.displayName).toBe('Matti Meikäläinen');
    expect(r.registrants[0]!.expectedCents).toBe(1500);
  });

  it('keeps two name sources and payer names', () => {
    const s: Sheet = { header: ['Nimi', 'Etunimi', 'Sukunimi', 'Maksaja'], rows: [['Testi Asiakas', 'Matti', 'Meikäläinen', 'Maija Maksaja']] };
    const r = ok(buildRegistrants(s, map({ Nimi: 'name1', Etunimi: 'name2', Sukunimi: 'name2', Maksaja: 'payerName' }), ev([1500])));
    expect(r.registrants[0]!.nameSources).toEqual([['asiakas', 'testi'], ['matti', 'meikalainen']]);
    expect(r.registrants[0]!.displayName).toBe('Testi Asiakas');
    expect(r.registrants[0]!.payerSources).toEqual([['maija', 'maksaja']]);
  });

  it('derives ids and warns about duplicate e-mails', () => {
    const s: Sheet = {
      header: ['ID', 'Sähköposti', 'Nimi'],
      rows: [['1', 'Matti@Example.com', 'A A'], ['7', 'anonymous', 'B B'], ['', '', 'Matti Meikäläinen'], ['4', 'matti@example.com', 'C C']],
    };
    const r = ok(buildRegistrants(s, map({ ID: 'id', Sähköposti: 'email', Nimi: 'name1' }), ev([1500])));
    expect(r.registrants.map((x) => x.id)).toEqual(['matti@example.com', 'id:7', 'nimi:matti meikalainen', 'matti@example.com #2']);
    expect(r.registrants[0]!.email).toBe('matti@example.com');
    expect(r.registrants[1]!.email).toBe('');
    expect(r.registrants.map((x) => x.row)).toEqual([2, 3, 4, 5]);
    expect(r.warnings).toEqual(['Sama sähköposti on ilmoittautunut useammin kuin kerran. (matti@example.com)']);
  });

  it('treats an "anonymous" name as empty', () => {
    const s: Sheet = {
      header: ['Sähköposti', 'Nimi', 'Oma nimi'],
      rows: [['anonymous', ' Anonymous ', 'Matti Meikäläinen'], ['anonymous', 'anonymous', '']],
    };
    const r = ok(buildRegistrants(s, map({ Sähköposti: 'email', Nimi: 'name1', 'Oma nimi': 'name2' }), ev([1500])));
    expect(r.registrants[0]).toMatchObject({ displayName: 'Matti Meikäläinen', nameSources: [['matti', 'meikalainen']], email: '' });
    expect(r.registrants[1]!.displayName).toBe('');
    expect(r.warnings).toEqual(['Ilmoittautuneella ei ole nimeä. (rivi 3)']);
  });

  it('warns about an empty name', () => {
    const s: Sheet = { header: ['Nimi'], rows: [['A B'], ['']] };
    const r = ok(buildRegistrants(s, map({ Nimi: 'name1' }), ev([1500])));
    expect(r.warnings).toEqual(['Ilmoittautuneella ei ole nimeä. (rivi 3)']);
  });

  it('sums price columns and warns once per problem', () => {
    const s: Sheet = {
      header: ['Nimi', 'Lippu', 'Jatkot'],
      rows: [['A', 'Sitsit', 'Kyllä'], ['B', 'Sitsit', 'Kyllä'], ['C', 'Sitsit', ''], ['D', 'Outo', ''], ['E', 'Outo', '']],
    };
    const mapping = map(
      { Nimi: 'name1', Lippu: 'price', Jatkot: 'price' },
      { Lippu: { Sitsit: 1500, Outo: null }, Jatkot: { Kyllä: 500, '': 0 } },
    );
    const r = ok(buildRegistrants(s, mapping, ev([1500, 2500])));
    expect(r.registrants.map((x) => x.expectedCents)).toEqual([2000, 2000, 1500, null, null]);
    expect(r.warnings).toEqual([
      'Odotettu summa 20,00 € ei ole yksikään tapahtuman linkkien hinnoista.',
      'Hintaluokalle "Outo" ei ole annettu summaa.',
    ]);
  });

  it('never turns an unmapped blank answer into 0 €', () => {
    const s: Sheet = { header: ['Nimi', 'Lippu'], rows: [['Matti Meikäläinen', 'Jäsen (15 €)'], ['Liisa Virtanen', '']] };
    const r = ok(buildRegistrants(s, map({ Nimi: 'name1', Lippu: 'price' }, { Lippu: { 'Jäsen (15 €)': 1500 } }), ev([1500, 2000])));
    expect(r.registrants.map((x) => x.expectedCents)).toEqual([1500, null]);
    expect(r.warnings).toEqual(['Hintaluokalle "(tyhjä)" ei ole annettu summaa.']);
    // Without a payment the registrant is unpaid; with one, the amount is unchecked – never "paid" against 0 €.
    const liisa = r.registrants[1]!;
    const paid = payment({ id: 'mp:sale:1', date: '2026-01-10', payerName: 'Liisa Virtanen', texts: ['1234'] });
    const res = matchEvents({
      events: [{ event: ev([1500, 2000]), registrants: [liisa], notReadyReason: null }],
      payments: [paid], knownRefs: new Set(['1234']), allEvents: [ev([1500, 2000])], directRefs: new Set(), referencePoints: new Map(), used: [], eventSalesPoint: '12345', today: '2026-02-01', decisions: {},
    });
    expect(res.events[0]!.registrants[0]!.status).toBe('unchecked');
  });

  it('a blank answer with a manual 0 € expects 0 €', () => {
    const s: Sheet = { header: ['Nimi', 'Lippu'], rows: [['Liisa Virtanen', '']] };
    const r = ok(buildRegistrants(s, map({ Nimi: 'name1', Lippu: 'price' }, { Lippu: { '': 0 } }), ev([1500, 2000])));
    expect(r.registrants[0]!.expectedCents).toBe(0);
    const res = matchEvents({
      events: [{ event: ev([1500, 2000]), registrants: r.registrants, notReadyReason: null }],
      payments: [], knownRefs: new Set(['1234']), allEvents: [ev([1500, 2000])], directRefs: new Set(), referencePoints: new Map(), used: [], eventSalesPoint: '12345', today: '2026-02-01', decisions: {},
    });
    expect(res.events[0]!.registrants[0]!.status).toBe('paid');
  });

  it('an unmapped blank add-on leaves the expected amount unknown', () => {
    const s: Sheet = { header: ['Nimi', 'Lippu', 'Jatkot'], rows: [['A', 'Sitsit', 'Kyllä'], ['B', 'Sitsit', '']] };
    const mapping = map({ Nimi: 'name1', Lippu: 'price', Jatkot: 'price' }, { Lippu: { Sitsit: 1500 }, Jatkot: { Kyllä: 500 } });
    const r = ok(buildRegistrants(s, mapping, ev([1500, 2000])));
    expect(r.registrants.map((x) => x.expectedCents)).toEqual([2000, null]);
    expect(r.warnings).toEqual(['Hintaluokalle "(tyhjä)" ei ole annettu summaa.']);
  });

  it('a single-price event expects that price whatever the price column says', () => {
    const s: Sheet = { header: ['Nimi', 'Lippu'], rows: [['A', ''], ['B', 'Outo']] };
    const r = ok(buildRegistrants(s, map({ Nimi: 'name1', Lippu: 'price' }, {}, false), ev([1500])));
    expect(r.registrants.map((x) => x.expectedCents)).toEqual([1500, 1500]);
    expect(r.warnings).toEqual([]);
  });

  it('checks a multi-price event only after the prices are confirmed', () => {
    const s: Sheet = { header: ['Nimi', 'Lippu'], rows: [['A', 'Jäsen (15 €)']] };
    const unconfirmed = map({ Nimi: 'name1', Lippu: 'price' }, { Lippu: { 'Jäsen (15 €)': 1500 } }, false);
    expect(buildRegistrants(s, unconfirmed, ev([1500, 2000]))).toEqual({
      ready: false,
      reason: 'Tarkista hintaluokkien summat ja vahvista ne, niin maksut tarkistetaan.',
    });
    // The preview still shows the registrants and the suggested amounts.
    const preview = previewRegistrants(s, unconfirmed, ev([1500, 2000]));
    expect(preview.ready && preview.registrants.map((x) => x.expectedCents)).toEqual([1500]);
    expect(buildRegistrants(s, { ...unconfirmed, pricesConfirmed: true }, ev([1500, 2000])).ready).toBe(true);
    // Missing roles are reported first.
    expect(buildRegistrants(s, map({ Nimi: 'name1', Lippu: 'ignore' }, {}, false), ev([1500, 2000]))).toEqual({
      ready: false,
      reason: 'Valitse sarakkeille roolit, niin maksut tarkistetaan.',
    });
    expect(previewRegistrants(s, map({ Nimi: 'name1', Lippu: 'ignore' }, {}, false), ev([1500, 2000])).ready).toBe(false);
  });

  it('is not ready without a name role or without a price role', () => {
    const s: Sheet = { header: ['Nimi', 'Lippu'], rows: [['A', 'x']] };
    const reason = 'Valitse sarakkeille roolit, niin maksut tarkistetaan.';
    expect(buildRegistrants(s, map({ Nimi: 'ignore', Lippu: 'price' }), ev([1500]))).toEqual({ ready: false, reason });
    expect(buildRegistrants(s, map({ Nimi: 'name1', Lippu: 'ignore' }), ev([1500, 2000]))).toEqual({ ready: false, reason });
    expect(buildRegistrants(s, map({ Nimi: 'name1', Lippu: 'ignore' }), ev([1500])).ready).toBe(true);
  });
});

describe('readRegistrationTable', () => {
  const header = ['Nimi', 'Sähköposti'];
  const rows = [['Matti Meikäläinen', 'matti@example.com']];

  it('reads a Windows-1252 semicolon CSV like the XLSX', () => {
    const csv = readRegistrationTable('f.csv', formsCsv(header, rows, { encoding: 'windows-1252', delimiter: ';' }));
    const xlsx = readRegistrationTable('f.xlsx', formsXlsx(header, rows));
    expect(csv).toEqual({ ok: true, sheet: { header, rows } });
    expect(xlsx).toEqual(csv);
  });

  it('suffixes duplicate CSV headers', () => {
    const r = readRegistrationTable('f.csv', formsCsv(['A', 'A'], [['1', '2']], { delimiter: ',' }));
    expect(r).toEqual({ ok: true, sheet: { header: ['A', 'A (2)'], rows: [['1', '2']] } });
  });

  it('refuses an unreadable file', () => {
    const error = 'Ilmoittautumistiedostoa ei voitu lukea. Tallenna se Excel-muodossa (.xlsx) tai CSV:nä.';
    expect(readRegistrationTable('f.xls', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).toEqual({ ok: false, error });
    expect(readRegistrationTable('f.csv', new Uint8Array())).toEqual({ ok: false, error });
    expect(readRegistrationTable('f.xlsx', new Uint8Array([1, 2, 3, 4, 5]))).toEqual({ ok: false, error });
    expect(readRegistrationTable('ilmoittautumiset.pdf', new TextEncoder().encode('%PDF-1.4\nNimi;Summa\n'))).toEqual({ ok: false, error });
    expect(readRegistrationTable('f.txt', formsCsv(header, rows))).toEqual({ ok: false, error });
  });

  it('reads an XLSX whatever its name', () => {
    expect(readRegistrationTable('vastaukset', formsXlsx(header, rows))).toEqual({ ok: true, sheet: { header, rows } });
  });
});
