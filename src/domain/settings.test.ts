import { describe, expect, it } from 'vitest';
import { DEFAULT_BOOKKEEPING } from './bookkeeping/settings';
import { parseSettings, toSettingsFile, validateSettings, type SettingsDraft } from './settings';
import { DEFAULT_TEMPLATE } from './template';

const draft = (over: Partial<SettingsDraft> = {}): SettingsDraft => ({
  organisation: { name: ' Testi ry ', iban: 'fi2112345600000785', bic: 'okoyfihh' },
  salesPoints: [{ id: 'a', label: 'Tapahtumat', number: '12345' }],
  accent: 'violetti',
  template: null,
  bookkeeping: DEFAULT_BOOKKEEPING,
  ...over,
});

describe('validateSettings', () => {
  it('normalises name, IBAN and BIC', () => {
    const { settings, errors } = validateSettings(draft());
    expect(errors).toEqual({});
    expect(settings?.organisation).toEqual({ name: 'Testi ry', iban: 'FI21 1234 5600 0007 85', bic: 'OKOYFIHH' });
    expect(settings?.accent).toBe('violetti');
  });

  it('requires name and a valid IBAN; BIC is optional but checked', () => {
    const { settings, errors } = validateSettings(draft({ organisation: { name: '', iban: 'FI21 1234', bic: 'XX' } }));
    expect(settings).toBeNull();
    expect(Object.keys(errors).sort()).toEqual(['bic', 'iban', 'name']);
    expect(validateSettings(draft({ organisation: { name: 'A', iban: 'FI2112345600000785', bic: '' } })).errors).toEqual({});
  });

  it('ignores blank sales-point rows and validates the rest', () => {
    const { errors } = validateSettings(draft({
      salesPoints: [
        { id: 'a', label: 'Tapahtumat', number: '12345' },
        { id: 'b', label: '', number: '' },
        { id: 'c', label: '', number: '123' },
        { id: 'd', label: 'Toinen', number: '12345' },
      ],
    }));
    expect(errors).toEqual({
      'sp:c:label': 'Anna myyntipaikalle nimi.',
      'sp:c:number': 'Lyhytnumerossa on 5–6 numeroa.',
      'sp:d:number': 'Sama numero on jo listalla.',
    });
  });

  it('stores the default template as null', () => {
    expect(validateSettings(draft({ template: `${DEFAULT_TEMPLATE}\n` })).settings?.template).toBeNull();
    expect(validateSettings(draft({ template: 'Oma {summa} {linkki}' })).settings?.template).toBe('Oma {summa} {linkki}');
  });

  it('falls back to the default accent for unknown ids', () => {
    expect(validateSettings(draft({ accent: 'pinkki' })).settings?.accent).toBe('sininen');
  });
});

describe('settings file', () => {
  it('round-trips through export and import', () => {
    const { settings } = validateSettings(draft({ template: 'Oma {linkki}' }));
    const file = JSON.parse(JSON.stringify(toSettingsFile(settings!)));
    expect(file.app).toBe('mobilepay-helper');
    const back = validateSettings(parseSettings(file)!).settings;
    expect(back?.organisation).toEqual(settings?.organisation);
    expect(back?.salesPoints.map((s) => [s.label, s.number])).toEqual([['Tapahtumat', '12345']]);
    expect(back?.template).toBe('Oma {linkki}');
  });

  it('keeps bookkeeping settings and writes version 2', () => {
    const bookkeeping = { ...DEFAULT_BOOKKEEPING, statementExplanation: 'TILISIIRTO' };
    const { settings } = validateSettings(draft({ bookkeeping }));
    const file = JSON.parse(JSON.stringify(toSettingsFile(settings!))) as { version: number };
    expect(file.version).toBe(2);
    expect(parseSettings(file)?.bookkeeping).toEqual(bookkeeping);
  });

  it('gives a version 1 file the default bookkeeping settings', () => {
    const parsed = parseSettings({ app: 'mobilepay-helper', version: 1, organisation: { name: 'Testi ry', iban: '', bic: '' } });
    expect(parsed?.bookkeeping).toEqual(DEFAULT_BOOKKEEPING);
  });

  it('merges bookkeeping errors', () => {
    const bookkeeping = { ...DEFAULT_BOOKKEEPING, statementExplanation: '' };
    expect(validateSettings(draft({ bookkeeping })).errors['bk:statementExplanation']).toBe('Anna tiliotteen selitys.');
  });

  it('imports files written by MobilePay Link Generator', () => {
    const organisation = { name: 'Testi ry', iban: 'FI21 1234 5600 0007 85', bic: 'OKOYFIHH' };
    const parsed = parseSettings({
      app: 'mobilepay-link-generator',
      version: 1,
      organisation,
      salesPoints: [{ label: 'Tapahtumat', number: '12345' }],
    });
    expect(parsed?.organisation).toEqual(organisation);
  });

  it('rejects files that are not settings', () => {
    expect(parseSettings({ foo: 1 })).toBeNull();
    expect(parseSettings('text')).toBeNull();
  });
});
