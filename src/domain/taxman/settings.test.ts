import { describe, expect, it } from 'vitest';
import type { SalesPoint } from '../settings';
import {
  DEFAULT_COLLECTION,
  DEFAULT_REMINDER,
  defaultTaxman,
  effectiveSalesPoint,
  parseTaxman,
  salesPointNotice,
  validateTaxman,
} from './settings';

const sp = (label: string, number: string): SalesPoint => ({ id: number, label, number });
const points = [sp('Kioski', '23456'), sp('Tapahtumat', '12345')];

describe('defaultTaxman', () => {
  it('prefers a sales point named like an event, then the first, then none', () => {
    expect(defaultTaxman(points).salesPoint).toBe('12345');
    expect(defaultTaxman([sp('Kioski', '23456'), sp('Baari', '34567')]).salesPoint).toBe('23456');
    expect(defaultTaxman([]).salesPoint).toBe('');
  });

  it('takes a sales point named in Finnish before one named in English, whatever their order', () => {
    const both = [sp('Event-kioski', '23456'), sp('Tapahtumat', '12345')];
    expect(defaultTaxman(both).salesPoint).toBe('12345');
    expect(defaultTaxman([...both].reverse()).salesPoint).toBe('12345');
    expect(defaultTaxman([sp('Baari', '34567'), both[0]!]).salesPoint).toBe('23456');
  });

  it('knows a sales point named in English, and never replaces a stored choice', () => {
    const english = [sp('Kiosk', '23456'), sp('Events', '34567')];
    expect(defaultTaxman(english).salesPoint).toBe('34567');
    expect(effectiveSalesPoint({ ...defaultTaxman(english), salesPoint: '23456' }, english)).toEqual({ value: '23456', replaced: false });
    expect(parseTaxman({ salesPoint: '23456' }, english).salesPoint).toBe('23456');
  });

  it('has the default columns and templates', () => {
    const d = defaultTaxman(points);
    expect(d.customerNameColumn).toBe('Asiakkaan nimi');
    expect(d.paymentIdColumn).toBe('PSP-viite');
    expect(d.reminderTemplate).toBeNull();
    expect(d.collectionTemplate).toBeNull();
    expect(d.mappingTemplates).toEqual([]);
  });
});

describe('default templates', () => {
  it('are bilingual and the collection refers to the registration condition', () => {
    for (const t of [DEFAULT_REMINDER, DEFAULT_COLLECTION]) {
      expect(t).toContain('Hei[ {nimi}],');
      expect(t).toContain('\n---\n');
      expect(t).toContain('Hi[ {nimi}],');
      expect(t).toContain('[MobilePay: {linkki}]');
    }
    expect(DEFAULT_COLLECTION).toContain('ilmoittautuessasi');
    expect(DEFAULT_COLLECTION).toContain('hyväksyit, että lippu maksetaan joka tapauksessa');
    expect(DEFAULT_COLLECTION).toContain('when you registered');
    expect(DEFAULT_COLLECTION).toContain('the ticket is paid in any case');
  });
});

describe('parseTaxman', () => {
  it('uses defaults for non-objects and non-string fields', () => {
    expect(parseTaxman(undefined, points)).toEqual(defaultTaxman(points));
    const t = parseTaxman({ salesPoint: {}, customerNameColumn: 5, paymentIdColumn: null, reminderTemplate: 3 }, points);
    expect(t.salesPoint).toBe('12345');
    expect(t.paymentIdColumn).toBe('PSP-viite');
    expect(t.reminderTemplate).toBeNull();
  });

  it('drops bad mapping templates and unknown roles, field by field', () => {
    const t = parseTaxman(
      {
        mappingTemplates: [
          { name: 'Hyvä', roles: { A: 'email', B: 'nonsense', C: 'ignore', D: 4 } },
          { roles: { A: 'email' } },
          { name: 'Ei rooleja', roles: 'x' },
          null,
        ],
      },
      points,
    );
    expect(t.mappingTemplates).toEqual([{ name: 'Hyvä', roles: { A: 'email' } }]);
  });

  it('keeps an unknown sales point as stored', () => {
    expect(parseTaxman({ salesPoint: '34567' }, points).salesPoint).toBe('34567');
  });
});

describe('effectiveSalesPoint and salesPointNotice', () => {
  const stored = (salesPoint: string) => ({ ...defaultTaxman(points), salesPoint });

  it('replaces a missing sales point with the default', () => {
    expect(effectiveSalesPoint(stored('34567'), points)).toEqual({ value: '12345', replaced: true });
    expect(effectiveSalesPoint(stored('23456'), points)).toEqual({ value: '23456', replaced: false });
  });

  it('explains a replacement', () => {
    expect(salesPointNotice(stored('34567'), points)).toBe(
      'Tapahtumamyynnin myyntipaikkaa ei enää löydy myyntipaikoista, joten tilalle on valittu Tapahtumat (12345). Tarkista valinta ja tallenna.',
    );
    expect(salesPointNotice(stored('23456'), points)).toBeNull();
  });

  it('does not treat a never-chosen sales point as a replacement', () => {
    expect(effectiveSalesPoint(stored(''), points)).toEqual({ value: '12345', replaced: false });
    expect(salesPointNotice(stored(''), points)).toBeNull();
  });

  it('asks for a sales point when there are none', () => {
    expect(salesPointNotice(defaultTaxman([]), [])).toBe('Lisää myyntipaikka, niin Maksuvalvonta tietää, mistä tapahtumamaksut tulevat.');
  });
});

describe('validateTaxman', () => {
  it('requires the column names', () => {
    const { settings, errors } = validateTaxman({ ...defaultTaxman(points), customerNameColumn: ' ', paymentIdColumn: '' }, points);
    expect(settings).toBeNull();
    expect(errors).toEqual({ 'tx:customerNameColumn': 'Anna sarakkeen nimi.', 'tx:paymentIdColumn': 'Anna sarakkeen nimi.' });
  });

  it('stores a template equal to the default as null and keeps an unknown sales point', () => {
    const { settings, errors } = validateTaxman(
      { ...defaultTaxman(points), salesPoint: '34567', reminderTemplate: `${DEFAULT_REMINDER}\n`, collectionTemplate: 'Oma' },
      points,
    );
    expect(errors).toEqual({});
    expect(settings?.reminderTemplate).toBeNull();
    expect(settings?.collectionTemplate).toBe('Oma');
    expect(settings?.salesPoint).toBe('34567');
  });
});
