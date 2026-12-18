import { describe, expect, it } from 'vitest';
import { DEFAULT_COLLECTION, DEFAULT_REMINDER } from './settings';
import { payment, registrant, taxEvent } from './fixtures';
import type { RegistrantResult } from './match';
import { bccLine, eventMessageValues, personMessageValues, renderMessage, unregisteredTsv, withoutEmail } from './messages';

const org = { name: 'Testi ry', iban: 'FI21 1234 5600 0007 85', bic: '' };

function result(over: Partial<RegistrantResult> & { email?: string; name?: string; expected?: number | null }): RegistrantResult {
  return {
    registrant: registrant({ displayName: over.name ?? 'Testi Asiakas', email: over.email ?? '', expectedCents: over.expected === undefined ? 1500 : over.expected }),
    payments: [],
    paidCents: 0,
    status: 'unpaid',
    message: null,
    note: null,
    ...over,
  };
}

describe('bccLine', () => {
  it('is unique, lower-case, sorted and joined with "; "', () => {
    expect(bccLine(['B@example.com', 'a@example.com', 'b@example.com'])).toBe('a@example.com; b@example.com');
  });
});

describe('unregisteredTsv', () => {
  it('writes header and rows', () => {
    const tsv = unregisteredTsv([
      payment({ id: 'mp:sale:1', payerName: 'Matti Meikäläinen', amountCents: 1500, texts: ['Terveisiä'], date: '2026-11-20' }),
      payment({ id: 'op:1', channel: 'transfer', payerName: 'Testi\tAsiakas', amountCents: 123450, texts: ['1834', 'sitsit\nliput'], date: '2026-12-02' }),
    ]);
    expect(tsv).toBe(
      'Nimi\tSumma\tPäivä\tKanava\tViesti\n' +
      'Matti Meikäläinen\t15,00\t20.11.2026\tMobilePay\tTerveisiä\n' +
      'Testi Asiakas\t1234,50\t2.12.2026\tTilisiirto\t1834 sitsit liput',
    );
  });
});

describe('withoutEmail', () => {
  it('lists unpaid and short registrants with no e-mail', () => {
    expect(withoutEmail([
      result({ name: 'A', email: '' }),
      result({ name: 'B', email: 'b@example.com' }),
      result({ name: 'C', email: '', status: 'short' }),
      result({ name: 'D', email: '', status: 'paid' }),
    ])).toEqual(['A', 'C']);
  });
});

describe('message values', () => {
  it('event values for a two-price event have no link', () => {
    const v = eventMessageValues(taxEvent({ pricesCents: [1500, 2000], due: '2026-12-01' }), org);
    expect(v['summa']).toBe('15,00 € / 20,00 €');
    expect(v['erapaiva']).toBe('1.12.2026');
    expect(v['linkki']).toBe('');
    expect(v['nimi']).toBe('');
    expect(v['viite']).toBe('1834');
    expect(v['tapahtuma']).toBe('Pikkujoulut');
    expect(v['tilinumero']).toBe(org.iban);
    expect(v['saaja']).toBe('Testi ry');
  });

  it('person values give the missing amount', () => {
    const e = taxEvent();
    expect(personMessageValues(e, org, result({ expected: 1500 }))['summa']).toBe('15,00 €');
    expect(personMessageValues(e, org, result({ expected: 1500, paidCents: 1000, status: 'short' }))['summa']).toBe('5,00 €');
    expect(personMessageValues(e, org, result({ expected: 1500, paidCents: 2000 }))['summa']).toBe('0,00 €');
    expect(personMessageValues(e, org, result({ expected: null }))['summa']).toBe('15,00 €');
    expect(personMessageValues(e, org, result({ name: 'Matti' }))['nimi']).toBe('Matti');
  });

  it('default messages at event level have no leftover name placeholder', () => {
    for (const t of [DEFAULT_REMINDER, DEFAULT_COLLECTION]) {
      const out = renderMessage(t, eventMessageValues(taxEvent(), org));
      expect(out.split('\n').some((l) => l.includes('{nimi}'))).toBe(false);
      expect(out).not.toContain('Hei ,');
      expect(out.startsWith('Hei,')).toBe(true);
    }
  });
});
