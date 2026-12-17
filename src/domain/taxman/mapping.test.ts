import { describe, expect, it } from 'vitest';
import type { TaxEvent } from './events';
import { completeMapping, previewColumns, suggestMapping, suggestPrices, templateFrom } from './mapping';
import type { MappingTemplate } from './settings';
import type { Sheet } from './xlsx';

const ev = (pricesCents: number[]): TaxEvent => ({
  reference: '1234', name: 'Sitsit', pricesCents, start: '2026-01-01', due: '2026-02-01',
  salesPoints: ['12345'], linkIds: [], linkUrl: null, status: 'unchecked', warnings: [],
  selectable: true, blockedReason: null,
});

const FI = ['ID', 'Aloitusaika', 'Valmistumisaika', 'Sähköposti', 'Nimi', 'Etunimet', 'Sukunimi', 'Jäsenyys'];
const fiRow = ['1', 'a', 'b', 'matti@example.com', 'Matti Meikäläinen', 'Matti', 'Meikäläinen', 'Jäsen (15 €)'];

describe('suggestMapping', () => {
  it('suggests login columns and form name columns', () => {
    const { mapping, notes } = suggestMapping({ header: FI, rows: [fiRow] }, ev([1500]), []);
    expect(mapping.roles).toEqual({
      ID: 'id', Aloitusaika: 'ignore', Valmistumisaika: 'ignore', Sähköposti: 'email', Nimi: 'name1',
      Etunimet: 'name2', Sukunimi: 'name2', Jäsenyys: 'ignore',
    });
    expect(notes).toEqual([]);
  });

  it('handles English headers', () => {
    const header = ['Start time', 'Completion time', 'Email', 'Name', 'First name', 'Last name', 'Last modified time'];
    const { mapping } = suggestMapping({ header, rows: [] }, ev([1500]), []);
    expect(Object.values(mapping.roles)).toEqual(['ignore', 'ignore', 'email', 'name1', 'name2', 'name2', 'ignore']);
  });

  it('notes anonymous forms', () => {
    const rows = [fiRow, fiRow].map((r) => r.map((c, i) => (i === 3 ? 'anonymous' : c)));
    const { notes } = suggestMapping({ header: FI, rows }, ev([1500]), []);
    expect(notes).toEqual(['Lomake ei vaadi kirjautumista – nimet otetaan lomakkeen kentistä, eikä sähköpostia ole kaikilla.']);
    const noLogin = suggestMapping({ header: ['Etunimi', 'Sukunimi'], rows: [] }, ev([1500]), []);
    expect(noLogin.notes).toHaveLength(1);
    expect(noLogin.mapping.roles).toEqual({ Etunimi: 'name2', Sukunimi: 'name2' });
  });

  it('suggests the price column and prices from euro amounts', () => {
    const sheet: Sheet = { header: ['Nimi', 'Lippu'], rows: [['A', 'Jäsen (15 €)'], ['B', 'Ei-jäsen (20,00 €)'], ['C', 'Jäsen (15 €)']] };
    const { mapping } = suggestMapping(sheet, ev([1500, 2000]), []);
    expect(mapping.roles.Lippu).toBe('price');
    expect(mapping.prices.Lippu).toEqual({ 'Jäsen (15 €)': 1500, 'Ei-jäsen (20,00 €)': 2000 });
    expect(suggestPrices(['Jäsen', 'Ei-jäsen'], [1500, 2000])).toEqual({ Jäsen: null, 'Ei-jäsen': null });
    expect(suggestPrices(['15', '15,00', '15.00€', '', '16'], [1500])).toEqual({ '15': 1500, '15,00': 1500, '15.00€': 1500, '': null, '16': null });
    expect(suggestPrices(['2 henkeä (15 €)', '2 henkeä, 20 eur'], [1500, 2000])).toEqual({ '2 henkeä (15 €)': 1500, '2 henkeä, 20 eur': 2000 });
    expect(suggestPrices(['2 henkeä'], [200])).toEqual({ '2 henkeä': null });
  });

  it('never suggests an amount for a blank answer or 0 €', () => {
    expect(suggestPrices(['', '  ', '0 €', '0', 'Ei (0 €)'], [1500, 2000])).toEqual({ '': null, '  ': null, '0 €': null, '0': null, 'Ei (0 €)': null });
  });

  it('a fresh suggestion has unconfirmed prices', () => {
    const sheet: Sheet = { header: ['Nimi', 'Lippu'], rows: [['A', 'Jäsen (15 €)'], ['B', 'Ei-jäsen (20 €)']] };
    expect(suggestMapping(sheet, ev([1500, 2000]), []).mapping.pricesConfirmed).toBe(false);
    const templates: MappingTemplate[] = [{ name: 'Pohja', roles: { Nimi: 'name1', Lippu: 'price' } }];
    expect(suggestMapping(sheet, ev([1500, 2000]), templates).mapping.pricesConfirmed).toBe(false);
  });

  it('suggests a price column whose options start with a count', () => {
    const sheet: Sheet = { header: ['Nimi', 'Lippu'], rows: [['A', '2 henkeä (15 €)'], ['B', '1 henkilö (20 €)']] };
    const { mapping } = suggestMapping(sheet, ev([1500, 2000]), []);
    expect(mapping.roles.Lippu).toBe('price');
    expect(mapping.prices.Lippu).toEqual({ '2 henkeä (15 €)': 1500, '1 henkilö (20 €)': 2000 });
  });

  it('suggests a price column only with at most 12 different answers', () => {
    const answers = (n: number) => Array.from({ length: n }, (_, i) => ['X', i === 0 ? 'Jäsen (15 €)' : `Vastaus ${i}`]);
    const twelve: Sheet = { header: ['Nimi', 'Lippu'], rows: [...answers(12), ['Y', ''], ['Z', 'Jäsen (15 €)']] };
    expect(suggestMapping(twelve, ev([1500, 2000]), []).mapping.roles.Lippu).toBe('price');
    const thirteen: Sheet = { header: ['Nimi', 'Lippu'], rows: answers(13) };
    const r = suggestMapping(thirteen, ev([1500, 2000]), []);
    expect(r.mapping.roles.Lippu).toBe('ignore');
    expect(r.mapping.prices).toEqual({});
  });

  it('does not suggest a price column for a single price', () => {
    const sheet: Sheet = { header: ['Nimi', 'Lippu'], rows: [['A', 'Jäsen (15 €)']] };
    expect(suggestMapping(sheet, ev([1500]), []).mapping.roles.Lippu).toBe('ignore');
  });

  it('chooses a template by headers', () => {
    const templates: MappingTemplate[] = [
      { name: 'Pieni', roles: { Nimi: 'name1' } },
      { name: 'Iso', roles: { Nimi: 'name1', Lippu: 'price' } },
      { name: 'Outo', roles: { Muu: 'name1' } },
    ];
    const sheet: Sheet = { header: ['Nimi', 'Lippu', 'Muuta'], rows: [['A', '15 €', 'x']] };
    const r = suggestMapping(sheet, ev([1500, 2000]), templates);
    expect(r.templateName).toBe('Iso');
    expect(r.notes).toContain('Käytetään pohjaa "Iso".');
    expect(r.mapping.roles).toEqual({ Nimi: 'name1', Lippu: 'price', Muuta: 'ignore' });
    expect(r.mapping.prices.Lippu).toEqual({ '15 €': 1500 });
  });

  it('never stores prices or ignore roles in a template', () => {
    const t = templateFrom('X', { roles: { A: 'name1', B: 'ignore', C: 'price' }, prices: { C: { '15': 1500 } }, pricesConfirmed: true });
    expect(t).toEqual({ name: 'X', roles: { A: 'name1', C: 'price' } });
  });
});

