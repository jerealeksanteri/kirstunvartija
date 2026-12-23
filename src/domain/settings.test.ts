import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage, type Language } from '../texts';
import { DEFAULT_BOOKKEEPING } from './bookkeeping/settings';
import { emptyData } from './data';
import { parseSettings, toSettingsFile, validateSettings, type SettingsDraft } from './settings';
import { defaultTaxman } from './taxman/settings';
import { DEFAULT_TEMPLATE } from './template';

afterEach(() => setLanguage('fi'));

const draft = (over: Partial<SettingsDraft> = {}): SettingsDraft => ({
  organisation: { name: ' Testi ry ', iban: 'fi2112345600000785', bic: 'okoyfihh' },
  salesPoints: [{ id: 'a', label: 'Tapahtumat', number: '12345' }],
  accent: 'violetti',
  template: null,
  bookkeeping: DEFAULT_BOOKKEEPING,
  taxman: defaultTaxman([{ id: 'a', label: 'Tapahtumat', number: '12345' }]),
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
    const file = JSON.parse(JSON.stringify(toSettingsFile(settings!, emptyData())));
    expect(file.app).toBe('mobilepay-helper');
    const back = validateSettings(parseSettings(file)!).settings;
    expect(back?.organisation).toEqual(settings?.organisation);
    expect(back?.salesPoints.map((s) => [s.label, s.number])).toEqual([['Tapahtumat', '12345']]);
    expect(back?.template).toBe('Oma {linkki}');
  });

  it('keeps bookkeeping settings and writes version 4', () => {
    const bookkeeping = { ...DEFAULT_BOOKKEEPING, statementExplanation: 'TILISIIRTO' };
    const { settings } = validateSettings(draft({ bookkeeping }));
    const file = JSON.parse(JSON.stringify(toSettingsFile(settings!, emptyData()))) as { version: number };
    expect(file.version).toBe(4);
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

  it('imports a settings file exported by MobilePay Helper 1.2.0', () => {
    const taxman = {
      salesPoint: '12345',
      customerNameColumn: 'Asiakkaan nimi',
      paymentIdColumn: 'PSP-viite',
      reminderTemplate: 'Hei, maksu {summa} puuttuu.',
      collectionTemplate: null,
      mappingTemplates: [{ name: 'Lomake', roles: { Nimi: 'name1' } }],
    };
    const { settings, errors } = validateSettings(parseSettings({
      app: 'mobilepay-helper',
      version: 3,
      organisation: { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: '' },
      accent: 'violetti',
      template: null,
      bookkeeping: DEFAULT_BOOKKEEPING,
      taxman,
      salesPoints: [{ label: 'Tapahtumat', number: '12345' }],
    })!);
    expect(errors).toEqual({});
    expect(settings?.organisation.name).toBe('Esimerkkiyhdistys ry');
    expect(settings?.salesPoints).toMatchObject([{ label: 'Tapahtumat', number: '12345' }]);
    expect(settings?.taxman).toEqual(taxman);
  });

  it('rejects a file with a later version number, whatever app wrote it', () => {
    const file = toSettingsFile(validateSettings(draft()).settings!, emptyData());
    expect(parseSettings({ ...file, app: 'another-app', version: 5 })).toBeNull();
    expect(parseSettings({ ...file, version: 5 })).toBeNull();
  });

  it('rejects files that are not settings', () => {
    expect(parseSettings({ foo: 1 })).toBeNull();
    expect(parseSettings('text')).toBeNull();
  });

  it('exports version 4 with taxman', () => {
    const { settings } = validateSettings(draft());
    const file = JSON.parse(JSON.stringify(toSettingsFile(settings!, emptyData()))) as { version: number; taxman: unknown };
    expect(file.version).toBe(4);
    expect(file.taxman).toEqual(settings!.taxman);
  });

  it('imports a version 2 file with the default taxman section', () => {
    const bookkeeping = { ...DEFAULT_BOOKKEEPING, statementExplanation: 'TILISIIRTO' };
    const salesPoints = [{ label: 'Kioski', number: '23456' }, { label: 'Tapahtumat', number: '12345' }];
    const parsed = parseSettings({
      app: 'mobilepay-helper',
      version: 2,
      organisation: { name: 'Testi ry', iban: '', bic: '' },
      salesPoints,
      bookkeeping,
    });
    expect(parsed?.bookkeeping).toEqual(bookkeeping);
    expect(parsed?.taxman).toEqual(defaultTaxman([{ id: 'x', ...salesPoints[0]! }, { id: 'y', ...salesPoints[1]! }]));
    expect(parsed?.taxman.salesPoint).toBe('12345');
  });

  it('gives a version 1 file the default taxman section', () => {
    const parsed = parseSettings({ app: 'mobilepay-helper', version: 1, organisation: { name: 'Testi ry', iban: '', bic: '' } });
    expect(parsed?.taxman).toEqual(defaultTaxman([]));
  });

  it('round-trips mapping templates', () => {
    const taxman = {
      ...defaultTaxman([{ id: 'a', label: 'Tapahtumat', number: '12345' }]),
      mappingTemplates: [{ name: 'Sitsit', roles: { Sähköposti: 'email' as const, Hinta: 'price' as const } }],
    };
    const { settings } = validateSettings(draft({ taxman }));
    const file = JSON.parse(JSON.stringify(toSettingsFile(settings!, emptyData())));
    expect(parseSettings(file)?.taxman.mappingTemplates).toEqual(taxman.mappingTemplates);
  });

  it('keeps an unknown stored sales point unchanged without an error', () => {
    const taxman = { ...defaultTaxman([]), salesPoint: '34567' };
    const { settings, errors } = validateSettings(draft({ taxman }));
    expect(errors).toEqual({});
    expect(settings?.taxman.salesPoint).toBe('34567');
  });

  it('the settings file has no decisions', () => {
    const { settings } = validateSettings(draft());
    expect(JSON.stringify(toSettingsFile(settings!, emptyData()))).not.toContain('decisions');
  });
});

