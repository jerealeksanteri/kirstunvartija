import { describe, expect, it } from 'vitest';
import { formsCsv, formsXlsx } from './fixtures';
import type { TaxEvent } from './events';
import type { FormMapping } from './mapping';
import { buildRegistrants, readRegistrationTable } from './registrations';
import type { Sheet } from './xlsx';

const ev = (pricesCents: number[]): TaxEvent => ({
  reference: '1234', name: 'Sitsit', pricesCents, start: '2026-01-01', due: '2026-02-01',
  salesPoints: ['12345'], linkIds: [], linkUrl: null, status: 'unchecked', warnings: [],
  selectable: true, blockedReason: null,
});
const map = (roles: FormMapping['roles'], prices: FormMapping['prices'] = {}): FormMapping => ({ roles, prices });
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