describe('completeMapping', () => {
  it('keeps the stored roles and prices and suggests roles for new headers', () => {
    const sheet: Sheet = { header: ['Nimi', 'Lippu', 'Sähköposti', 'Jäsenyys'], rows: [['A', '15 €', 'a@example.com', 'Jäsen (20 €)']] };
    const stored = {
      roles: { Nimi: 'name2' as const, Lippu: 'ignore' as const, Vanha: 'id' as const }, prices: { Vanha: { x: 100 } }, pricesConfirmed: true,
    };
    const suggested = {
      roles: { Nimi: 'name1' as const, Lippu: 'price' as const, Sähköposti: 'email' as const, Jäsenyys: 'price' as const },
      prices: { Lippu: { '15 €': 1500 }, Jäsenyys: { 'Jäsen (20 €)': 2000 } },
      pricesConfirmed: false,
    };
    // A new price column brings suggested amounts, so the prices are no longer confirmed.
    expect(completeMapping(stored, suggested, sheet.header)).toEqual({
      roles: { Nimi: 'name2', Lippu: 'ignore', Vanha: 'id', Sähköposti: 'email', Jäsenyys: 'price' },
      prices: { Vanha: { x: 100 }, Jäsenyys: { 'Jäsen (20 €)': 2000 } },
      pricesConfirmed: false,
    });
  });

  it('keeps the stored confirmation when no new price column is added', () => {
    const stored = { roles: { Nimi: 'name1' as const, Lippu: 'price' as const }, prices: { Lippu: { A: 1500 } }, pricesConfirmed: true };
    const suggested = { roles: { Nimi: 'name1' as const, Lippu: 'price' as const, Sähköposti: 'email' as const }, prices: {}, pricesConfirmed: false };
    expect(completeMapping(stored, suggested, ['Nimi', 'Lippu', 'Sähköposti']).pricesConfirmed).toBe(true);
    expect(completeMapping({ ...stored, pricesConfirmed: false }, suggested, ['Nimi', 'Lippu', 'Sähköposti']).pricesConfirmed).toBe(false);
  });

  it('returns the stored mapping when it covers every header', () => {
    const stored = { roles: { Nimi: 'name1' as const }, prices: {}, pricesConfirmed: true };
    expect(completeMapping(stored, { roles: { Nimi: 'name2' }, prices: {}, pricesConfirmed: false }, ['Nimi'])).toEqual(stored);
  });
});

describe('previewColumns', () => {
  it('gives the first three non-empty values and the login flag', () => {
    const p = previewColumns({ header: FI, rows: [fiRow, fiRow.map(() => ''), fiRow, fiRow, fiRow] });
    expect(p[3]).toEqual({ header: 'Sähköposti', examples: ['matti@example.com', 'matti@example.com', 'matti@example.com'], login: true });
    expect(p.map((c) => c.login)).toEqual([false, false, false, true, true, false, false, false]);
  });
});
