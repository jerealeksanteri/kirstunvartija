import { describe, expect, it } from 'vitest';
import type { TaxEvent } from './events';
import {
  changePrice, changeRole, completeMapping, confirmPrices, parsePrice, previewColumns, pricesComplete, suggestMapping, suggestPrices, templateFrom,
  type FormMapping,
} from './mapping';
import type { MappingTemplate } from './settings';
import type { Sheet } from './xlsx';

const ev = (pricesCents: number[]): TaxEvent => ({
  id: '1234', reference: '1234', name: 'Sitsit', title: 'Sitsit', label: 'Sitsit (viite 1234)', pricesCents, start: '2026-01-01', due: '2026-02-01',
  salesPoints: ['12345'], linkUrl: null, status: 'unchecked',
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
    expect(mapping.suggested).toEqual({ Lippu: ['Jäsen (15 €)', 'Ei-jäsen (20,00 €)'] });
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
    expect(r.mapping.suggested).toEqual({ Lippu: ['15 €'] });
  });

  it('never stores prices or ignore roles in a template', () => {
    const t = templateFrom('X', { roles: { A: 'name1', B: 'ignore', C: 'price' }, prices: { C: { '15': 1500 } }, pricesConfirmed: true, suggested: {} });
    expect(t).toEqual({ name: 'X', roles: { A: 'name1', C: 'price' } });
  });
});

describe('completeMapping', () => {
  it('keeps the stored roles and prices and suggests roles for new headers', () => {
    const sheet: Sheet = { header: ['Nimi', 'Lippu', 'Sähköposti', 'Jäsenyys'], rows: [['A', '15 €', 'a@example.com', 'Jäsen (20 €)']] };
    const stored = {
      roles: { Nimi: 'name2' as const, Lippu: 'ignore' as const, Vanha: 'id' as const }, prices: { Vanha: { x: 100 } }, pricesConfirmed: true, suggested: {},
    };
    const suggested = {
      roles: { Nimi: 'name1' as const, Lippu: 'price' as const, Sähköposti: 'email' as const, Jäsenyys: 'price' as const },
      prices: { Lippu: { '15 €': 1500 }, Jäsenyys: { 'Jäsen (20 €)': 2000 } },
      pricesConfirmed: false,
      suggested: { Lippu: ['15 €'], Jäsenyys: ['Jäsen (20 €)'] },
    };
    // A new price column brings suggested amounts, so the prices are no longer confirmed.
    expect(completeMapping(stored, suggested, sheet.header)).toEqual({
      roles: { Nimi: 'name2', Lippu: 'ignore', Vanha: 'id', Sähköposti: 'email', Jäsenyys: 'price' },
      prices: { Vanha: { x: 100 }, Jäsenyys: { 'Jäsen (20 €)': 2000 } },
      pricesConfirmed: false,
      suggested: { Jäsenyys: ['Jäsen (20 €)'] },
    });
  });

  it('keeps the stored confirmation when no new price column is added', () => {
    const stored = { roles: { Nimi: 'name1' as const, Lippu: 'price' as const }, prices: { Lippu: { A: 1500 } }, pricesConfirmed: true, suggested: {} };
    const suggested = { roles: { Nimi: 'name1' as const, Lippu: 'price' as const, Sähköposti: 'email' as const }, prices: {}, pricesConfirmed: false, suggested: {} };
    expect(completeMapping(stored, suggested, ['Nimi', 'Lippu', 'Sähköposti']).pricesConfirmed).toBe(true);
    expect(completeMapping({ ...stored, pricesConfirmed: false }, suggested, ['Nimi', 'Lippu', 'Sähköposti']).pricesConfirmed).toBe(false);
  });

  it('returns the stored mapping when it covers every header', () => {
    const stored = { roles: { Nimi: 'name1' as const }, prices: {}, pricesConfirmed: true, suggested: {} };
    expect(completeMapping(stored, { roles: { Nimi: 'name2' }, prices: {}, pricesConfirmed: false, suggested: {} }, ['Nimi'])).toEqual(stored);
  });
});

