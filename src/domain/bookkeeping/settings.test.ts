import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BOOKKEEPING as D,
  parseBookkeeping,
  referenceKey,
  salesPointFromReference,
  settlementDateFromReference,
  validateBookkeeping,
  type BookkeepingSettings,
} from './settings';

const withPattern = (referencePattern: string): BookkeepingSettings => ({ ...D, referencePattern });

describe('DEFAULT_BOOKKEEPING', () => {
  it('has the documented defaults', () => {
    expect(D.payerNames).toEqual(['VIPPS MOBILEPAY AS', 'VIPPS']);
    expect(D.statementExplanation).toBe('VIITESIIRTO');
    expect(D.refIgnoreSpaces).toBe(true);
    expect(D.refIgnoreLeadingZeros).toBe(true);
    expect(D.types).toEqual({
      sale: 'Toteutunut', refund: 'Hyvitys', fees: 'Palkkiot vähennetty', payout: 'Maksu suunniteltu',
      topUp: 'Laskutettu saldon korotus', creditNote: 'Hyvityslasku', correction: 'Korjaus',
    });
    expect(D.referencePattern).toBe('^0?2(?<myyntipaikka>\\d{8})001(?<paiva>\\d{6})\\d$');
    expect(D.opColumns.payerAccount).toBe('Saajan tilinumero ja pankin BIC');
    expect(D.mpColumns.shortNumber).toBe('MSN/MobilePay-lyhytnumero');
  });
});

describe('reference helpers', () => {
  it('reads the settlement date from the paiva group', () => {
    expect(settlementDateFromReference('2000 12345 00130 09262', D)).toBe('2026-09-30');
    expect(settlementDateFromReference('2000 12345 00131 39262', D)).toBeNull();
    expect(settlementDateFromReference('1834', D)).toBeNull();
    expect(settlementDateFromReference('2000 12345 00130 09262', withPattern('^0?2(?<myyntipaikka>\\d{8})\\d+$'))).toBeNull();
  });

  it('reads the sales point without leading zeros', () => {
    expect(salesPointFromReference('2000 12345 00108 01269', D)).toBe('12345');
    expect(salesPointFromReference('02000123450010801269', D)).toBe('12345');
    expect(salesPointFromReference('1834', D)).toBeNull();
  });

  it('never throws on a bad stored pattern', () => {
    expect(salesPointFromReference('123', withPattern('('))).toBeNull();
    expect(settlementDateFromReference('123', withPattern('('))).toBeNull();
  });

  it('builds comparison keys', () => {
    expect(referenceKey('2000 12345 00108 01269', D)).toBe('2000123450010801269');
    expect(referenceKey('02000123450010801269', D)).toBe('2000123450010801269');
    const strict = { ...D, refIgnoreLeadingZeros: false };
    expect(referenceKey('2000 12345 00108 01269', strict)).not.toBe(referenceKey('02000123450010801269', strict));
    const spaces = { ...D, refIgnoreSpaces: false };
    expect(referenceKey('2000 12345', spaces)).toBe('2000 12345');
  });
});

describe('validateBookkeeping', () => {
  it('accepts the defaults', () => {
    const r = validateBookkeeping(D);
    expect(r.errors).toEqual({});
    expect(r.settings).toEqual(D);
  });

  it('checks the reference pattern', () => {
    expect(validateBookkeeping(withPattern('(')).errors['bk:referencePattern']).toBe('Lauseke ei ole kelvollinen.');
    expect(validateBookkeeping(withPattern('^\\d+$')).errors['bk:referencePattern']).toBe(
      'Lausekkeesta puuttuu ryhmä (?<myyntipaikka>…).',
    );
  });

  it('requires payer names, explanation, type and column names', () => {
    expect(validateBookkeeping({ ...D, payerNames: [' ', ''] }).errors['bk:payerNames']).toBe('Anna vähintään yksi maksajan nimi.');
    expect(validateBookkeeping({ ...D, statementExplanation: ' ' }).errors['bk:statementExplanation']).toBe('Anna tiliotteen selitys.');
    expect(validateBookkeeping({ ...D, mpColumns: { ...D.mpColumns, balance: '' } }).errors['bk:mp:balance']).toBe('Anna sarakkeen nimi.');
    expect(validateBookkeeping({ ...D, opColumns: { ...D.opColumns, amount: ' ' } }).errors['bk:op:amount']).toBe('Anna sarakkeen nimi.');
    expect(validateBookkeeping({ ...D, types: { ...D.types, refund: '' } }).errors['bk:type:refund']).toBe('Anna rivityypin nimi.');
  });

  it('rejects two row types with the same name, on the later one', () => {
    const r = validateBookkeeping({ ...D, types: { ...D.types, correction: ' toteutunut ' } });
    expect(r.settings).toBeNull();
    expect(r.errors).toEqual({ 'bk:type:correction': 'Sama nimi on jo toisella rivityypillä.' });
  });

  it('trims names and drops blank payer lines', () => {
    const r = validateBookkeeping({
      ...D,
      payerNames: [' A ', '', '  ', 'B'],
      statementExplanation: ' X ',
      mpColumns: { ...D.mpColumns, type: ' Tyyppi ' },
    });
    expect(r.settings?.payerNames).toEqual(['A', 'B']);
    expect(r.settings?.statementExplanation).toBe('X');
    expect(r.settings?.mpColumns.type).toBe('Tyyppi');
  });
});

describe('parseBookkeeping', () => {
  it('falls back to defaults', () => {
    expect(parseBookkeeping(undefined)).toEqual(D);
    expect(parseBookkeeping('x')).toEqual(D);
    expect(parseBookkeeping({ statementExplanation: 'X' })).toEqual({ ...D, statementExplanation: 'X' });
  });

  it('falls back field by field', () => {
    const r = parseBookkeeping({ payerNames: 5, refIgnoreSpaces: false, mpColumns: { balance: 'Bal', amount: 3 } });
    expect(r.payerNames).toEqual(D.payerNames);
    expect(r.refIgnoreSpaces).toBe(false);
    expect(r.mpColumns).toEqual({ ...D.mpColumns, balance: 'Bal' });
  });
});
