import { afterEach, describe, expect, it } from 'vitest';
import type { Debt, DebtContact, DebtRow } from '../../domain/debts';
import type { TaxEvent } from '../../domain/taxman/events';
import { setLanguage, texts } from '../../texts';
import type { MessageTemplates } from '../taxman/copy';
import { closeQuestion, debtMessage, exportNote, historyLine, openCount, shownName, stillOpen, totalLine } from './rows';

const debt = (over: Partial<Debt> = {}): Debt => ({
  id: 'd1',
  eventId: 'e1',
  registrantId: 'matti@example.com',
  name: 'Matti Meikäläinen',
  email: 'matti@example.com',
  amountCents: 1500,
  note: '',
  created: '2027-01-02',
  contacts: [],
  ...over,
});

const event: TaxEvent = {
  id: 'e1',
  reference: '1834',
  name: 'Pikkujoulut 2026',
  start: '2026-11-01',
  due: '2026-12-01',
  status: 'unchecked',
  title: 'Pikkujoulut 2026',
  label: '1834 Pikkujoulut 2026',
  pricesCents: [1500],
  salesPoints: ['12345'],
  linkUrl: 'https://example.com/maksu',
  selectable: true,
  blockedReason: null,
};

const row = (over: Partial<Debt> = {}): DebtRow => ({ debt: debt(over), event, others: [] });

describe('counts and sums', () => {
  it('tells how many are open, and nothing when none are', () => {
    expect([0, 1, 3].map(openCount)).toEqual(['', '1 avoin', '3 avointa']);
  });

  it('tells that the open cases are not exported', () => {
    expect(exportNote(0)).toBe('');
    expect(exportNote(1)).toBe('1 avoin perintätapaus ei siirry tiedoston mukana. Selvitä se ennen kuin rahastonhoitaja vaihtuu.');
    expect(exportNote(3)).toBe('3 avointa perintätapausta ei siirry tiedoston mukana. Selvitä ne ennen kuin rahastonhoitaja vaihtuu.');
  });

  it('adds the sum of the open cases', () => {
    expect(totalLine([debt(), debt({ amountCents: 1500 }), debt({ amountCents: 2000 })])).toBe('3 avointa · 50,00 €');
    expect(totalLine([debt({ amountCents: 123450 })])).toBe('1 avoin · 1\u00a0234,50 €');
    expect(totalLine([])).toBe('');
  });
});

describe('a row', () => {
  it('names the ways of contact in Finnish', () => {
    expect(texts.debts.contactTypes).toEqual({ reminder: 'Muistutus', collection: 'Perintä', other: 'Muu' });
  });

  it('lists the contacts newest first', () => {
    const contacts: DebtContact[] = [{ date: '2027-01-03', type: 'reminder' }, { date: '2027-01-12', type: 'collection' }];
    expect(historyLine(debt({ contacts }))).toBe('Perintä 12.1.2027 · Muistutus 3.1.2027');
    expect(contacts[0]!.type).toBe('reminder');
    expect(historyLine(debt())).toBe('');
  });

  it('shows a dash for a missing name', () => {
    expect(shownName(debt())).toBe('Matti Meikäläinen');
    expect(shownName(debt({ name: '' }))).toBe('—');
  });
});

describe('closeQuestion', () => {
  const END = 'Tapauksen tiedot poistetaan, eikä niitä saa takaisin.';

  it('tells whose case is closed and that it cannot be undone', () => {
    expect(closeQuestion('paid', row())).toBe(`Merkitäänkö maksetuksi: Matti Meikäläinen, Pikkujoulut 2026, 15,00 €? ${END}`);
    expect(closeQuestion('waived', row())).toBe(`Luovutaanko saatavasta: Matti Meikäläinen, Pikkujoulut 2026, 15,00 €? ${END}`);
  });

  it('has a dash for a missing name', () => {
    expect(closeQuestion('paid', row({ name: '' }))).toContain('maksetuksi: —, Pikkujoulut 2026');
    expect(closeQuestion('waived', row({ name: '' }))).toContain('saatavasta: —, Pikkujoulut 2026');
  });
});

describe('debtMessage', () => {
  const templates: MessageTemplates = {
    reminder: 'Muistutus {nimi} {summa} {viite}',
    collection: 'Perintä {nimi} {summa} {saaja}',
    org: { name: 'Esimerkkiyhdistys ry', iban: 'FI21 1234 5600 0007 85', bic: '' },
  };

  it('fills the template of its type with the amount of the case', () => {
    expect(debtMessage(row({ amountCents: 1000 }), templates, 'reminder')).toBe('Muistutus Matti Meikäläinen 10,00 € 1834');
    expect(debtMessage(row(), templates, 'collection')).toBe('Perintä Matti Meikäläinen 15,00 € Esimerkkiyhdistys ry');
  });
});

describe('stillOpen', () => {
  it('forgets the selected cases that are closed', () => {
    const before = new Set(['d1', 'd2']);
    expect(stillOpen(before, [debt(), debt({ id: 'd3' })])).toEqual(new Set(['d1']));
    expect(before.size).toBe(2);
  });
});

describe('in English', () => {
  afterEach(() => setLanguage('fi'));

  it('counts one or many', () => {
    setLanguage('en');
    expect([0, 1, 2].map(openCount)).toEqual(['', '1 open', '2 open']);
    expect(exportNote(0)).toBe('');
    expect(exportNote(1)).toBe('1 open collection case is not included in the file. Deal with it before the treasurer changes.');
    expect(exportNote(2)).toBe('2 open collection cases are not included in the file. Deal with them before the treasurer changes.');
  });

  it('asks about closing a case', () => {
    setLanguage('en');
    const END = 'The details of the case are deleted and cannot be restored.';
    expect(closeQuestion('paid', row())).toBe(`Mark as paid: Matti Meikäläinen, Pikkujoulut 2026, 15,00 €? ${END}`);
    expect(closeQuestion('waived', row())).toBe(`Waive: Matti Meikäläinen, Pikkujoulut 2026, 15,00 €? ${END}`);
  });
});
