import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../../texts';
import { mpCsv, mobilePayRef, ledger } from '../bookkeeping/fixtures';
import { DEFAULT_BOOKKEEPING } from '../bookkeeping/settings';
import { fnv1a, readPaymentFiles } from './payments';
import { defaultTaxman } from './settings';
import { taxOpCsv } from './fixtures';

const tx = defaultTaxman([]);
const range = { from: '2026-03-01', to: '2026-03-31' };
const read = (...files: [string, Uint8Array][]) =>
  readPaymentFiles(files.map(([name, bytes]) => ({ name, bytes })), DEFAULT_BOOKKEEPING, tx, range);
const mp = (rows: Parameters<typeof mpCsv>[0]) => mpCsv(rows);

afterEach(() => setLanguage('fi'));
const sale = (over = {}) => ({
  salesPointName: 'Testi', shortNumber: '12345', bookingDate: '2026-03-10', type: 'Toteutunut', amount: '10.00',
  balance: '10.00', name: 'Testi Asiakas', message: 'Ilmo', pspRef: 'P1', ...over,
});

describe('OP payments', () => {
  it('reads incoming OP payments with payer, message and archive id', () => {
    const r = read(['t.csv', taxOpCsv([{ date: '2026-03-05', amount: '25,00', payer: 'Matti Meikäläinen', ref: '1234', message: 'Ilmo', archive: 'A1' }])]);
    expect(r.payments).toEqual([
      { id: 'op:A1', channel: 'transfer', kind: 'payment', date: '2026-03-05', amountCents: 2500, payerName: 'Matti Meikäläinen', texts: ['1234', 'Ilmo'], salesPoint: null },
    ]);
    expect(r.hasStatement).toBe(true);
    expect(r.files[0]).toMatchObject({ kind: 'statement', ok: true, rows: 1, from: '2026-03-05', to: '2026-03-05' });
  });

  it('skips outgoing rows and MobilePay payouts', () => {
    const r = read(['t.csv', taxOpCsv([
      { date: '2026-03-05', amount: '-25,00', payer: 'Joku', archive: 'A1' },
      { date: '2026-03-06', amount: '40,00', payer: 'VIPPS MOBILEPAY AS,', ref: mobilePayRef('12345', '2026-03-05').bank, explanation: 'VIITESIIRTO', archive: 'A2' },
      { date: '2026-03-07', amount: '5,00', payer: 'Testi Asiakas', archive: 'A3' },
    ])]);
    expect(r.payments.map((p) => p.id)).toEqual(['op:A3']);
  });

  it('the record index matches the parsed row', () => {
    const r = read(['t.csv', taxOpCsv([
      { date: '2026-03-05', amount: '1,00', message: 'rivi\nkaksi', archive: 'A1' },
      { date: '2026-03-06', amount: '2,00', message: 'x', archive: 'A2' },
    ])]);
    expect(r.payments.map((p) => [p.id, p.texts[1]])).toEqual([['op:A1', 'rivi\nkaksi'], ['op:A2', 'x']]);
  });

  it('gives a blank archive id a stable op# id', () => {
    const bytes = taxOpCsv([{ date: '2026-03-05', amount: '1,00', archive: '' }]);
    const a = read(['t.csv', bytes]).payments[0]!.id;
    expect(a).toMatch(/^op#[0-9a-f]{8}$/);
    expect(read(['t.csv', bytes]).payments[0]!.id).toBe(a);
  });

  it('accepts several statements', () => {
    const r = read(
      ['a.csv', taxOpCsv([{ date: '2026-03-05', amount: '1,00', archive: 'A1' }])],
      ['b.csv', taxOpCsv([{ date: '2026-03-06', amount: '1,00', archive: 'A2' }])],
    );
    expect(r.files.every((f) => f.ok)).toBe(true);
    expect(r.payments).toHaveLength(2);
  });

  it('de-duplicates overlapping reports and statements', () => {
    const row = { date: '2026-03-05', amount: '1,00', archive: 'A1' };
    const r = read(['a.csv', taxOpCsv([row])], ['b.csv', taxOpCsv([row])]);
    expect(r.payments).toHaveLength(1);
    expect(r.duplicates).toBe(1);
    const m = mp([sale()]);
    expect(read(['a.csv', m], ['b.csv', m]).duplicates).toBe(1);
  });
});

describe('MobilePay payments', () => {
  it('reads MobilePay sales and refunds', () => {
    const r = read(['r.csv', mp([sale(), sale({ type: 'Hyvitys', amount: '-4.00', pspRef: 'P2', message: '', bookingDate: '2026-03-11' })])]);
    expect(r.payments).toEqual([
      { id: 'mp:sale:P1', channel: 'mobilepay', kind: 'payment', date: '2026-03-10', amountCents: 1000, payerName: 'Testi Asiakas', texts: ['Ilmo'], salesPoint: '12345' },
      { id: 'mp:refund:P2', channel: 'mobilepay', kind: 'refund', date: '2026-03-11', amountCents: -400, payerName: 'Testi Asiakas', texts: [''], salesPoint: '12345' },
    ]);
    expect(r.hasReport).toBe(true);
  });

  it('counts a payment once from reports downloaded before and after 12 January 2027', () => {
    const rows = [sale({ method: 'Mukautettu summa' }), sale({ method: 'Tuotekori', pspRef: '', balance: '20.00' })];
    const r = read(['vanha.csv', mpCsv(rows)], ['uusi.csv', mpCsv(rows, { vipps: true })]);
    expect(r.files.map((f) => f.error)).toEqual([null, null]);
    expect(r.payments).toHaveLength(2);
    expect(r.duplicates).toBe(2);
  });

  it('ignores fees, payouts, top-ups, credit notes and corrections', () => {
    const rows = ledger('12345', [{ date: '2026-03-10', sales: [{ cents: 1000 }], extra: [
      { type: 'Laskutettu saldon korotus', cents: 500 }, { type: 'Hyvityslasku', cents: -100 }, { type: 'Korjaus', cents: 50 },
    ] }]);
    const r = read(['r.csv', mp(rows)]);
    expect(r.payments).toHaveLength(1);
    expect(r.unknownTypeRows).toBe(0);
  });

  it('counts unknown types', () => {
    const r = read(['r.csv', mp([sale(), sale({ type: 'Outo', pspRef: 'P9' })])]);
    expect(r.unknownTypeRows).toBe(1);
    expect(r.payments).toHaveLength(1);
  });

  it('gives a blank PSP an mp# id that is stable across calls', () => {
    const bytes = mp([sale({ pspRef: '' })]);
    const id = read(['r.csv', bytes]).payments[0]!.id;
    expect(id).toMatch(/^mp#[0-9a-f]{8}$/);
    expect(read(['r.csv', bytes]).payments[0]!.id).toBe(id);
  });

  it('refuses a report without the customer name column', () => {
    const r = read(['r.csv', mpCsv([sale()], { omit: ['Asiakkaan nimi'] })]);
    expect(r.payments).toEqual([]);
    expect(r.hasReport).toBe(false);
    expect(r.files[0]).toMatchObject({ ok: false, error: 'Raportista puuttuu sarake Asiakkaan nimi, jota Maksuvalvonta tarvitsee. Lataa raportti uudelleen ja valitse latauksessa Henkilökohtaiset tiedot.' });
  });
});

describe('files', () => {
  it('has the messages of Kirjanpito in English too', () => {
    setLanguage('en');
    const other = new TextEncoder().encode('Nimi;Osoite\nTesti;Testikatu 1\n');
    const broken = { name: 'rikki.csv', get bytes(): Uint8Array { throw new Error('broken'); } };
    const { files } = readPaymentFiles([{ name: 'muu.csv', bytes: other }, broken], DEFAULT_BOOKKEEPING, tx, range);
    expect(files[0]!.error).toMatch(/^Unknown file\./);
    expect(files[1]!.error).toBe('The file could not be read as a CSV file.');
  });

  it('reports unknown and unreadable files with Bookkeeper messages', () => {
    const r = read(['x.csv', new TextEncoder().encode('a;b\n1;2\n')]);
    expect(r.files[0]!.kind).toBe('unknown');
    expect(r.files[0]!.error).toMatch(/^Tuntematon tiedosto\./);
  });

  it('adds a coverage note when the rows cover only part of the range', () => {
    const r = read(['r.csv', mp([sale({ bookingDate: '2026-03-12' }), sale({ bookingDate: '2026-03-20', pspRef: 'P2' })])]);
    expect(r.files[0]!.coverageNote).toBe('Tiedoston rivit kattavat vain ajan 12.3.2026–20.3.2026 – tarkista, että latasit koko aikavälin.');
    const ok = read(['r.csv', mp([sale({ bookingDate: '2026-03-08' }), sale({ bookingDate: '2026-03-25', pspRef: 'P2' })])]);
    expect(ok.files[0]!.coverageNote).toBeNull();
  });

  it('sorts by date, amount and id regardless of file order', () => {
    const a = taxOpCsv([{ date: '2026-03-05', amount: '2,00', archive: 'B' }, { date: '2026-03-05', amount: '1,00', archive: 'C' }]);
    const b = mp([sale({ bookingDate: '2026-03-04' })]);
    const one = read(['a', a], ['b', b]).payments.map((p) => p.id);
    const two = read(['b', b], ['a', a]).payments.map((p) => p.id);
    expect(one).toEqual(['mp:sale:P1', 'op:C', 'op:B']);
    expect(two).toEqual(one);
  });
});

describe('fnv1a', () => {
  it('matches the reference values', () => {
    expect(fnv1a('')).toBe('811c9dc5');
    expect(fnv1a('a')).toBe('e40c292c');
  });
});

