import { describe, expect, it } from 'vitest';
import type { TaxEvent } from './events';
import { previewColumns, suggestMapping, suggestPrices, templateFrom } from './mapping';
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
    expect(suggestPrices(['15', '15,00', '15.00€', '', '16'], [1500])).toEqual({ '15': 1500, '15,00': 1500, '15.00€': 1500, '': 0, '16': null });
    expect(suggestPrices(['2 henkeä (15 €)', '2 henkeä, 20 eur'], [1500, 2000])).toEqual({ '2 henkeä (15 €)': 1500, '2 henkeä, 20 eur': 2000 });
    expect(suggestPrices(['2 henkeä'], [200])).toEqual({ '2 henkeä': null });
  });

  it('suggests a price column whose options start with a count', () => {
    const sheet: Sheet = { header: ['Nimi', 'Lippu'], rows: [['A', '2 henkeä (15 €)'], ['B', '1 henkilö (20 €)']] };
    const { mapping } = suggestMapping(sheet, ev([1500, 2000]), []);
    expect(mapping.roles.Lippu).toBe('price');
    expect(mapping.prices.Lippu).toEqual({ '2 henkeä (15 €)': 1500, '1 henkilö (20 €)': 2000 });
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
    const t = templateFrom('X', { roles: { A: 'name1', B: 'ignore', C: 'price' }, prices: { C: { '15': 1500 } } });
    expect(t).toEqual({ name: 'X', roles: { A: 'name1', C: 'price' } });
  });
});

describe('previewColumns', () => {
  it('gives the first three non-empty values and the login flag', () => {
    const p = previewColumns({ header: FI, rows: [fiRow, fiRow.map(() => ''), fiRow, fiRow, fiRow] });
    expect(p[3]).toEqual({ header: 'Sähköposti', examples: ['matti@example.com', 'matti@example.com', 'matti@example.com'], login: true });
    expect(p.map((c) => c.login)).toEqual([false, false, false, true, true, false, false, false]);
  });
});