describe('editing the prices (R21: only the button confirms)', () => {
  const sheet: Sheet = {
    header: ['Nimi', 'Lippu', 'Jatkot'],
    rows: [['A', 'Jäsen (15 €)', 'Kyllä'], ['B', 'Ei-jäsen (20 €)', ''], ['C', 'Vieras', 'Kyllä']],
  };
  const event = ev([1500, 2000]);
  const fresh = (): FormMapping => suggestMapping(sheet, event, []).mapping;

  it('a typed amount is the user\'s own but does not confirm the other suggestions', () => {
    const m = fresh();
    expect(m.suggested).toEqual({ Lippu: ['Jäsen (15 €)', 'Ei-jäsen (20 €)'] });
    const typed = changePrice(m, 'Lippu', 'Ei-jäsen (20 €)', 2200);
    expect(typed.prices.Lippu).toEqual({ 'Jäsen (15 €)': 1500, 'Ei-jäsen (20 €)': 2200, Vieras: null });
    expect(typed.suggested).toEqual({ Lippu: ['Jäsen (15 €)'] });
    expect(typed.pricesConfirmed).toBe(false);
    // Typing into an option that had no suggestion leaves the suggestions as they were.
    expect(changePrice(typed, 'Lippu', 'Vieras', 1000).suggested).toEqual({ Lippu: ['Jäsen (15 €)'] });
  });

  it('a typed 0 € is an amount: the answer costs nothing', () => {
    expect(parsePrice('0')).toEqual({ ok: true, cents: 0 });
    expect(parsePrice('0,00 €')).toEqual({ ok: true, cents: 0 });
    expect(parsePrice('12,50')).toEqual({ ok: true, cents: 1250 });
    // An emptied field has no amount and no error; anything else unreadable has the error.
    expect(parsePrice(' ')).toEqual({ ok: false, error: '' });
    expect(parsePrice('ilmainen')).toEqual({ ok: false, error: 'Anna summa muodossa 15 tai 12,50.' });
  });

  it('only confirmPrices confirms, and it clears every suggestion', () => {
    const m = changePrice(fresh(), 'Lippu', 'Vieras', 1000);
    expect(confirmPrices(m)).toEqual({ ...m, pricesConfirmed: true, suggested: {} });
  });

  it('a role change to or from price takes the confirmation away and tracks the new suggestions', () => {
    const confirmed = confirmPrices(fresh());
    const added = changeRole(confirmed, sheet, event, 'Jatkot', 'price');
    expect(added.pricesConfirmed).toBe(false);
    expect(added.prices.Jatkot).toEqual({ Kyllä: null, '': null });
    expect(added.suggested).toEqual({});
    const removed = changeRole(confirmed, sheet, event, 'Lippu', 'ignore');
    expect(removed).toMatchObject({ pricesConfirmed: false, prices: {}, suggested: {} });
    // Back to price: the amounts come back as suggestions; an amount the user kept is not a suggestion.
    const back = changeRole(changePrice(removed, 'Lippu', 'Vieras', 1000), sheet, event, 'Lippu', 'price');
    expect(back.prices.Lippu).toEqual({ 'Jäsen (15 €)': 1500, 'Ei-jäsen (20 €)': 2000, Vieras: 1000 });
    expect(back.suggested).toEqual({ Lippu: ['Jäsen (15 €)', 'Ei-jäsen (20 €)'] });
    // Between other roles the confirmation stays.
    expect(changeRole(confirmed, sheet, event, 'Nimi', 'name2').pricesConfirmed).toBe(true);
  });

  it('pricesComplete holds when every option of every price column has an amount', () => {
    const m = fresh();
    expect(pricesComplete(m, sheet)).toBe(false);
    expect(pricesComplete(changePrice(m, 'Lippu', 'Vieras', 0), sheet)).toBe(true);
    const both = changeRole(changePrice(m, 'Lippu', 'Vieras', 0), sheet, event, 'Jatkot', 'price');
    expect(pricesComplete(both, sheet)).toBe(false);
    expect(pricesComplete(changePrice(changePrice(both, 'Jatkot', 'Kyllä', 500), 'Jatkot', '', 0), sheet)).toBe(true);
  });
});

describe('previewColumns', () => {
  it('gives the first three non-empty values and the login flag', () => {
    const p = previewColumns({ header: FI, rows: [fiRow, fiRow.map(() => ''), fiRow, fiRow, fiRow] });
    expect(p[3]).toEqual({ header: 'Sähköposti', examples: ['matti@example.com', 'matti@example.com', 'matti@example.com'], login: true });
    expect(p.map((c) => c.login)).toEqual([false, false, false, true, true, false, false, false]);
  });
});