describe('the language of the app', () => {
  const written = (language: Language): string => {
    setLanguage(language);
    const { settings } = validateSettings(draft({
      template: 'Oma {summa} {linkki}',
      taxman: { ...defaultTaxman([{ id: 'a', label: 'Tapahtumat', number: '12345' }]), reminderTemplate: 'Muista {summa}' },
    }));
    return JSON.stringify(toSettingsFile(settings!, emptyData()));
  };

  it('is not in the settings file, and changes nothing in it', () => {
    expect(written('en')).toBe(written('fi'));
    expect(JSON.parse(written('en'))).toMatchObject({
      bookkeeping: { opColumns: { bookingDate: 'Kirjauspäivä' } },
      taxman: { customerNameColumn: 'Asiakkaan nimi' },
    });
  });

  it.each(['fi', 'en'] as const)('gives the same settings back from the file in %s', (language) => {
    const { settings } = validateSettings(draft({ template: 'Oma {summa} {linkki}' }));
    setLanguage(language);
    const back = parseSettings(JSON.parse(JSON.stringify(toSettingsFile(settings!, emptyData()))))!;
    // The file has no ids of the sales points.
    expect({ ...back, salesPoints: back.salesPoints.map((sp) => ({ ...sp, id: 'a' })) }).toEqual(settings);
  });

  it('changes the words of the errors, not the fields they are for', () => {
    const wrong = draft({ organisation: { name: '', iban: 'x', bic: 'x' }, salesPoints: [{ id: 'a', label: '', number: '1' }] });
    const finnish = validateSettings(wrong).errors;
    setLanguage('en');
    const english = validateSettings(wrong).errors;
    expect(Object.keys(english)).toEqual(Object.keys(finnish));
    expect(Object.keys(english).filter((key) => english[key] === finnish[key])).toEqual([]);
  });
});
